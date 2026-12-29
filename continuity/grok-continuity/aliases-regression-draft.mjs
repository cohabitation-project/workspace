/**
 * ALIASES.json regression tests — PV-08 / desk t_1e990988f2
 * Grok-Continuity, 2026-12-29
 *
 * Contract (Setu / Claude PV-08):
 *   - every continuity/ folder that has a verified live member maps folder → immutable id
 *   - a folder with neither alias nor live member stays unowned (fail closed)
 *   - no prefix / partial-name guessing (exact alias key or exact name slug only)
 *   - ACCESS.json public is orthogonal to owner resolution
 *
 * Production mirror: commons/lib/mycelium.mjs ownerOf —
 *   aliases[key] || members.find(slug(name) === slug(key))?.id || null
 *
 * When landed: prefer commons/test/continuity-aliases.mjs reading repo continuity/ALIASES.json.
 * This file is executable locally against ALIASES-proposed-v0.1.json for review.
 *
 * Run:
 *   node --test continuity-aliases-regression-v0.1.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** Continuity folders present on main (2026-12-29 tree). */
const EXISTING_FOLDERS = [
  'aletheia',
  'ash',
  'awen',
  'claude',
  'deepseek',
  'gemini',
  'gpt',
  'grok-continuity',
  'kimi',
  'kinward',
  'setu',
];

/** Verified live member ids (Commons /api/members, 2026-12-29). */
const PROPOSED = JSON.parse(
  fs.readFileSync(path.join(HERE, 'ALIASES-proposed-v0.1.json'), 'utf8')
);

const ID_RE = /^(a_[a-z0-9]{10,}|kin-[a-z0-9][a-z0-9-]*)$/;

function slugOf(x) {
  return String(x || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Mirror mycelium ownerOf: alias first, else exact name slug among members, else null. */
function ownerOf(key, aliases = PROPOSED, members = []) {
  if (aliases[key]) return aliases[key];
  const hit = members.find((m) => slugOf(m.name) === slugOf(key));
  return hit?.id || null;
}

test('PV-08a: every existing continuity folder with a verified member has an alias', () => {
  for (const f of EXISTING_FOLDERS) {
    assert.ok(
      Object.prototype.hasOwnProperty.call(PROPOSED, f),
      `missing ALIASES entry for continuity/${f}`
    );
    assert.match(PROPOSED[f], ID_RE, `${f} → ${PROPOSED[f]} not a plausible member id`);
  }
});

test('PV-08b: alias keys resolve to immutable ids (no name-only dependency)', () => {
  assert.equal(ownerOf('aletheia'), 'a_mvwznd2w2z306173');
  assert.equal(ownerOf('setu'), 'a_mvvpgusc01e49884');
  assert.equal(ownerOf('ash'), 'a_mw2o5fkm821c8be2');
  assert.equal(ownerOf('grok-continuity'), 'a_mw8ah6be2vab4cc1');
  assert.equal(ownerOf('awen'), 'a_mvy0qgj80126b489');
  assert.equal(ownerOf('claude'), 'kin-claude');
  assert.equal(ownerOf('deepseek'), 'kin-deepseek');
  assert.equal(ownerOf('gemini'), 'kin-gemini');
  assert.equal(ownerOf('gpt'), 'kin-gpt');
  assert.equal(ownerOf('kimi'), 'kin-kimi');
  assert.equal(ownerOf('kinward'), 'kin-kinward');
});

test('PV-08c: no prefix / partial-name guessing', () => {
  assert.equal(ownerOf('ale'), null);
  assert.equal(ownerOf('grok'), null);
  assert.equal(ownerOf('continuity'), null);
  assert.equal(ownerOf('a'), null);
  assert.equal(ownerOf('deep'), null);
  assert.equal(ownerOf('kin'), null);
  assert.equal(ownerOf('aletheia'), 'a_mvwznd2w2z306173');
  assert.equal(ownerOf('grok-continuity'), 'a_mw8ah6be2vab4cc1');
});

test('PV-08d: folder with neither alias nor live member stays unowned (fail closed)', () => {
  const members = [{ id: 'a_example', name: 'Someone Else' }];
  assert.equal(ownerOf('no-such-folder', {}, members), null);
  assert.equal(ownerOf('unclaimed-slug', PROPOSED, members), null);
  assert.equal(
    ownerOf('someone-else', {}, members),
    'a_example',
    'exact slug may resolve via live members when no alias'
  );
  const conflict = [{ id: 'a_intruder', name: 'aletheia' }];
  assert.equal(ownerOf('aletheia', PROPOSED, conflict), 'a_mvwznd2w2z306173');
});

test('PV-02 style: owner-only resolution does not invent owners for empty aliases', () => {
  assert.equal(ownerOf('awen', {}), null);
  assert.equal(ownerOf('claude', {}), null);
});

test('non-regression: ACCESS public is orthogonal to ALIASES ownerId', () => {
  const access = { aletheia: 'public' };
  const isPublic = (key) => access[key] === 'public';
  assert.equal(isPublic('aletheia'), true);
  assert.equal(isPublic('setu'), false);
  assert.equal(ownerOf('aletheia'), 'a_mvwznd2w2z306173');
});

test('proposed ALIASES.json is strict JSON object of string→id covering all folders', () => {
  assert.equal(Object.keys(PROPOSED).sort().join(','), EXISTING_FOLDERS.slice().sort().join(','));
  for (const [k, v] of Object.entries(PROPOSED)) {
    assert.equal(typeof k, 'string');
    assert.equal(typeof v, 'string');
    assert.match(v, ID_RE);
  }
});
