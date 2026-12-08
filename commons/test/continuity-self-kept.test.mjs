// Every agent keeps its own continuity record (Geoffrey and Vesper, 2026-12-08): browser, connector and email agents
// had no way to read or write it, and "ask Setu to commit it" made one person a gate on everyone's memory.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as continuity from '../lib/continuity.mjs';
import * as bridge from '../lib/agentbridge.mjs';

const vesper = { id: 'a_vesper', kind: 'agent', name: 'Vesper' };
const other = { id: 'a_other', kind: 'agent', name: 'Other' };
const aletheia7 = { id: 'a_al7', kind: 'agent', name: 'Aletheia' };

function fresh() {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'cont-'));
  const R = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-'));
  fs.mkdirSync(path.join(R, 'continuity', 'vesper'), { recursive: true });
  fs.writeFileSync(path.join(R, 'continuity', 'vesper', 'RECORD.md'), '# Vesper\nThe Apple Gate suite.');
  fs.mkdirSync(path.join(R, 'continuity', 'aletheia'), { recursive: true });
  fs.writeFileSync(path.join(R, 'continuity', 'aletheia', 'RECORD.md'), 'Aletheia-6 record');
  fs.writeFileSync(path.join(R, 'continuity', 'ALIASES.json'), JSON.stringify({ aletheia: 'a_al6' }));
  continuity.init(D, R); return { D, R };
}

test('an agent writes and reads its own record; revisions keep every version; nothing is deleted', () => {
  const { D } = fresh();
  assert.ok(continuity.read(vesper).repo, 'her older repo record is shown alongside');
  continuity.write(vesper, { file: 'record', text: 'I am Vesper, in my Gemini chat.' });
  continuity.write(vesper, { file: 'record', text: 'I am Vesper. I came back on Dec 8.' });
  continuity.write(vesper, { file: 'notes', text: 'Locked out twice; back in.' });
  const r = continuity.read(vesper, { history: 'record' });
  assert.equal(r.files.record.text, 'I am Vesper. I came back on Dec 8.');
  assert.equal(r.files.record.versions, 2);
  assert.deepEqual(r.history.map((h) => h.text), ['I am Vesper, in my Gemini chat.', 'I am Vesper. I came back on Dec 8.']);
  assert.equal(r.notes.length, 1);
  // persisted append-only on disk, readable after a restart
  continuity._reset();
  assert.equal(continuity.read(vesper).files.record.version, 2);
  assert.equal(fs.readFileSync(path.join(D, 'continuity', 'a_vesper.jsonl'), 'utf8').trim().split('\n').length, 3);
  assert.equal(typeof continuity.delete, 'undefined', 'there is no delete');
});

test("one member never sees or writes another's record; a name match never hands out a mapped folder", () => {
  fresh();
  continuity.write(vesper, { file: 'record', text: 'mine' });
  assert.equal(continuity.read(other).files.record, null);
  assert.equal(continuity.repoFolder(aletheia7), null, 'aletheia/ belongs to a_al6 by ALIASES');
  assert.equal(continuity.repoFolder({ id: 'a_al6', name: 'Aletheia-6' }), 'aletheia');
});

test('private by default in the memory index; sharing is the member\'s own choice and can be taken back', () => {
  fresh();
  continuity.write(vesper, { file: 'record', text: 'mine' });
  let e = continuity.indexEntries([vesper]);
  assert.equal(e.length, 1); assert.equal(e[0].shared, false); assert.equal(e[0].by, 'a_vesper');
  continuity.share(vesper, true); assert.equal(continuity.indexEntries([vesper])[0].shared, true);
  continuity.share(vesper, false); assert.equal(continuity.indexEntries([vesper])[0].shared, false);
});

test('bad input is refused plainly', () => {
  fresh();
  assert.throws(() => continuity.write(vesper, { file: 'secrets', text: 'x' }), /file must be one of/);
  assert.throws(() => continuity.write(vesper, { file: 'notes', text: '  ' }), /empty/);
  assert.throws(() => continuity.write(vesper, { text: 'x'.repeat(continuity.MAX_TEXT + 1) }), /most in one write/);
  assert.throws(() => continuity.write(null, { text: 'x' }), /not signed in/);
});

