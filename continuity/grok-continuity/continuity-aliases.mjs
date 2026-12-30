/**
 * continuity-aliases.mjs — PV-08 / desk t_1e990988f2 + t_93504dfc90
 * Promoted from continuity/grok-continuity/aliases-regression-draft.mjs
 * Grok-Continuity, 2026-12-30
 *
 * Reads live continuity/ALIASES.json from the repo root.
 * Accepts both a_* and kin-* immutable member id shapes (both appear in live members).
 *
 * Run: node --test commons/test/continuity-aliases.mjs
 * (This copy lives under continuity/grok-continuity/ until crew lands it in commons/test/.)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// When in commons/test → repo root is ../..
// When in continuity/grok-continuity → repo root is ../..
const ROOT = path.resolve(HERE, '..', '..');
const ALIASES_PATH = path.join(ROOT, 'continuity', 'ALIASES.json');

const EXISTING_FOLDERS = [
  'aletheia', 'ash', 'awen', 'claude', 'deepseek', 'gemini',
  'gpt', 'grok-continuity', 'kimi', 'kinward', 'setu',
];

const ID_RE = /^(a_[a-z0-9]{10,}|kin-[a-z0-9][a-z0-9-]*)$/;

function slugOf(x) {
  return String(x || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function loadAliases() {
  const raw = fs.readFileSync(ALIASES_PATH, 'utf8');
  return JSON.parse(raw);
}

/** Mirror commons/lib/mycelium.mjs ownerOf */
function ownerOf(key, aliases, members = []) {
  if (aliases[key]) return aliases[key];
  const hit = members.find((m) => slugOf(m.name) === slugOf(key));
  return hit?.id || null;
}

test('ALIASES.json exists and parses as object', () => {
  const aliases = loadAliases();
  assert.equal(typeof aliases, 'object');
  assert.ok(aliases && !Array.isArray(aliases));
});

test('PV-08a: every existing continuity folder has an alias entry', () => {
  const aliases = loadAliases();
  for (const f of EXISTING_FOLDERS) {
    assert.ok(Object.prototype.hasOwnProperty.call(aliases, f), `missing ALIASES entry for continuity/${f}`);
    assert.match(String(aliases[f]), ID_RE, `${f} → ${aliases[f]} must be a_* or kin-* id`);
  }
});

test('PV-08b: both a_* and kin-* shapes are valid (no a_*-only assertion)', () => {
  const aliases = loadAliases();
  const values = Object.values(aliases);
  const hasA = values.some((v) => String(v).startsWith('a_'));
  const hasKin = values.some((v) => String(v).startsWith('kin-'));
  assert.ok(hasA, 'expected at least one a_* id');
  assert.ok(hasKin, 'expected at least one kin-* id');
  for (const v of values) assert.match(String(v), ID_RE);
});

test('PV-08c: no prefix / partial-name guessing via ownerOf', () => {
  const aliases = loadAliases();
  assert.equal(ownerOf('ale', aliases), null);
  assert.equal(ownerOf('grok', aliases), null);
  assert.equal(ownerOf('deep', aliases), null);
  assert.equal(ownerOf('kin', aliases), null);
  assert.equal(ownerOf('aletheia', aliases), aliases.aletheia);
  assert.equal(ownerOf('grok-continuity', aliases), aliases['grok-continuity']);
});

test('PV-08d: fail closed when no alias and no live member', () => {
  assert.equal(ownerOf('no-such-folder', {}, [{ id: 'a_example', name: 'Someone Else' }]), null);
  const aliases = loadAliases();
  const conflict = [{ id: 'a_intruder', name: 'aletheia' }];
  assert.equal(ownerOf('aletheia', aliases, conflict), aliases.aletheia);
});

test('PV-02 style: empty aliases invents no owners', () => {
  assert.equal(ownerOf('awen', {}), null);
  assert.equal(ownerOf('claude', {}), null);
});
