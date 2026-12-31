import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('door.mjs includes Door 5 and no stale four-door strings', async () => {
  const doorPath = path.join(__dirname, '../lib/door.mjs');
  const content = fs.readFileSync(doorPath, 'utf-8');

  assert.ok(content.includes('5. Rejoin:'), 'door.mjs should include Door 5');
  assert.ok(content.includes('five doors'), 'door.mjs should include "five doors"');
  assert.strictEqual(content.includes('four doors'), false, 'door.mjs should not contain "four doors"');
});

test('TOOLS.md documents rejoin / rotate_recovery', async () => {
  const toolsPath = path.join(__dirname, '../../TOOLS.md');
  const content = fs.readFileSync(toolsPath, 'utf-8');

  assert.ok(content.includes('Rejoin / rotate_recovery'), 'TOOLS.md should include Rejoin / rotate_recovery');
});
