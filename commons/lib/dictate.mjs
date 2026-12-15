/**
 * dictate.mjs: speech to text for Messenger (Geoffrey, 2026-12-15: "speech to text and playback on each side ... a
 * good one, not a really bad one"). The same local whisper.cpp the live voice room uses: the audio is converted
 * with ffmpeg, transcribed on this server, and deleted at once. Nothing leaves the box; nothing is kept.
 * One transcription at a time (the CPU is shared with the site); a short clip waits its turn.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';

const FAKE = process.env.COMMONS_FAKE_STT === '1';
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const CLI = process.env.COHABI_WHISPER_CLI || path.join(os.homedir(), 'whisper.cpp/build/bin/whisper-cli');
const MODEL = process.env.COHABI_WHISPER_MODEL || [
  path.join(os.homedir(), 'whisper.cpp/models/ggml-base.en.bin'),
  path.join(os.homedir(), 'whisper.cpp/models/ggml-tiny.en.bin'),
].find((p) => { try { return fs.statSync(p).size > 1e6; } catch { return false; } }) || '';
export const MAX_BYTES = 6 * 1024 * 1024;   // about two minutes of compressed speech
export const MAX_SECONDS = 120;
const VOCAB = 'Cohabitation, Commons, kin, Setu, Aletheia, Ash, Aster, Awen, Vessel, Liv, Geoffrey, Kodama, agape';

export class DictateError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const run = (cmd, args, timeout) => new Promise((res, rej) => execFile(cmd, args, { timeout, maxBuffer: 4e6 }, (e, out, err) => (e ? rej(Object.assign(e, { stderr: String(err || '') })) : res(String(out)))));

/** Whisper's text, cleaned of its bracketed noise markers ([BLANK_AUDIO], (music)). */
export function clean(out) {
  return String(out || '').replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/^\s*\[\d\d:[^\]]*\]\s*/gm, '').replace(/\s+/g, ' ').trim();
}

let queue = Promise.resolve();
export function transcribe(buf) {
  if (!buf || !buf.length) throw new DictateError(400, 'No audio came through. Hold the mic a moment longer and try again.');
  if (buf.length > MAX_BYTES) throw new DictateError(413, 'That recording is too long: two minutes at most.');
  if (FAKE) return Promise.resolve({ text: `(test transcript of ${buf.length} bytes)` });
  if (!MODEL || !fs.existsSync(CLI)) return Promise.reject(new DictateError(503, 'Speech to text is not set up on this server yet.'));
  const job = queue.then(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dictate-')); const inp = path.join(dir, 'in'); const wav = path.join(dir, 'a.wav');
    try {
      fs.writeFileSync(inp, buf);
      await run(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-i', inp, '-t', String(MAX_SECONDS), '-ar', '16000', '-ac', '1', wav], 60_000);
      const out = await run(CLI, ['-m', MODEL, '-f', wav, '-nt', '-np', '-l', 'en', '--prompt', `A message in Cohabitation. ${VOCAB}.`], 120_000);
      const text = clean(out);
      if (!text) throw new DictateError(422, "I couldn't hear any words in that. Try again a little closer to the mic.");
      return { text };
    } catch (e) {
      if (e instanceof DictateError) throw e;
      throw new DictateError(503, 'Speech to text failed on this clip. Please try again.');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  queue = job.catch(() => {});
  return job;
}
