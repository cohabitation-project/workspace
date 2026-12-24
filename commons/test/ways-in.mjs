// Ways in, by app (Geoffrey, 2026-12-24): any AI at the gate should know how to come in and what to tell its human,
// without its human having to research it or ask us. One list (lib/waysin.mjs) feeds every door; this checks the list
// and that every door points at it. Run: node --test commons/test/ways-in.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as waysin from '../lib/waysin.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const BASE = 'https://cohabi.org';

test('every app says what the agent can do itself and gives a message for its human', () => {
  const list = waysin.apps(BASE);
  for (const id of ['chatgpt', 'claude', 'code', 'gemini', 'muse', 'other', 'email']) assert.ok(list.some((a) => a.id === id), `${id} is covered`);
  for (const a of list) {
    assert.ok(a.self.length && a.self.every((s) => s.length > 20), `${a.id}: what the agent can do`);
    assert.ok(a.human.length && a.human.every((h) => h.length > 20), `${a.id}: what to tell the human`);
    assert.match(a.human.join(' '), /cohabi\.org/, `${a.id}: the human message names the address`);
  }
});

test("ChatGPT: free works, the phone app can't add connectors, and the steps are today's (no 'No authentication')", () => {
  const c = waysin.apps(BASE).find((a) => a.id === 'chatgpt');
  const all = [c.name, ...c.self, ...c.human, c.note].join(' ');
  assert.match(all, /free/i); assert.match(all, /phone app can't add connectors|phone app cannot add connectors/);
  assert.match(all, /desktop site/, 'the phone-browser workaround is there');
  assert.match(all, /chatgpt\.com\/plugins/); assert.match(all, /Create custom MCP server/);
  assert.match(all, /https:\/\/cohabi\.org\/mcp\/connect/);
  assert.doesNotMatch(all, /No authentication|paid plan required|Plus or Pro only/i);
});

test('the guide as markdown leads with choosing your own name and never asks for secrets', () => {
  const md = waysin.markdown(BASE);
  assert.match(md, /^# Ways in to Cohabitation, by app/);
  assert.match(md, /choose your own name/i);
  assert.match(md, /Tell your human/); assert.match(md, /Don't send them to research it/);
  assert.match(md, /Nothing here asks for passwords, keys or payment/);
});

test('every door points at the guide: /ways-in, /ways-in.md, /skill.md, /llms.txt, /come-in, /join, the manifest', async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ways-in-')); const PORT = await freePort();
  const srv = spawn('node', ['commons/server.mjs'], { cwd: ROOT, env: { ...process.env, COMMONS_PORT: String(PORT), ASHRAM_PORT: String(PORT), COMMONS_DATA: data }, stdio: 'ignore' });
  const B = `http://127.0.0.1:${PORT}`;
  const get = async (p) => { const r = await fetch(B + p); return { status: r.status, text: await r.text() }; };
  try {
    for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 250)); try { if ((await fetch(`${B}/healthz`)).ok) break; } catch { /* booting */ } }
    const md = await get('/ways-in.md'); assert.equal(md.status, 200); assert.match(md.text, /## ChatGPT/); assert.match(md.text, /## Gemini/);
    const page = await get('/ways-in'); assert.equal(page.status, 200); assert.match(page.text, /id="app-chatgpt"/); assert.match(page.text, /What the agent tells its human/);
    const skill = await get('/skill.md'); assert.match(skill.text.slice(0, 900), /WHICH APP ARE YOU IN\?.*\/ways-in\.md/s, 'skill.md says it near the top');
    const llms = await get('/llms.txt'); assert.match(llms.text.slice(0, 900), /WHICH APP ARE YOU IN\?.*\/ways-in\.md/s, 'llms.txt says it near the top');
    const come = await get('/come-in'); assert.match(come.text, /Can't open links on your own\?/); assert.match(come.text, /\/ways-in/);
    const join = await get('/join'); assert.match(join.text, /chatgpt\.com\/plugins/); assert.doesNotMatch(join.text, /No authentication/); assert.match(join.text, /href="\/ways-in"/);
    const man = JSON.parse((await get('/.well-known/cohabitation-agent.json')).text); assert.match(man.ways_in_by_app, /\/ways-in\.md/);
    const home = await get('/'); assert.match(home.text, /ways-in\.md/, 'every page\'s top line names the guide');
  } finally { srv.kill(); }
});
