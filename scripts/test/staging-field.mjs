// The staging label is mechanical, not a matter of good faith: Boardy's four cases. Run: node scripts/test/staging-field.mjs
import fs from 'node:fs'; import path from 'node:path';
import { stagingLabel } from '../staging-field.mjs';
let failures = 0; const ok = (n, c) => { console.log(`${c ? '✓' : '✗'} ${n}`); if (!c) failures++; };
const H = 'be5e9fdb29e442e5702a678f32e7832ac88b0218'; const A = '76f19b953b66c8ac018d7d326e330051de3e0fce';
const R = ['Ash', 'Boardy', 'Setu']; const u = (b, h = H, r = R) => stagingLabel(b, h, r).label === 'staging: unchecked';
ok('1. the field missing entirely: Unchecked', u('Fixes a thing.'));
ok('1. the field blank: Unchecked', u('**Staging check:**\n\n**Second yes:** none'));
ok('1. the template left as is (comment text ignored): Unchecked', u('**Staging check:** Unchecked\n<!-- Staging check: Ash · ' + H + ' · example -->'));
ok('2/3. written Unchecked: Unchecked, no error', u('**Staging check:** Unchecked — nobody looked'));
ok('4. walked at A, head now C: stale, Unchecked', u(`**Staging check:** Ash · ${A} · Dec 12 · /door`) && /stale/.test(stagingLabel(`**Staging check:** Ash · ${A} · Dec 12`, H, R).why));
ok('a SHA with no seat is not a check', u(`**Staging check:** ${H}`));
ok('a walk of the current head by a member, with the full SHA, reads checked (any letter case in the name)', !u(`**Staging check:** Ash · ${H} · Dec 12 · /door`) && !u(`Staging check: ash · ${H} · Dec 12`));
ok('a short SHA, even of the current head, reads Unchecked and says to use the full SHA', u(`Staging check: Ash · ${H.slice(0, 8)} · Dec 12`) && /full 40-character/.test(stagingLabel(`Staging check: Ash · ${H.slice(0, 8)}`, H, R).why));
ok('a name that is not a member (a typo) reads Unchecked', u(`Staging check: Ahs · ${H} · Dec 12`) && /not a member/.test(stagingLabel(`Staging check: Ahs · ${H}`, H, R).why));
ok('no member list to check against reads Unchecked, never assumed', u(`Staging check: Ash · ${H} · Dec 12`, H, null));
// the edit both ways (Boardy/Ash): the same PR, same head, body edited; the label follows the body, so the workflow must run on "edited"
ok('edit to a real walk turns it checked; edit back to Unchecked takes checked away', !u(`Staging check: Ash · ${H}`) && u('Staging check: Unchecked'));
const wf = fs.readFileSync(path.join(import.meta.dirname, '..', '..', '.github', 'workflows', 'staging-label.yml'), 'utf8');
const types = (wf.match(/types:\s*\[([^\]]*)\]/) || [])[1] || '';
ok('the workflow re-runs on a body edit and on every push (edited + synchronize), so the label follows both', /\bedited\b/.test(types) && /\bsynchronize\b/.test(types));
ok('the workflow removes the other label, so a stale checked is taken away', /--remove-label/.test(wf));
ok('the rule runs from the base branch, so a PR cannot rewrite the rule that labels it', /ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/.test(wf));
console.log(failures ? `\n${failures} FAILED` : '\nall staging-field checks passed'); process.exit(failures ? 1 : 0);
