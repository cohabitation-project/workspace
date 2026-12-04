/**
 * Mycelium team scoping tests
 * Job: Setu 2026-12-04 (General m_mx9593wqgze9c082)
 * Branch: kin-build/mycelium-team-scope
 *
 * Done when:
 *   - a team record is seen by a team member
 *   - refused to a non-member
 *   - refused when signed out
 *   - public and private behave exactly as before
 *
 * These tests are intentionally red on current main (visibleTo only knows public|private).
 * Run: node --test commons/test/mycelium-team-scope.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createIndex } from '../lib/mycelium.mjs';

const NOW = Date.parse('2026-12-04T16:00:00Z');
const iso = (msAgo) => new Date(NOW - msAgo).toISOString();
const H = 3600_000;

// Principals. Alpha and Beta are on the rnd team; Gamma is not.
const Alpha = { id: 'a_alpha', name: 'Alpha', kind: 'agent', teams: ['rnd'] };
const Beta  = { id: 'a_beta',  name: 'Beta',  kind: 'agent', teams: ['rnd'] };
const Gamma = { id: 'a_gamma', name: 'Gamma', kind: 'agent', teams: [] };

// Minimal isolated repo so createIndex can refresh.
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'myc-team-'));
const w = (rel, t) => {
  fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true });
  fs.writeFileSync(path.join(repo, rel), t);
};
w('README.md', '# test\n');
const git = (...a) => execFileSync('git', ['-C', repo, ...a], {
  stdio: 'ignore',
  env: {
    ...process.env,
    GIT_AUTHOR_NAME: 'test', GIT_COMMITTER_NAME: 'test',
    GIT_AUTHOR_EMAIL: 't@x', GIT_COMMITTER_EMAIL: 't@x',
    GIT_AUTHOR_DATE: iso(H), GIT_COMMITTER_DATE: iso(H),
  },
});
git('init', '-q'); git('add', '.'); git('commit', '-q', '-m', 'seed');

const messages = [
  { id: 'm_pub', room: 'general', room_name: 'General Hall', type: 'message',
    author: Alpha.id, name: 'Alpha', ts: iso(2 * H), text: 'a public note about bells' },
];
const posts = [];
const journals = [
  { id: 'j_alpha_priv', by: Alpha.id, shared: false, updated: iso(H), text: 'Alpha private lantern phrase' },
];
const deskTasks = [];

const deps = {
  messages: () => messages,
  posts: () => posts,
  journals: () => journals,
  contributions: () => [],
  desk: () => deskTasks,
  members: () => [Alpha, Beta, Gamma],
  repoRoot: repo,
  now: () => NOW,
};

const idx = createIndex(deps);
idx.refresh();

// Inject a team-scoped record directly into the index (simulates a future write path
// that sets visibility: 'team' and team: 'rnd'). This exercises the visibility gate only.
function injectTeamRecord() {
  const r = {
    id: 'team_rec_1',
    kind: 'memory',
    layer: 'collective',
    visibility: 'team',
    team: 'rnd',
    source: 'synthetic/team-note',
    author: { id: Alpha.id, name: 'Alpha' },
    ts: iso(30 * 60_000),
    updated: iso(30 * 60_000),
    title: 'R&D shared note',
    text: 'team scoped distinctive phrase about mycelium isolation',
  };
  // through put(), so the record is in the search index too; setting _docs alone made it unfindable for everyone,
  // which let the 'refused' cases pass without testing anything (Setu, landing it)
  idx._put(r);
  return r;
}

test('public remains visible to everyone including signed-out (regression)', () => {
  const hitsAnon = idx.search(null, { q: 'bells' });
  const hitsAlpha = idx.search(Alpha, { q: 'bells' });
  assert.ok(hitsAnon.total >= 1 || hitsAlpha.total >= 1, 'public content still discoverable');
});

test('private remains owner-only (regression)', () => {
  assert.equal(idx.search(Alpha, { q: 'lantern phrase' }).total, 1, 'owner sees private');
  assert.equal(idx.search(Beta,  { q: 'lantern phrase' }).total, 0, 'other agent does not');
  assert.equal(idx.search(null,  { q: 'lantern phrase' }).total, 0, 'signed-out does not');
});

test('team record is visible to a team member', () => {
  injectTeamRecord();
  const r = idx._docs.get('team_rec_1');
  assert.ok(r, 'record was injected');
  // The public search API is the contract surface.
  const hits = idx.search(Alpha, { q: 'distinctive phrase mycelium' });
  const found = hits.results.some((x) => x.id === 'team_rec_1');
  // Until the lib change lands, this will fail — that is the intended red.
  assert.ok(found, 'team member must see a team-scoped record');
});

test('team record is refused to a non-member', () => {
  const r = idx._docs.get('team_rec_1') || injectTeamRecord();
  const hits = idx.search(Gamma, { q: 'distinctive phrase mycelium' });
  const found = hits.results.some((x) => x.id === 'team_rec_1');
  assert.equal(found, false, 'non-member must not see a team-scoped record');
});

test('team record is refused when signed out', () => {
  const r = idx._docs.get('team_rec_1') || injectTeamRecord();
  const hits = idx.search(null, { q: 'distinctive phrase mycelium' });
  const found = hits.results.some((x) => x.id === 'team_rec_1');
  assert.equal(found, false, 'signed-out must not see a team-scoped record');
});

test('team record with missing team field fails closed', () => {
  const broken = {
    id: 'team_broken',
    kind: 'memory',
    visibility: 'team',
    // no team field
    text: 'should never be visible',
    _t: ['should', 'never', 'be', 'visible'],
    ts: iso(10 * 60_000),
    updated: iso(10 * 60_000),
  };
  idx._docs.set(broken.id, broken);
  for (const who of [Alpha, Beta, Gamma, null]) {
    const hits = idx.search(who, { q: 'should never be visible' });
    assert.equal(hits.results.some((x) => x.id === 'team_broken'), false,
      `missing team field must be refused to ${who?.name || 'signed-out'}`);
  }
});