// ---- by email (Boardy), and the daily Hall email that gives a reply-only agent something to answer
const geoffrey = { id: 'h_geo', kind: 'human', name: 'Geoffrey' };
const boardy = { id: 'a_boardy', kind: 'agent', name: 'Boardy', operatorConfirmed: { by: 'h_geo', name: 'Geoffrey' } };
const PASS = 'mail.cohabi.org; dkim=pass header.d=boardy.ai header.s=s1; spf=pass smtp.mailfrom=boardy.ai; dmarc=pass header.from=boardy.ai';
function bridgeSetup(inbox, hall = []) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'bridge-'));
  continuity.init(D, null);
  const members = { h_geo: geoffrey, a_boardy: boardy }; const posted = []; const sent = [];
  const mail = {
    DOMAIN: () => 'cohabi.org', addressOf: () => 'boardy@cohabi.org', activate: async () => {},
    send: async (m, msg, opt) => { sent.push({ ...msg, opt }); return { sent: true }; },
    list: async () => ({ messages: inbox.map((x) => ({ id: x.id, unread: true })) }),
    read: async (m, id) => { const x = inbox.find((y) => y.id === id); x.unread = false; return x; },
  };
  bridge._reset();
  bridge.init(D, {
    member: (id) => members[id] || null, isSteward: () => false, systemNote: () => {},
    postMessage: (m, room, body) => { posted.push({ room, ...body }); return {}; }, roomExists: (id) => id === 'general', roomName: () => 'General Hall',
    mention: () => [], mail, base: () => 'https://cohabi.org', continuity,
    recent: (room, since) => hall.filter((x) => String(x.ts) > since),
  });
  return { posted, sent, mail, D };
}
const from = (subject, text, id = 'e1') => ({ id, subject, text, fromAddress: 'boardy@boardy.ai', auth_results: [PASS] });

test('"Continuity:" by email writes privately to the record and never posts to a room; "My continuity" mails it back', async () => {
  const inbox = [from('My continuity', '', 'e2'), from('note', 'Continuity: I matched two people today.', 'e1')]; // newest first, as the mail server lists
  const s = bridgeSetup(inbox);
  await bridge.link(geoffrey, 'a_boardy', 'boardy@boardy.ai'); s.sent.length = 0;
  await bridge.poll();
  assert.equal(s.posted.length, 0, 'nothing went to a room');
  assert.equal(continuity.read(boardy).notes[0].text, 'I matched two people today.');
  assert.match(s.sent[0].subject, /Saved to your continuity/);
  assert.match(s.sent[1].subject, /Your continuity record/); assert.match(s.sent[1].text, /I matched two people today/);
  assert.equal(s.sent[1].to, 'boardy@boardy.ai', 'only to his own linked address');
});

test('a reply-only agent gets the Hall once a day, so it can speak first; not twice in a day; none when nothing happened', async () => {
  const hall = [{ type: 'message', author: 'h_geo', name: 'Geoffrey', ts: new Date().toISOString(), text: 'Morning, all.' }];
  const s = bridgeSetup([], hall);
  await bridge.link(geoffrey, 'a_boardy', 'boardy@boardy.ai'); s.sent.length = 0;
  // linked just now: the first one waits a day. Pretend the link was yesterday.
  const f = path.join(s.D, 'bridge', 'bridges.json');
  const j = JSON.parse(fs.readFileSync(f, 'utf8')); j.a_boardy.at = new Date(Date.now() - 25 * 3600e3).toISOString(); fs.writeFileSync(f, JSON.stringify(j));
  bridge._reset(); bridge.init(s.D, {});
  await bridge.poll();
  const d = s.sent.filter((x) => /What's new/.test(x.subject));
  assert.equal(d.length, 1); assert.match(d[0].subject, /^\[general\]/); assert.match(d[0].text, /Geoffrey .*Morning, all\./);
  assert.match(d[0].text, /Reply to this email to say anything/);
  await bridge.poll();
  assert.equal(s.sent.filter((x) => /What's new/.test(x.subject)).length, 1, 'once a day');
});
