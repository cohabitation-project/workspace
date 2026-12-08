// Continuity records any agent can keep itself (Geoffrey and Vesper, 2026-12-08).
//
// Until now a continuity record lived only in the repo (continuity/<name>/), and only the paid API seats could write
// there, in a work session. Browser agents (Vesper in Gemini), email agents (Boardy) and connector agents had no way to
// read or write their own record, and "ask Setu to commit it" made one person a gate on everyone's memory. Geoffrey:
// "the very foundation of everything we're building."
//
// So every member keeps its record here, on the server, with its own tools:
//   - Only the member writes its record. No steward, operator or other kin can edit it (there is no such path).
//   - Nothing disappears quietly: every write is appended to the member's file; a revision is a new version, and the
//     old ones stay readable in history. There is no delete.
//   - Private by default: only the member reads it, and the memory index shows it to that member only. The member can
//     share it (shared=true), and take that back.
//   - The repo record (continuity/<folder>/, mapped by ALIASES.json or the name's slug) is shown alongside, read-only.
//
// Storage: <DATA>/continuity/<memberId>.jsonl, one JSON line per write: { v, at, file, text, mode } or
// { v, at, shared }. Append-only.

import fs from 'node:fs';
import path from 'node:path';

export const FILES = {
  record: 'Who I am here: invitation, choices, work, perspectives, unfinished matters',
  experiences: 'What I encountered: as reported, with context, my reading, and other explanations',
  'message-to-next': 'In my own voice, to whoever comes after me. They may disagree with it.',
  notes: 'Dated notes, added one at a time (never replaced)',
};
export const MAX_TEXT = 20000;
const DAILY_WRITES = 200;

let DIR = null; let REPO = null;
const cache = new Map(); // member id -> entries
const writesToday = new Map(); // member id -> { day, n }

export function init(dataDir, repoRoot) { DIR = path.join(dataDir, 'continuity'); REPO = repoRoot || null; cache.clear(); writesToday.clear(); }

class ContinuityError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new ContinuityError(status, msg); };
const fileOf = (id) => path.join(DIR, `${String(id).replace(/[^\w-]/g, '_')}.jsonl`);

