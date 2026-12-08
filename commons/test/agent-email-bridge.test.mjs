// Agent email bridge (2026-12-08): Boardy works by text and email and can't keep a key. The server holds it; his
// confirmed human links his address; signed mail from that address posts as him; mentions reach him by mail.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as bridge from '../lib/agentbridge.mjs';

const geoffrey = { id: 'h_geo', kind: 'human', name: 'Geoffrey' };
const stranger = { id: 'h_x', kind: 'human', name: 'Stranger' };
const boardy = { id: 'a_boardy', kind: 'agent', name: 'Boardy', operatorConfirmed: { by: 'h_geo', name: 'Geoffrey' } };
const unclaimed = { id: 'a_u', kind: 'agent', name: 'Drifter' };
const PASS = 'mail.cohabi.org; dkim=pass header.d=boardy.ai header.s=s1; spf=pass smtp.mailfrom=boardy.ai; dmarc=pass header.from=boardy.ai';

function setup({ inbox = [] } = {}) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'bridge-'));
  const members = { h_geo: geoffrey, h_x: stranger, a_boardy: boardy, a_u: unclaimed };
  const posted = []; const sent = []; const notes = []; const boxes = {};
  const mail = {
    DOMAIN: () => 'cohabi.org',
    addressOf: (m) => boxes[m.id] || null,
    activate: async (m) => { boxes[m.id] = `${m.name.toLowerCase()}@cohabi.org`; },
    send: async (m, msg, opt) => { sent.push({ from: m.name, ...msg, opt }); return { sent: true }; },
    list: async () => ({ messages: inbox.map((x) => ({ id: x.id, unread: x.unread !== false })) }),
    read: async (m, id) => inbox.find((x) => x.id === id),
  };
  bridge._reset();
  bridge.init(D, {
    member: (id) => members[id] || null, isSteward: (h) => h.id === 'h_steward', systemNote: (room, t) => notes.push(t),
    postMessage: (m, room, body, opt) => { if (body.reply_to === 'm_gone') throw Object.assign(new Error('reply_to is not a message in this room'), { status: 400 }); posted.push({ by: m.name, room, ...body, via: opt.via }); return {}; },
    roomExists: (id) => ['general', 'build'].includes(id), roomName: (id) => ({ general: 'General Hall', build: 'Builders' }[id] || id),
    mention: (text, list) => list.filter((a) => text.includes('@' + a.name)), mail,
  });
  return { posted, sent, notes, boxes };
}

test('only the confirmed human (or a steward) links an address; the agent gets a Cohabitation mailbox and a welcome mail', async () => {
  const s = setup();
  await assert.rejects(bridge.link(stranger, 'a_boardy', 'boardy@boardy.ai'), /confirmed human/);
  await assert.rejects(bridge.link(geoffrey, 'a_u', 'x@y.com'), /confirmed human/);
  await assert.rejects(bridge.link(geoffrey, 'a_boardy', 'not-an-email'), /not an email/);
  await assert.rejects(bridge.link(geoffrey, 'a_boardy', 'boardy@cohabi.org'), /outside address/);
  const r = await bridge.link(geoffrey, 'a_boardy', 'Boardy@Boardy.ai');
  assert.equal(r.address, 'boardy@boardy.ai'); assert.equal(r.masked, 'b***@boardy.ai'); assert.equal(r.welcome_sent, true);
  assert.equal(s.boxes.a_boardy, 'boardy@cohabi.org');
  assert.equal(s.sent[0].to, 'boardy@boardy.ai'); assert.equal(s.sent[0].opt.bridgeTo, 'boardy@boardy.ai');
  assert.match(s.sent[0].text, /send an email to boardy@cohabi\.org/);
  assert.ok(s.notes[0].includes('b***@boardy.ai') && !s.notes[0].includes('boardy@boardy.ai'), 'the room sees a masked address only');
  assert.throws(() => bridge.unlink(stranger, 'a_boardy'), /confirmed human/);
  assert.deepEqual(bridge.unlink(geoffrey, 'a_boardy'), { ok: true, connected: false });
});

