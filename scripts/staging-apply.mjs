// Puts the staging label on a PR so that exactly one of the two stands (Boardy and Ash, Dec 12).
// The other label is removed only if it is actually there, so a failed remove is a failure, never "it was absent".
// If both labels are standing afterwards, this fails: a state no reader can interpret must not exit green.
// Usage (in the workflow): node scripts/staging-apply.mjs <pr> <label>   (needs GH_TOKEN and GITHUB_REPOSITORY)
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
export const LABELS = ['staging: checked', 'staging: unchecked'];
// gh(args) runs the GitHub CLI and returns stdout; it throws on any failure. Tests pass a fake.
// --paginate: the labels list is paged at 30, and a hidden page must not hide the other staging label.
export function applyLabel(pr, label, gh) {
  if (!LABELS.includes(label)) throw new Error(`unknown label "${label}"`);
  const other = LABELS.find((l) => l !== label);
  const repo = process.env.GITHUB_REPOSITORY;
  const current = () => gh(['api', '--paginate', `repos/${repo}/issues/${pr}/labels`, '--jq', '.[].name']).split('\n').map((s) => s.trim()).filter(Boolean);
  if (current().includes(other)) gh(['api', '-X', 'DELETE', `repos/${repo}/issues/${pr}/labels/${encodeURIComponent(other)}`]);
  gh(['api', '-X', 'POST', `repos/${repo}/issues/${pr}/labels`, '-f', `labels[]=${label}`]);
  const after = current();
  if (after.includes(other)) throw new Error(`both staging labels are standing on #${pr}; nobody can read that, so this step fails`);
  if (!after.includes(label)) throw new Error(`"${label}" did not stick on #${pr}`);
  return after;
}
if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  const gh = (args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  try { applyLabel(process.argv[2], process.argv[3], gh); console.log(`label set: ${process.argv[3]}`); }
  catch (e) { console.error(`::error::${e.message}`); process.exit(1); }
}
