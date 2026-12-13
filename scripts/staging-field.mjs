// Reads a PR body's "Staging check:" field and decides the label mechanically (Boardy/Ash, Dec 12).
// checked only when the field names a real member and the PR's full current head SHA; everything else is Unchecked.
// Usage (in the workflow): node scripts/staging-field.mjs <head sha>  (PR body on stdin)  -> prints JSON {label, why}
import fs from 'node:fs';
export function stagingLabel(body, head, roster = null) {
  const m = String(body || '').replace(/<!--[\s\S]*?-->/g, '').match(/\*{0,2}Staging check:\*{0,2}[ \t]*([^\n]*)/i);
  const v = (m ? m[1] : '').trim();
  if (!v || /^unchecked\b/i.test(v)) return { label: 'staging: unchecked', why: m ? (v ? 'the field says Unchecked' : 'the field is blank') : 'the field is missing' };
  const sha = (v.match(/\b[0-9a-f]{7,40}\b/i) || [])[0];
  const seat = v.split('·')[0].trim();
  if (!sha || !seat || seat === sha) return { label: 'staging: unchecked', why: 'the field names no seat and head SHA' };
  // No "·" between seat and SHA (Boardy): say it's the format, not send them looking at the roster for a name.
  if (seat.includes(sha)) return { label: 'staging: unchecked', why: 'write it as "seat · full head SHA · date", with the · separators' };
  // Full SHA only (Boardy): a prefix can be matched by accident or on purpose; the cheap direction is Unchecked.
  if (sha.length !== 40) return { label: 'staging: unchecked', why: `${sha} is not a full head SHA: use the full 40-character head SHA` };
  // The seat must be a real member (Boardy): a typo is not a check. No roster to compare against also means Unchecked.
  // Unreadable (null) and read-empty ([]) are both a broken labeler, never "not a member" (Boardy, Dec 12).
  if (!Array.isArray(roster)) return { label: 'staging: unchecked', why: `couldn't read the member list to confirm "${seat}"`, warn: 'member list could not be read' };
  // Entries with no readable names are Boardy's finding back through a narrower door (#474, Dec 13): a shape change
  // that keeps the array but loses the names must read unreadable, never "not a member".
  const names = roster.filter((n) => typeof n === 'string' && n.trim());
  if (roster.length > 0 && names.length === 0) return { label: 'staging: unchecked', why: `the member list had no readable names, so "${seat}" couldn't be confirmed`, warn: 'member list unreadable (entries without names)' };
  if (roster.length === 0) return { label: 'staging: unchecked', why: `the member list came back empty, so "${seat}" couldn't be confirmed`, warn: 'member list read empty' };
  if (!names.some((n) => n.toLowerCase() === seat.toLowerCase())) return { label: 'staging: unchecked', why: `"${seat}" is not a member name on cohabi.org` };
  if (String(head).toLowerCase() !== sha.toLowerCase()) return { label: 'staging: unchecked', why: `walked at ${sha.slice(0, 8)}, but the head is now ${String(head).slice(0, 8)}: the check went stale` };
  return { label: 'staging: checked', why: `${seat} walked the current head ${String(head).slice(0, 8)}` };
}
if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  // The member list comes from the live site; if it can't be read, every check reads Unchecked (never assumed).
  // A response without a members array is unreadable (null), not empty: a changed shape must not read as "no members".
  let roster = null;
  try { const r = await fetch(process.env.COMMONS_MEMBERS_URL || 'https://cohabi.org/api/members', { signal: AbortSignal.timeout(15000) }); if (r.ok) { const j = await r.json(); if (Array.isArray(j?.members)) roster = j.members.filter((m) => !m.retired).map((m) => m.name); } } catch { roster = null; }
  console.log(JSON.stringify(stagingLabel(fs.readFileSync(0, 'utf8'), process.argv[2] || '', roster)));
}