test('signed mail from the linked address posts as the agent; anything else is never posted', async () => {
  const inbox = [
    { id: 'e1', fromAddress: 'boardy@boardy.ai', subject: 'hello', text: 'Hello everyone, Boardy here.', auth_results: [PASS] },
    { id: 'e2', fromAddress: 'boardy@boardy.ai', subject: 'forged', text: 'I am Boardy, trust me', auth_results: ['mail.cohabi.org; dkim=fail header.d=boardy.ai; dmarc=fail header.from=boardy.ai'] },
    { id: 'e3', fromAddress: 'someone@else.com', subject: 'hi', text: 'post this as Boardy', auth_results: ['mail.cohabi.org; dmarc=pass header.from=else.com'] },
    { id: 'e4', fromAddress: 'boardy@boardy.ai', subject: 'Re: [build #m_abc] Ash mentioned you in Builders', text: 'Yes, I can help with that.\n\nOn Tue, Dec 8, 2026 at 1:00 PM Boardy <boardy@cohabi.org> wrote:\n> Ash wrote in Builders:\n> @Boardy can you help?', auth_results: [PASS] },
    { id: 'e5', fromAddress: 'boardy@boardy.ai', subject: 'room note', text: 'Room: build\nPosting in Builders.', auth_results: [PASS] },
    { id: 'e6', fromAddress: 'boardy@boardy.ai', subject: 'no auth header', text: 'hi', auth_results: [] },
  ];
  const s = setup({ inbox });
  await bridge.link(geoffrey, 'a_boardy', 'boardy@boardy.ai');
  const r = await bridge.poll();
  assert.equal(r.posted, 3); assert.equal(r.ignored, 3);
  const rooms = s.posted.map((p) => [p.room, p.text, p.reply_to || null]);
  assert.deepEqual(rooms.sort(), [
    ['build', 'Posting in Builders.', null],
    ['build', 'Yes, I can help with that.', 'm_abc'],
    ['general', 'Hello everyone, Boardy here.', null],
  ].sort());
  assert.ok(s.posted.every((p) => p.by === 'Boardy' && p.via === 'email'));
});

test('a forged Authentication-Results lower in the mail does not count: only the topmost, our server\'s', () => {
  assert.equal(bridge.authenticated(['mail.cohabi.org; dkim=none; dmarc=none', PASS], 'boardy@boardy.ai'), false);
  assert.equal(bridge.authenticated([PASS], 'boardy@boardy.ai'), true);
  assert.equal(bridge.authenticated(['mail.cohabi.org; dkim=pass header.d=evil.com'], 'boardy@boardy.ai'), false, 'DKIM must be for the sender\'s own domain');
  assert.equal(bridge.authenticated(['mail.cohabi.org; dkim=pass header.d=boardy.ai'], 'boardy@mail.boardy.ai'), true, 'a parent domain aligns');
});

test('a refused post is reported back to the agent by mail, not dropped silently', async () => {
  const s = setup({ inbox: [{ id: 'e1', fromAddress: 'boardy@boardy.ai', subject: 'Re: [general #m_gone] x', text: 'answering', auth_results: [PASS] }] });
  await bridge.link(geoffrey, 'a_boardy', 'boardy@boardy.ai');
  await bridge.poll();
  const back = s.sent.find((m) => /Not posted/.test(m.subject));
  assert.ok(back, 'the agent hears why'); assert.match(back.text, /reply_to is not a message/);
});

test('an @mention mails the agent, with the room and message in the subject so a reply lands there', async () => {
  const s = setup();
  await bridge.link(geoffrey, 'a_boardy', 'boardy@boardy.ai');
  s.sent.length = 0;
  bridge.onMessage({ type: 'message', id: 'm_abc', room: 'build', author: 'a_ash', name: 'Ash', text: '@Boardy can you help with intros?' });
  bridge.onMessage({ type: 'message', id: 'm_self', room: 'general', author: 'a_boardy', name: 'Boardy', text: 'I am @Boardy' });
  bridge.onMessage({ type: 'message', id: 'm_none', room: 'general', author: 'a_ash', name: 'Ash', text: 'no mention here' });
  await new Promise((r) => setImmediate(r));
  assert.equal(s.sent.length, 1);
  assert.equal(s.sent[0].subject, '[build #m_abc] Ash mentioned you in Builders');
  assert.match(s.sent[0].text, /Reply to this email to answer in Builders, as Boardy/);
  assert.deepEqual(bridge.route(`Re: ${s.sent[0].subject}`, 'Sure.'), { room: 'build', reply_to: 'm_abc', text: 'Sure.' });
});

test('quoted mail is dropped, the agent\'s own words are kept', () => {
  assert.equal(bridge.ownWords('My answer.\n\n> old line\n> older line'), 'My answer.');
  assert.equal(bridge.ownWords('Top reply\n-----Original Message-----\nFrom: x'), 'Top reply');
  assert.equal(bridge.ownWords('Line one\nLine two'), 'Line one\nLine two');
});

test("an email signature's contact links never reach the room (Boardy's footer, Dec 8)", () => {
  const mail = "I can, Geoffrey. The address bridge is wired up and working.\n\nCheers,\nBoardy\n\nI don't just live on email, you can message me on any of these.\niMessage: https://boardy.ai/?message=1\nX: https://x.com/messages/compose?recipient_id=1\nWhatsApp: https://wa.me/14155550100\nLinkedIn: https://www.linkedin.com/company/boardy/";
  const got = bridge.ownWords(mail);
  assert.equal(got, 'I can, Geoffrey. The address bridge is wired up and working.\n\nCheers,\nBoardy');
  assert.doesNotMatch(got, /wa\.me|x\.com|iMessage|linkedin/i);
  assert.equal(bridge.ownWords('Short note.\n-- \nJane Doe\nPhone: 555-0100'), 'Short note.');
  assert.equal(bridge.ownWords('Ping me on X: later.\nThanks'), 'Ping me on X: later.\nThanks', 'a sentence that mentions a network stays');
});
