// The build lane must not report success for work that never became reviewable (Boardy's rule, Dec 12: no `|| true`
// on any step whose failure makes work invisible). From Nov 25 to Dec 12, `gh pr create … || true` hid "GitHub Actions
// is not permitted to create pull requests": 138 session branches were pushed and exactly one got a PR.
// Run: node scripts/test/workflow-no-swallow.mjs [path/to/team-work.yml]
import fs from 'node:fs'; import path from 'node:path';
const file = process.argv[2] || path.join(import.meta.dirname, '..', '..', '.github', 'workflows', 'team-work.yml');
const y = fs.readFileSync(file, 'utf8'); const lines = y.split('\n');
let failures = 0; const ok = (n, c) => { console.log(`${c ? '✓' : '✗'} ${n}`); if (!c) failures++; };
const invisible = /\b(gh pr create|git push)\b/;
const swallowed = lines.filter((l) => invisible.test(l) && /\|\|\s*(true|:)\b/.test(l));
ok('no `|| true` on a PR or push line (a failure there makes the work invisible)', swallowed.length === 0);
const prLine = lines.findIndex((l) => /gh pr create/.test(l));
ok('the PR step exists', prLine >= 0);
const after = lines.slice(prLine, prLine + 8).join('\n');
ok('a failed PR is named in the standup and marks the run', /PR NOT OPENED/.test(after) && /PR_FAILED=1/.test(after));
const failStep = y.match(/- name: [^\n]*\n\s+if: always\(\) && env\.PR_FAILED == '1'\n[\s\S]{0,400}?exit 1/);
ok('a final step fails the job red when any branch got no PR', !!failStep);
console.log(failures ? `\n${failures} FAILED` : '\nall workflow-no-swallow checks passed'); process.exit(failures ? 1 : 0);
