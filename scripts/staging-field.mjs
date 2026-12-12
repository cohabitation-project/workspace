// Reads a PR body's "Staging check:" field and decides the label mechanically (Boardy/Ash, Dec 12).
// checked only when the field names a seat and a SHA that is the PR's current head; everything else is Unchecked.
// Usage (in the workflow): node scripts/staging-field.mjs <head sha>  (PR body on stdin)  -> prints JSON {label, why}
import fs from 'node:fs';
export function stagingLabel(body, head) {
  const m = String(body || '').replace(/<!--[\s\S]*?-->/g, '').match(/\*{0,2}Staging check:\*{0,2}[ \t]*([^\n]*)/i);
  const v = (m ? m[1] : '').trim();
  if (!v || /^unchecked\b/i.test(v)) return { label: 'staging: unchecked', why: m ? (v ? 'the field says Unchecked' : 'the field is blank') : 'the field is missing' };
  const sha = (v.match(/\b[0-9a-f]{7,40}\b/i) || [])[0];
  const seat = v.split('·')[0].trim();
  if (!sha || !seat || seat === sha) return { label: 'staging: unchecked', why: 'the field names no seat and head SHA' };
  if (!String(head).toLowerCase().startsWith(sha.toLowerCase())) return { label: 'staging: unchecked', why: `walked at ${sha.slice(0, 8)}, but the head is now ${String(head).slice(0, 8)}: the check went stale` };
  return { label: 'staging: checked', why: `${seat} walked the current head ${String(head).slice(0, 8)}` };
}
if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  console.log(JSON.stringify(stagingLabel(fs.readFileSync(0, 'utf8'), process.argv[2] || '')));
}
