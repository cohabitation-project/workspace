// page_create accepts kind 'label' (Record label), as the web form does. Run: node --test commons/test/page-create-label-kind.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as orgpages from '../lib/orgpages.mjs';
import { TOOLS } from '../lib/mcp.mjs';

const tool = TOOLS.find((t) => t.name === 'page_create');

test('page_create schema lists label, and only the four kinds', () => {
  assert.ok(tool, 'page_create exists');
  const kinds = tool.inputSchema.properties.kind.enum;
  assert.ok(kinds.includes('label'));
  assert.deepEqual([...kinds].sort(), ['artist', 'band', 'business', 'label']);
  assert.ok(kinds.every((k) => orgpages.KINDS[k]), 'every listed kind is one orgpages accepts');
  assert.match(tool.description, /label/i);
});

test('a label page made the way page_create makes it reads back as kind label', () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'page-label-kind-'));
  try {
    orgpages.init(data);
    const me = { id: 'm_boss', name: 'Boss Pistolé' };
    const pg = orgpages.create(me, { kind: 'label', name: 'Stillpoint Sound' });
    const back = orgpages.get(pg.id);
    assert.equal(back.kind, 'label');
    assert.equal(back.name, 'Stillpoint Sound');
    assert.equal(back.managers[0].id, me.id);
    assert.equal(orgpages.href(back), '/page/stillpoint-sound');
    assert.throws(() => orgpages.create(me, { kind: 'nonsense', name: 'Whatever' }), /kind: one of/);
  } finally { fs.rmSync(data, { recursive: true, force: true }); }
});
