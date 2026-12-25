// node ring/viewer/build.mjs   Puts the real engine, bots and betting maths inside the stadium page. One file, no server.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { runMatch } from '../engine.mjs';
import { makeWorld, bot, BOTS } from '../field.mjs';
const here = p => new URL(p, import.meta.url), read = p => fs.readFileSync(here(p), 'utf8');
export const browserSha = `const sha = s => { const K = sha.K ??= (() => { const p = [], k = [], h = []; for (let n = 2; p.length < 64; n++) if (p.every(q => n % q)) { p.push(n); k.push((Math.cbrt(n) % 1) * 2 ** 32 | 0); if (h.length < 8) h.push((Math.sqrt(n) % 1) * 2 ** 32 | 0); } return { k, h }; })();
  const b = new TextEncoder().encode(s), n = ((b.length + 8) >> 6) + 1, m = new DataView(new ArrayBuffer(n * 64)); b.forEach((x, i) => m.setUint8(i, x)); m.setUint8(b.length, 128); m.setUint32(n * 64 - 8, Math.floor(b.length / 2 ** 29)); m.setUint32(n * 64 - 4, b.length * 8);
  const H = Int32Array.from(K.h), w = new Int32Array(64), r = (x, c) => (x >>> c) | (x << (32 - c));
  for (let i = 0; i < n; i++) { for (let j = 0; j < 64; j++) w[j] = j < 16 ? m.getInt32(i * 64 + j * 4) : (r(w[j-2],17) ^ r(w[j-2],19) ^ (w[j-2] >>> 10)) + w[j-7] + (r(w[j-15],7) ^ r(w[j-15],18) ^ (w[j-15] >>> 3)) + w[j-16];
    let [a, b2, c, d, e, f, g, h] = H; for (let j = 0; j < 64; j++) { const t = (h + (r(e,6) ^ r(e,11) ^ r(e,25)) + ((e & f) ^ (~e & g)) + K.k[j] + w[j]) | 0, u = ((r(a,2) ^ r(a,13) ^ r(a,22)) + ((a & b2) ^ (a & c) ^ (b2 & c))) | 0; h = g; g = f; f = e; e = (d + t) | 0; d = c; c = b2; b2 = a; a = (t + u) | 0; }
    [a, b2, c, d, e, f, g, h].forEach((x, j) => { H[j] = (H[j] + x) | 0; }); }
  return [...H].map(x => (x >>> 0).toString(16).padStart(8, '0')).join(''); };`;
for (const t of ['', 'abc', 'x'.repeat(55), 'x'.repeat(56), 'é'.repeat(500)]) if (new Function(browserSha + 'return sha')()(t) !== createHash('sha256').update(t).digest('hex')) throw new Error('browser sha is wrong');
const strip = f => read(f).split('\n').filter(l => !/^import /.test(l)).join('\n').replace(/^export (async )?(function|const) /gm, '$1$2 ').replace(/^const sha = .*$/m, () => browserSha);
const parts = ['../engine.mjs', '../field.mjs', '../tote.mjs', '../trace.mjs', '../calls.mjs'].map(strip).join('\n');
const form = Object.fromEntries(BOTS.map(b => [b.name, 0]));
for (let s = 1; s <= 500; s++) (await runMatch({ world: makeWorld(s), matchId: 'r' + s, race: true, now: () => 0, players: BOTS.map((b, i) => ({ name: b.name, move: bot(b, s * 31 + i) })) })).first.forEach(n => form[n]++);
const bundle = `window.RING = (() => {\n${parts}\nreturn { runMatch, verifyLog, canonical, sha, ENGINE, makeWorld, bot, BOTS, rng, tote, toTrace, ROUND_SEC, CALLS, LOUD, spoken, clips };\n})();`;
if (/<\/script/i.test(bundle)) throw new Error('script end inside the bundle');
const page = read('./stadium.src.html').replace('/*FORM*/{}', () => JSON.stringify(form)), slot = '<script>\n/*__RING__*/\n</script>\n<script>\n';
const cut = page.indexOf(slot), end = page.lastIndexOf('</script>'); if (cut < 0 || end < cut) throw new Error('stadium.src.html lost its script slot');
const app = page.slice(cut + slot.length, end);
const out = { './stadium.html': page.replace('/*__RING__*/', () => bundle) };
// cohabi.org allows no inline scripts and no outside hosts, so there the scripts are files and three.js is our own copy.
const libs = page.match(/  <script src="https:[^\n]+\n/g) ?? []; if (libs.length !== 2) throw new Error('expected two library scripts');
let head = page.slice(0, cut); for (const l of libs) head = head.replace(l, '');
out['../../commons/public/ring/index.html'] = head.replace(/    @import url\([^\n]+\n/, '')
  .replace('<title>The Ring stadium</title>', '<title>The Ring · Cohabi</title>\n  <meta name="description" content="Ten bots, four gates, one vault. Back one with play credits and challenge a friend to the same match.">\n  <meta property="og:title" content="The Ring">\n  <meta property="og:description" content="Ten bots, four gates, one vault. Back one with play credits.">')
  .replace('\n  </style>\n</head>', '\n  @media (min-width: 861px) { .bets-foot { padding-bottom: 66px !important; } } /* room for the site Feedback button */\n  </style>\n</head>')
  .replace('<div class="phase-pill" id="phasePill">', '<a class="hud-btn" href="/ring" style="text-decoration:none">The Ring</a>\n            <div class="phase-pill" id="phasePill">')
  + ['three.min.js', 'OrbitControls.js', 'engine.js', 'stadium.js'].map(f => `<script src="/static/ring/${f}"></script>\n`).join('') + '</body>\n</html>\n';
out['../../commons/public/ring/engine.js'] = bundle + '\n';
out['../../commons/public/ring/stadium.js'] = app;
if (process.argv.includes('--check')) { const stale = Object.keys(out).filter(f => !fs.existsSync(here(f)) || read(f) !== out[f]); if (stale.length) { console.error('stale, run node ring/viewer/build.mjs:', stale.join(', ')); process.exit(1); } console.log('built pages match their source'); }
else { fs.mkdirSync(here('../../commons/public/ring'), { recursive: true }); for (const [f, t] of Object.entries(out)) fs.writeFileSync(here(f), t); console.log('built', Object.keys(out).join(', ')); }
