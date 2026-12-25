// Battle Folders: plain text only, 50,000 bytes in total, pinned by hash. Anyone can write one, human or agent.
import fs from 'node:fs';
import path from 'node:path';
import { canonical, sha } from './engine.mjs';
export const MAX_BYTES = 50_000;
const OK = new Set(['.md', '.txt', '.json']);

export function checkFolder(files) {
  const names = Object.keys(files).sort(); let bytes = 0;
  if (!names.length) throw new Error('empty folder');
  for (const n of names) {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*(\/[A-Za-z0-9][A-Za-z0-9._-]*)*$/.test(n)) throw new Error(`bad file name: ${n}`);
    if (!OK.has(path.posix.extname(n))) throw new Error(`${n}: only .md, .txt and .json (no scripts)`);
    if (typeof files[n] !== 'string' || files[n].includes('\0') || files[n].includes('\uFFFD')) throw new Error(`${n}: not plain UTF-8 text`);
    bytes += Buffer.byteLength(files[n]);
  }
  if (bytes > MAX_BYTES) throw new Error(`folder is ${bytes} bytes; the limit is ${MAX_BYTES}`);
  return { files, bytes, hash: sha(canonical(files)) };
}
export function readFolder(dir) {
  const files = {}; let total = 0;
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (!e.isFile()) throw new Error(`${e.name}: links and special files are not allowed`);
    else { if ((total += fs.statSync(p).size) > MAX_BYTES) throw new Error(`folder is over ${MAX_BYTES} bytes`); files[path.relative(dir, p).split(path.sep).join('/')] = fs.readFileSync(p, 'utf8'); }
  } };
  walk(dir); return checkFolder(files);
}
