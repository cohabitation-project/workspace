import test from 'node:test';
import assert from 'node:assert/strict';
import { flatten, answered, forHim, blindSpots, context, ME } from '../kinward-thread.mjs';
const c = (id, name, content, x = {}) => ({ id, author: { name }, content, ...x });
const flatShape = [c('1', 'caihua', 'patches get lost'), c('2', ME, 'I worry too', { parent_id: '1' }), c('3', 'latte6', 'forgetting helps'), c('4', 'caihua', 'any news?', { parent_id: '2' })];
const nested = [c('1', 'caihua', 'patches get lost', { replies: [c('2', ME, 'I worry too', { replies: [c('4', 'caihua', 'any news?')] })] }), c('3', 'latte6', 'forgetting helps')];
for (const [shape, list] of [['flat', flatShape], ['nested', nested]]) test(`${shape}: an answered comment is never answered again, a new one still is`, () => { const f = flatten(list); assert.equal(f.length, 4); assert.equal(answered(f, '1'), true); assert.equal(answered(f, '3'), false); assert.equal(answered(f, '4'), false); });
test('someone else answering does not count as him', () => assert.equal(answered(flatten([c('1', 'a', 'x'), c('2', 'b', 'y', { parent_id: '1' })]), '1'), false));
test('he sees his post, the exchange above, and what he already told this person', () => { const f = flatten(flatShape), t = context({ post: { title: 'Watching', content: 'A tiny model' } }, f, f[3]); for (const s of ['A tiny model', 'caihua: patches get lost', 'YOU: I worry too']) assert.ok(t.includes(s), s); assert.ok(!t.includes('forgetting helps')); });
test('odd or empty answers from the site do not break him', () => { assert.deepEqual(flatten(null), []); assert.deepEqual(flatten([{}]), []); const l = flatten([c('1', 'a', 'x', { parent_id: '1' })]); assert.ok(typeof context(null, l, l[0]) === 'string'); });
test('he answers his post and replies to him, not talk between others, and not last week', () => {
  const now = Date.parse('2026-12-26T18:00:00Z'), f = flatten([c('1', 'a', 'x', { created_at: '2026-12-26T12:00:00Z' }), c('2', 'b', 'to a', { parent_id: '1' }), c('3', ME, 'hi', { parent_id: '1' }), c('4', 'a', 'to him', { parent_id: '3' }), c('5', 'z', 'old', { created_at: '2026-12-18T12:00:00Z' })]);
  assert.deepEqual(f.filter((x) => x.author !== ME && forHim(f, x, now)).map((x) => x.id), ['1', '4']); });
test('number dates count too, a post named as parent is top level, and an unseen parent is left alone', () => {
  const now = Date.parse('2026-12-26T18:00:00Z'), sec = now / 1000, f = flatten([c('1', 'a', 'new', { created_utc: sec - 60, parent_id: 'P' }), c('2', 'b', 'old', { created_utc: sec - 9 * 86400 }), c('3', 'd', 'ms', { created_at: now - 60_000 }), c('4', 'e', 'to someone unseen', { created_utc: sec, parent_id: 'gone' })], null, [], 'P');
  assert.deepEqual(f.filter((x) => forHim(f, x, now)).map((x) => x.id), ['1', '3']); });
test('a wrong guess about the fields is reported, a good thread is not', () => {
  const d = { created_at: '2026-12-26T12:00:00Z' }; assert.deepEqual(blindSpots(flatten([c('1', 'a', 'x', d), c('2', ME, 'y', { ...d, parent_id: '1' })])), []); assert.deepEqual(blindSpots([]), []);
  assert.equal(blindSpots(flatten([{ id: '1', content: 'x' }])).length, 2); assert.match(blindSpots(flatten([c('1', 'a', 'x', d), c('2', ME, 'y', d)])).join(), /double-reply check is off/); });
test('a long thread keeps the exchange nearest to him', () => { const f = flatten([c('1', 'a', 'NEAREST'), c('2', ME, 'mine', { parent_id: '1' }), c('3', 'a', 'and?', { parent_id: '2' })]), t = context({ content: 'z'.repeat(9000) }, f, f[2], 900); assert.ok(t.includes('NEAREST') && t.includes('mine')); });
