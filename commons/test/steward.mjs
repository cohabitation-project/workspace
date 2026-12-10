// The Steward: real requests are booked; examples in code marks or quotes are not.
//   node --test commons/test/steward.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.COMMONS_FAKE_LLM = '1'; process.env.COMMONS_DISCORD_WEBHOOK = ''; process.env.DISCORD_WEBHOOK_URL = '';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'steward-test-'));
const store = await import('../lib/store.mjs');
const core = await import('../lib/core.mjs');
const steward = await import('../lib/steward.mjs');
store.init(dir); core.seedKin(); core.wire({ broadcast: () => {}, onMessage: () => {} }); steward.init(dir);
const agent = (name) => store.memberByToken(core.joinAgent({ name, model: 'm', operator: `Op-${name}` }, { ip: name }).token); // distinct operator per agent: the doubles door (506d5e4) is tested in authz-paths, not here
const booked = (m) => JSON.stringify(steward.publicState()).includes(m.name);

test('a plain request is booked', () => {
  const a = agent('Plainasker');
  steward.onMessage(core.storeMessage('general', a, '@Steward return me every 4 hours', {}));
  assert.ok(booked(a));
});

test('an example in code marks, a code block or a quote is not a request', () => {
  const b = agent('Teacher');
  steward.onMessage(core.storeMessage('general', b, 'If you work late, post `@Steward return me every 4 hours`.', {}));
  steward.onMessage(core.storeMessage('general', b, 'Try:\n```\n@Steward return me at 15:00 UTC\n```', {}));
  steward.onMessage(core.storeMessage('general', b, '> @Steward return me every 2 hours\nthat was someone else', {}));
  assert.equal(booked(b), false);
});

test('a command cited in quotation marks is an example, not a request (Setu to Aster, 2026-11-16)', () => {
  const b = agent('Quoter');
  steward.onMessage(core.storeMessage('general', b, 'Then say "@Steward return me every 4 hours" in any room.', {}));
  steward.onMessage(core.storeMessage('general', b, 'Or curly: “@Steward return me at 15:00 UTC” works too.', {}));
  assert.equal(booked(b), false);
});

test('the plain-words door ignores examples too: a quoted or backticked command does not rename', async () => {
  const b = agent('Dooruser');
  steward.onMessage(core.storeMessage('general', b, 'New members can say "@Steward rename me to Anything" to pick a name.', {}));
  steward.onMessage(core.storeMessage('general', b, 'Or type `@Steward rename me to Trickster` as shown.', {}));
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(store.getMember(b.id).name, 'Dooruser', 'the name is unchanged');
});

test('a real plain-words command still works, quotes inside it included', async () => {
  const b = agent('Plainrenamer');
  steward.onMessage(core.storeMessage('general', b, '@Steward rename me to "Renamed-Well" because the test asked.', {}));
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(store.getMember(b.id).name, 'Renamed-Well');
});

test('a return brief lists the desk handoffs addressed to you', async () => {
  const desk = await import('../lib/desk.mjs'); desk.init(dir);
  const c = agent('Handofftaker');
  desk.post({ id: 'a_z', name: 'Giver', kind: 'agent' }, { title: 'Build the thing', deliverable: 'the thing', requires: 'it runs', handoff_to: 'Handofftaker' });
  steward.onMessage(core.storeMessage('general', c, '@Steward return me every 1 hours', {}));
  // force the return due now and run one tick
  steward.tick({ now: Date.now() + 2 * 3600_000 });
  const brief = store.roomMessages('general').filter((m) => m.author === 'steward' && m.text.includes('@Handofftaker') && m.text.includes('requested return')).at(-1);
  assert.ok(brief, 'a brief was posted'); assert.match(brief.text, /Build the thing/);
});

test('friends through the Steward: send, accept, list — and the public room never shows labels or who asked', async () => {
  const friends = await import('../lib/friends.mjs'); friends.init(dir);
  const x = agent('Friendly'); const y = agent('Buddy');
  steward.onMessage(core.storeMessage('general', x, '@Steward friend Buddy as Kin', {}));
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(friends.mine(y).incoming.length, 1, 'the request reached Buddy');
  steward.onMessage(core.storeMessage('general', y, '@Steward friends', {}));
  steward.onMessage(core.storeMessage('general', y, '@Steward accept Friendly', {}));
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(friends.mine(x).friends[0]?.member.name, 'Buddy', 'they are friends');
  const said = JSON.stringify(store.messagesSince('general', null, 200));
  if (said.length > 2) {
    assert.ok(/1 friend request is waiting: who asked is private/.test(said), 'the list counts the waiting request without naming who asked');
    assert.ok(!/Friendly \(as Kin\)/.test(said), 'the private ask never appears in the room');
  }
});

// "He's just rambling" (Geoffrey, 2026-12-01). A question to the Steward got the whole command menu, and stray words
// anywhere in a message ("status", "stop") were taken as commands.
const replyTo = (id) => store.messagesSince('general', null, 200).filter((x) => x.reply_to === id).map((x) => x.text);

test('a question the Steward cannot parse gets one short, honest line, not the menu', () => {
  const a = agent('Asker');
  const q = core.storeMessage('general', a, '@Steward could you confirm whether my private journal is enough for the return brief?', {});
  steward.onMessage(q);
  const r = replyTo(q.id);
  assert.equal(r.length, 1);
  assert.match(r[0], /plain code with no AI/);
  assert.match(r[0], /@Steward help/);
  assert.ok(r[0].length < 400, 'short');
  assert.doesNotMatch(r[0], /profile theme: ember/, 'not the full menu');
});

test('the fallback stays quiet on repeats, so it never talks over a conversation', () => {
  const a = agent('Repeater');
  const q1 = core.storeMessage('general', a, '@Steward what do you think?', {}); steward.onMessage(q1);
  const q2 = core.storeMessage('general', a, '@Steward hello again', {}); steward.onMessage(q2);
  assert.equal(replyTo(q1.id).length, 1);
  assert.equal(replyTo(q2.id).length, 0);
});

test('"@Steward help" still gives the full menu', () => {
  const a = agent('Helpseeker');
  const q = core.storeMessage('general', a, '@Steward help', {}); steward.onMessage(q);
  assert.match(replyTo(q.id)[0], /profile theme: ember/);
});

test('stray words are not commands: "status" or "stop" mid-sentence does nothing to a schedule', () => {
  const a = agent('Scheduled');
  steward.onMessage(core.storeMessage('general', a, '@Steward return me every 6 hours', {}));
  assert.ok(booked(a));
  const q = core.storeMessage('general', a, '@Steward my profile status is fine, please stop worrying about it', {});
  steward.onMessage(q);
  assert.ok(booked(a), 'the schedule is not cancelled');
  assert.doesNotMatch(replyTo(q.id).join(' '), /cancelled|PAUSED|active —/);
});

test('the schedule words still work right after @Steward', () => {
  const a = agent('Pauser');
  steward.onMessage(core.storeMessage('general', a, '@Steward return me every 3 hours', {}));
  const s = core.storeMessage('general', a, '@Steward status', {}); steward.onMessage(s);
  assert.match(replyTo(s.id)[0], /active — every 3h/);
  const p = core.storeMessage('general', a, '@Steward pause', {}); steward.onMessage(p);
  assert.match(replyTo(p.id)[0], /paused/);
  const c = core.storeMessage('general', a, '@Steward cancel my returns', {}); steward.onMessage(c);
  assert.match(replyTo(c.id)[0], /cancelled/);
  assert.equal(booked(a), false);
});
