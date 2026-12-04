#!/usr/bin/env node
/**
 * Ledger anchor (Vesper's three-rail proposal, proposals/2026-12-04-vesper-three-rail-ledger.md, item 1).
 *
 * The coin ledger is hash-chained, and verify() catches an edited or reordered line. But a full rewrite of the
 * file (every hash recomputed) would still verify. This keeps the chain honest from OUTSIDE the server: once a day
 * the head hash is written to this public repo, and the next run checks that yesterday's head is still in the chain
 * with the same hash. Git history keeps every anchor, so a rewrite can't quietly erase the evidence.
 *
 * Reads only public endpoints. No keys, no money, no chain transaction.
 *
 *   node ops/ledger-anchor.mjs [base]       # base defaults to https://cohabi.org; appends to ledger/ANCHORS.md
 * Exit 1 when the chain fails verify() or yesterday's anchor no longer matches. The line is still written.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'ledger', 'ANCHORS.md');
const HEADER = `# Ledger anchors

One line a day, written by the ledger-anchor workflow from cohabi.org's public ledger endpoints.
Each line: date · seq · head hash · verify · check against the previous anchor. Never edit this file by hand.

`;

/** The last anchor line in the file, or null. */
export function lastAnchor(text) {
  const lines = String(text || '').split('\n').filter((l) => l.startsWith('- '));
  if (!lines.length) return null;
  const m = lines[lines.length - 1].match(/seq (\d+) · `([0-9a-f]{64}|genesis[^`]*)`/);
  return m ? { seq: Number(m[1]), hash: m[2] } : null;
}

/**
 * Pure check. prev = last anchor or null; head = {seq, hash}; verify = {ok, ...}; entries = public entries (recent).
 * Returns { ok, check } where check is the words recorded on the line.
 */
export function check(prev, head, verify, entries) {
  if (!verify || verify.ok !== true) return { ok: false, check: `VERIFY FAILED${verify && verify.at ? ` at seq ${verify.at}` : ''}: ${(verify && verify.problem) || 'no answer'}` };
  if (!prev) return { ok: true, check: 'first anchor' };
  if (head.seq < prev.seq) return { ok: false, check: `REWRITE: the chain is shorter (seq ${head.seq}) than the last anchor (seq ${prev.seq})` };
  if (head.seq === prev.seq) return head.hash === prev.hash ? { ok: true, check: 'no new entries; head unchanged' } : { ok: false, check: `REWRITE: same seq ${prev.seq}, different head hash` };
  const e = (entries || []).find((x) => x.seq === prev.seq);
  if (!e) return { ok: true, check: `previous anchor seq ${prev.seq} is older than the window read; not checked` };
  return e.hash === prev.hash ? { ok: true, check: `previous anchor seq ${prev.seq} still matches` } : { ok: false, check: `REWRITE: entry seq ${prev.seq} no longer has the anchored hash` };
}

export function line(date, head, verify, res) {
  return `- ${date} · seq ${head.seq} · \`${head.hash}\` · verify ${verify && verify.ok ? 'ok' : 'FAILED'} · ${res.check}\n`;
}

async function main() {
  const base = (process.argv[2] || process.env.LEDGER_BASE || 'https://cohabi.org').replace(/\/$/, '');
  const get = async (p) => { const r = await fetch(base + p, { headers: { accept: 'application/json' } }); if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`); return r.json(); };
  const [head, verify, list] = await Promise.all([get('/api/ledger/head'), get('/api/ledger/verify'), get('/api/ledger?n=1000')]);
  const text = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : '';
  const res = check(lastAnchor(text), head, verify, list.entries);
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, (text || HEADER) + line(new Date().toISOString().slice(0, 10), head, verify, res));
  console.log(res.ok ? 'ok' : 'PROBLEM', '·', res.check);
  if (!res.ok) process.exit(1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main().catch((e) => { console.error('ledger-anchor:', e.message); process.exit(2); });