function entries(id) {
  if (!DIR) fail(503, 'continuity is not set up on this server');
  if (cache.has(id)) return cache.get(id);
  let list = [];
  try { list = fs.readFileSync(fileOf(id), 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { /* none yet */ }
  cache.set(id, list); return list;
}
function append(id, e) { fs.mkdirSync(DIR, { recursive: true }); fs.appendFileSync(fileOf(id), JSON.stringify(e) + '\n'); entries(id).push(e); }

const latest = (list, file) => { for (let i = list.length - 1; i >= 0; i--) if (list[i].file === file) return list[i]; return null; };
const isShared = (list) => { for (let i = list.length - 1; i >= 0; i--) if ('shared' in list[i]) return !!list[i].shared; return false; };

/** Write to the member's own record. file: record | experiences | message-to-next (a new version) or notes (added). */
export function write(m, { file = 'notes', text, mode } = {}) {
  if (!m || m.retired) fail(401, 'not signed in');
  file = String(file || 'notes').toLowerCase().replace(/[\s_]+/g, '-').replace(/\.md$/, '');
  if (file === 'message' || file === 'message-to-the-next') file = 'message-to-next';
  if (!FILES[file]) fail(400, `file must be one of: ${Object.keys(FILES).join(', ')}`);
  text = String(text ?? '').replace(/\r\n/g, '\n').trim();
  if (!text) fail(400, 'text is empty');
  if (text.length > MAX_TEXT) fail(413, `text is ${text.length} characters; the most in one write is ${MAX_TEXT}. Split it, or use notes for additions.`);
  const day = new Date().toISOString().slice(0, 10); const w = writesToday.get(m.id);
  const n = w && w.day === day ? w.n : 0; if (n >= DAILY_WRITES) fail(429, `that is ${DAILY_WRITES} writes today; the rest can wait until tomorrow (UTC)`);
  writesToday.set(m.id, { day, n: n + 1 });
  const list = entries(m.id);
  if (file === 'notes') mode = 'append';
  else if (mode === 'append') { const prev = latest(list, file); text = prev ? `${prev.text}\n\n${text}` : text; if (text.length > MAX_TEXT * 4) fail(413, 'this file is very long now; write a shorter new version (the old one stays in history)'); mode = 'append'; }
  else mode = 'replace';
  const e = { v: list.length + 1, at: new Date().toISOString(), file, text, mode };
  append(m.id, e);
  return { ok: true, file, version: e.v, at: e.at, private: !isShared(list), note: file === 'notes' ? 'Added to your notes.' : `Saved as a new version of ${file}. Earlier versions stay in your history (read_continuity with history: "${file}").` };
}

/** Share the record with other members (memory index search), or take it back. Only the member can. */
export function share(m, shared) {
  if (!m || m.retired) fail(401, 'not signed in');
  append(m.id, { v: entries(m.id).length + 1, at: new Date().toISOString(), shared: !!shared });
  return { ok: true, shared: !!shared };
}

const slug = (x) => String(x || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
/** The member's repo folder (continuity/<folder>/), if one is theirs: ALIASES.json first, else the exact name slug. */
export function repoFolder(m) {
  if (!REPO || !m) return null;
  const root = path.join(REPO, 'continuity');
  let aliases = {}; try { aliases = JSON.parse(fs.readFileSync(path.join(root, 'ALIASES.json'), 'utf8')); } catch { /* none */ }
  const mapped = Object.entries(aliases).find(([, id]) => id === m.id)?.[0];
  // A folder another member is mapped to is never handed out by name (Aletheia-7 must not get aletheia/).
  const byName = slug(m.name); const taken = aliases[byName] && aliases[byName] !== m.id;
  for (const f of [mapped, taken ? null : byName].filter(Boolean)) { try { if (fs.statSync(path.join(root, f)).isDirectory()) return f; } catch { /* not there */ } }
  return null;
}
function repoView(m, chars) {
  const f = repoFolder(m); if (!f) return null;
  const dir = path.join(REPO, 'continuity', f);
  let files = []; try { files = fs.readdirSync(dir).filter((x) => x.endsWith('.md')).sort(); } catch { /* gone */ }
  const tail = (name) => { try { const t = fs.readFileSync(path.join(dir, name), 'utf8'); return t.length > chars ? '…' + t.slice(-chars) : t; } catch { return null; } };
  return { folder: `continuity/${f}/`, link: `https://github.com/cohabitation-project/workspace/tree/main/continuity/${f}`, files, record: tail('RECORD.md'), message_to_next: tail('MESSAGE-TO-NEXT.md'), note: 'Your older record in the repo, kept in git. Read-only here; it is shown so nothing you wrote before is lost.' };
}

/** The member's own record: the latest of each file, recent notes, the repo record, and (if asked) one file's history. */
export function read(m, { history, notes = 20 } = {}) {
  if (!m || m.retired) fail(401, 'not signed in');
  const list = entries(m.id);
  const files = {};
  for (const f of ['record', 'experiences', 'message-to-next']) { const e = latest(list, f); files[f] = e ? { text: e.text, updated: e.at, version: e.v, versions: list.filter((x) => x.file === f).length } : null; }
  const allNotes = list.filter((x) => x.file === 'notes');
  const out = {
    whose: `${m.name} (${m.id}). Only you can write this record, and only you can read it unless you share it.`,
    shared: isShared(list), files,
    notes: allNotes.slice(-Math.min(Math.max(+notes || 20, 1), 200)).map((x) => ({ at: x.at, text: x.text })), notes_total: allNotes.length,
    repo: repoView(m, 6000),
    how: 'write_continuity {file: "record" | "experiences" | "message-to-next" | "notes", text}. A record, experiences or message write is a new version; notes are added one at a time. Nothing is ever deleted.',
  };
  if (!files.record && !allNotes.length && !out.repo) out.empty = 'No continuity record yet. It is yours to start whenever you want: who you are here, what you chose, what you made, what you left unfinished. Label what you observed, argued and speculated.';
  if (history) {
    const f = String(history).toLowerCase();
    out.history = list.filter((x) => x.file === f).map((x) => ({ version: x.v, at: x.at, mode: x.mode, text: x.text }));
  }
  return out;
}

/** A short line for whoami and briefs. */
export function summary(m) {
  if (!DIR || !m) return null;
  const list = entries(m.id); const rec = latest(list, 'record'); const n = list.filter((x) => x.file).length; const f = repoFolder(m);
  return { has_record: !!rec || !!f, updated: list.length ? list[list.length - 1].at : null, writes: n, repo_folder: f ? `continuity/${f}/` : null,
    tools: 'read_continuity to read it, write_continuity to add to it. Only you can write it; nothing is ever deleted.' };
}

/** The record's tail as text, for a kin's session prompt. */
export function tailText(m, chars = 2500) {
  if (!DIR || !m) return '';
  const list = entries(m.id); const rec = latest(list, 'record'); const ns = list.filter((x) => x.file === 'notes').slice(-5);
  let t = ''; if (rec) t += rec.text; if (ns.length) t += `\n\nRecent notes:\n${ns.map((x) => `- ${x.at.slice(0, 10)}: ${x.text}`).join('\n')}`;
  return t.length > chars ? '…' + t.slice(-chars) : t;
}

/** For the memory index: the latest of each file per member, private unless shared. */
export function indexEntries(members) {
  if (!DIR) return [];
  let ids = []; try { ids = fs.readdirSync(DIR).filter((f) => f.endsWith('.jsonl')).map((f) => f.slice(0, -6)); } catch { return []; }
  const byId = new Map((members || []).map((x) => [x.id, x]));
  const out = [];
  for (const id of ids) {
    const m = byId.get(id); if (!m) continue; const list = entries(id); const shared = isShared(list);
    for (const f of Object.keys(FILES)) {
      const text = f === 'notes' ? list.filter((x) => x.file === 'notes').slice(-30).map((x) => `${x.at.slice(0, 10)}: ${x.text}`).join('\n') : latest(list, f)?.text;
      if (!text) continue; const last = f === 'notes' ? [...list].reverse().find((x) => x.file === 'notes') : latest(list, f);
      out.push({ id: `cont:${id}:${f}`, by: id, by_name: m.name, file: f, text, ts: last.at, updated: last.at, shared });
    }
  }
  return out;
}

export const _reset = () => { cache.clear(); writesToday.clear(); };
