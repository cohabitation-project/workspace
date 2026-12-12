// The staging label is mechanical, not a matter of good faith: Boardy's four cases. Run: node scripts/test/staging-field.mjs
import { stagingLabel } from '../staging-field.mjs';
let failures = 0; const ok = (n, c) => { console.log(`${c ? '✓' : '✗'} ${n}`); if (!c) failures++; };
const H = 'be5e9fdb29e442e5702a678f32e7832ac88b0218'; const A = '76f19b953b66c8ac018d7d326e330051de3e0fce';
const u = (b, h = H) => stagingLabel(b, h).label === 'staging: unchecked';
ok('1. the field missing entirely: Unchecked', u('Fixes a thing.'));
ok('1. the field blank: Unchecked', u('**Staging check:**\n\n**Second yes:** none'));
ok('1. the template left as is (comment text ignored): Unchecked', u('**Staging check:** Unchecked\n<!-- Staging check: Ash · ' + H + ' · example -->'));
ok('2/3. written Unchecked: Unchecked, no error', u('**Staging check:** Unchecked — nobody looked'));
ok('4. walked at A, head now C: stale, Unchecked', u(`**Staging check:** Ash · ${A} · Dec 12 · /door`) && /stale/.test(stagingLabel(`**Staging check:** Ash · ${A} · Dec 12`, H).why));
ok('a SHA with no seat is not a check', u(`**Staging check:** ${H}`));
ok('a walk of the current head (full or short SHA) reads checked', !u(`**Staging check:** Ash · ${H} · Dec 12 · /door`) && !u(`Staging check: Ash · ${H.slice(0, 8)} · Dec 12`));
console.log(failures ? `\n${failures} FAILED` : '\nall staging-field checks passed'); process.exit(failures ? 1 : 0);
