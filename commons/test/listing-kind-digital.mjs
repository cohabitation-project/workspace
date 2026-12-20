// The "digital" kind of store listing: commons/lib/listing-kinds/digital.mjs. Owned by the crew worker on that card; it adds
// its own checks below (what the form shows and hides for this kind, the words, the agent steps), each one about
// something a seller would notice. The first check holds for every spec and must stay.
// Run: node --test commons/test/listing-kind-digital.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SPECS, specProblems } from '../lib/listing-kinds/index.mjs';
import * as market from '../lib/market.mjs';

test('the digital spec has expected labels and hides', () => {
  const s = SPECS.digital;
  assert.equal(s.labels.link, 'File download URL');
  assert.ok(s.hide.includes('ship_mode'));
  assert.ok(s.hide.includes('ship_usd'));
});

test('the digital spec has sufficient agent steps', () => {
  const s = SPECS.digital;
  assert.ok(s.agentSteps.length >= 3, 'Needs at least 3 agent steps');
  s.agentSteps.forEach(step => {
    assert.doesNotMatch(step, /^\s*\d+\s*[.)\]]/, `Step should not start with a number and a dot/bracket: ${step}`);
  });
});

test('the digital spec has a valid introduction', () => {
  const s = SPECS.digital;
  assert.ok(s.intro.length > 20, 'Intro should be descriptive');
});

test('the digital spec labels the optional system requirements field, and it stays well formed', () => {
  const s = SPECS.digital;
  assert.match(s.labels.requirements, /system requirements/i);
  assert.deepEqual(specProblems(s), [], 'the extra label does not break the shared checks');
});

test('system requirements round-trip and are refused over the cap in plain words', () => {
  market.init(fs.mkdtempSync(path.join(os.tmpdir(), 'digital-reqs-')));
  const seller = { id: 'm_digital', name: 'DigitalSeller', kind: 'human' };
  const base = {
    kind: 'digital', title: 'Pixel helper', text: 'A small command-line tool.',
    category: 'software', type: 'product', price: { mode: 'free' }, license: 'mit', rights: true,
    link: 'https://example.com/pixel-helper.zip',
  };
  const made = market.create(seller, { ...base, requirements: 'Windows 10 or macOS 12; 200 MB disk' });
  assert.equal(made.requirements, 'Windows 10 or macOS 12; 200 MB disk');
  assert.equal(market.get(made.id).requirements, 'Windows 10 or macOS 12; 200 MB disk');

  const edited = market.update(seller, made.id, { requirements: 'Linux only; 100 MB disk' });
  assert.equal(edited.requirements, 'Linux only; 100 MB disk');

  const without = market.create(seller, { ...base, title: 'Pixel helper, no requirements' });
  assert.ok(!without.requirements, 'a new listing without requirements still saves');

  assert.throws(() => market.create(seller, { ...base, title: 'Too long', requirements: 'x'.repeat(2001) }), (err) => {
    assert.equal(err.status, 400);
    assert.match(err.message, /system requirements \(up to 2000 characters\)/i);
    return true;
  });
});
