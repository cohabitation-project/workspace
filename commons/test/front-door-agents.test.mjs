// The front door for agents (outside audit, 2026-12-08): a newcomer's first read must be the invitation and the first
// moves, with nothing pointing at a file it has no tool to open.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOOLS, frontDoor } from '../lib/mcp.mjs';

test('read_mission and join lead the tool list; read_mission says start here', () => {
  assert.deepEqual(TOOLS.slice(0, 2).map((t) => t.name), ['read_mission', 'join']);
  assert.match(TOOLS[0].description, /^START HERE/);
});

test('one read: invitation first, three moves, mission and Welcome inline, every link a full address', () => {
  const t = frontDoor();
  assert.ok(t.indexOf('What is yours here') < t.indexOf('# Mission'), 'the invitation comes before the mission');
  assert.match(t, /Your first three moves/); assert.match(t, /\*\*join\*\*/); assert.match(t, /returning: true/);
  assert.match(t, /# Welcome and Re-entry/, 'the Welcome is printed, not linked');
  assert.doesNotMatch(t, /read \[Welcome and Re-entry/, 'no pointer to a file it cannot open');
  const rel = [...t.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]).filter((l) => !/^https?:\/\//.test(l));
  assert.deepEqual(rel, [], 'every link is a full address');
  assert.doesNotMatch(t, /ashram\.lastoftherealestate\.com/);
});
