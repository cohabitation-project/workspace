/**
 * crew-opencode.mjs: the crew worker runs on OpenCode, an existing open-source coding agent, instead of our own
 * tool loop (Geoffrey, Dec 17-18: "draw on existing systems… we're not inventing this").
 *
 * What stays ours, around it: the Desk card (what to do, which files, which tests), the daily cap, the branch and
 * pull request, and the verdict. What OpenCode does: the part millions of people already use such tools for, which is
 * read the code, edit, run the tests, fix, repeat.
 *
 * How one session goes (called from team-agent.mjs deskSession when the team's worker is "opencode"):
 *   1. A plain copy of the repository is made in a temp folder: no .git, so no checkout credentials; node_modules
 *      are copied in so tests can run. OpenCode works there, never in the real tree.
 *   2. OpenCode runs headless as an unprivileged user with a scrubbed environment: only its model key. It cannot read
 *      the runner's other secrets (the Commons key, the GitHub token). Web fetches and pushes are denied in its config.
 *      If there is no separate unprivileged user to run as, the worker is refused and the session uses the old loop.
 *   3. Afterwards the runner, not the model, decides what counts: only files inside the card's allowed_files are
 *      copied back into the real tree. Anything else it touched is listed and dropped.
 *   4. The runner then runs the card's tests on the bench (fresh copy, no secrets) and records the outcome on the
 *      Desk itself: a hand-in when they pass, a failure with the bench's words when they don't. The model's own claim
 *      of success is never the verdict.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const OPENCODE_VERSION = '1.19.6'; // pinned: the workflow installs exactly this
export const MINUTES_BY_SIZE = { S: 8, M: 14 };

/** provider/model as OpenCode names it, from a roster entry. */
export function opencodeModel(agent) {
  if (agent.provider === 'anthropic') return `anthropic/${agent.model}`;
  if (agent.provider === 'openrouter') return `openrouter/${agent.model}`;
  throw new Error(`no OpenCode provider mapping for ${agent.provider}`);
}

/** The config OpenCode runs under (V1 "permission" schema, which 1.19.x reads). */
export function opencodeConfig(agent) {
  const cfg = {
    $schema: 'https://opencode.ai/config.json',
    autoupdate: false,
    share: 'disabled',
    permission: {
      webfetch: 'deny',
      edit: 'allow',
      bash: { '*': 'allow', 'git push*': 'deny', 'curl *': 'deny', 'wget *': 'deny', 'ssh *': 'deny', 'scp *': 'deny', 'nc *': 'deny', 'sudo *': 'deny' },
    },
  };
  if (agent.provider === 'openrouter') cfg.provider = { openrouter: { models: { [agent.model]: {} } } };
  return cfg;
}

const inAllowed = (rel, allowed) => (allowed || []).some((f) => rel === f || rel.startsWith(f.endsWith('/') ? f : f + '/'));
const SKIP = new Set(['.git', 'node_modules', '.opencode']);

/** The task as the worker reads it: the card, whole, plus how to work. Pure. */
export function buildPrompt(item, agentsDoc = '') {
  const L = (k, v) => (v && String(v).trim() ? `${k}: ${v}` : '');
  // Only the "never" list from the house rules: the rest of that file describes the old loop's tools, which this worker doesn't have.
  const never = (/## What is never yours to do\n([\s\S]*?)(\n## |$)/.exec(agentsDoc) || [])[1]?.trim() || '';
  return [
    `You are doing ONE task in this repository. Work only on it, then stop.`,
    ``,
    `# The task (Desk item ${item.id})`,
    L('Title', item.title), L('What done looks like', item.deliverable), L('Done when', item.done_when),
    L('How it will be checked', item.requires), L('Context', item.context),
    ``,
    `# Boundaries`,
    `You may change ONLY these paths: ${(item.allowed_files || []).join(', ') || '(none listed)'}. Changes anywhere else are thrown away.`,
    (item.forbidden_files || []).length ? `Never touch: ${item.forbidden_files.join(', ')}.` : '',
    ``,
    `# How to work`,
    `1. Read only what you need. Open the files named above and any example the context points to; do not tour the repository.`,
    `2. Write your change EARLY, then improve it. A written draft beats a perfect plan.`,
    (item.test_cmd || []).length ? `3. Run the tests yourself and fix what fails: ${item.test_cmd.map((t) => `node --test ${t}`).join(' ; ')}` : `3. There are no tests for this item; re-read your file against "Done when".`,
    `4. When the tests pass, stop and say in two or three plain sentences what you changed. Do not commit, push, or open anything: the runner collects your files and runs the tests again on a clean copy. That run is the verdict, not your say-so.`,
    `If the task cannot be done as written, say exactly why and stop. Never guess.`,
    never ? `\n# Never yours to do\n${never}` : '',
  ].filter((x) => x !== '').join('\n');
}

/** A plain copy of the tree for the worker: no .git, node_modules linked, world-writable so user nobody can work. */
export function makeWorkCopy(root) {
  const W = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-work-'));
  fs.cpSync(root, W, { recursive: true, filter: (src) => !SKIP.has(path.basename(src)) && !/(^|\/)\.env(\.|$)/.test(src) });
  // Dependencies are copied, not linked, as the bench does: the unprivileged user may not be able to walk into the
  // runner's home folder, and a link it can't follow would fail every test for a reason that isn't the worker's.
  for (const nm of ['node_modules', 'commons/node_modules']) { const s = path.join(root, nm); if (fs.existsSync(s)) { try { fs.cpSync(s, path.join(W, nm), { recursive: true, verbatimSymlinks: true }); } catch { /* tests in the copy may not run; the bench still decides */ } } }
  try { fs.rmSync(path.join(W, 'CLAUDE.md'), { force: true }); } catch { /* not there */ } // the stale bridge brief would mislead the worker
  spawnSync('chmod', ['-R', 'a+rwX', W]);
  return W;
}

/** Files the worker changed or created, split by the card's boundary. Compares the copy with the real tree. */
export function collectChanges(root, W, allowed, forbidden = []) {
  const kept = [], dropped = [];
  // Forbidden wins over allowed, with the same folder rule the loop's write guard uses (Ash and Boardy, #534):
  // a card that allows a folder and forbids a file inside it must not get that file back.
  const isForbidden = (rel) => (forbidden || []).some((f) => rel === f || rel.startsWith(f.endsWith('/') ? f : f + '/'));
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP.has(e.name)) continue;
      const abs = path.join(dir, e.name); const rel = path.relative(W, abs).split(path.sep).join('/');
      // A link is never followed or copied. One the worker made is named, so the log shows it.
      if (e.isSymbolicLink()) { let was = false; try { was = fs.lstatSync(path.join(root, rel)).isSymbolicLink(); } catch { /* new */ } if (!was) dropped.push(`${rel} (a link, never copied)`); continue; }
      if (e.isDirectory()) { walk(abs); continue; }
      if (!e.isFile() || rel === 'opencode.json' || rel === 'AGENTS.md') continue;
      const orig = path.join(root, rel);
      let same = false; try { same = fs.existsSync(orig) && fs.statSync(orig).size === fs.statSync(abs).size && fs.readFileSync(orig).equals(fs.readFileSync(abs)); } catch { /* treat as changed */ }
      if (same) continue;
      (inAllowed(rel, allowed) && !isForbidden(rel) ? kept : dropped).push(rel);
    }
  };
  walk(W);
  return { kept: kept.sort(), dropped: dropped.sort() };
}

/** Cost, tokens and the last words from OpenCode's --format json stream. Tolerant: unknown lines are skipped. */
export function readEvents(ndjson) {
  let cost = 0, sawCost = false, tokens = 0, text = '', steps = 0, error = '';
  for (const line of String(ndjson || '').split('\n')) {
    if (!line.trim().startsWith('{')) continue;
    let e; try { e = JSON.parse(line); } catch { continue; }
    const p = e.part || e.properties?.part || {};
    if (typeof p.cost === 'number') { cost += p.cost; sawCost = true; steps++; }
    const t = p.tokens; if (t && typeof t === 'object') tokens += typeof t.total === 'number' ? t.total : (t.input || 0) + (t.output || 0) + (t.reasoning || 0) + (t.cache?.read || 0) + (t.cache?.write || 0);
    if (p.type === 'text' && typeof p.text === 'string' && p.text.trim()) text = p.text;
    if (e.type === 'error' || e.error) error = JSON.stringify(e.error || e).slice(0, 400);
  }
  return { cost_usd: sawCost ? Math.round(cost * 10000) / 10000 : null, tokens, text: text.slice(0, 1200), steps, error };
}

/**
 * How the worker is kept away from the runner's files: 'sudo' (become user nobody), 'nobody' (already that user), or
 * 'none'. 'none' is a refusal, not a fallback (Boardy's hold on #534): a scrubbed environment does not hide the
 * checkout's .env from a shell running as the runner's own user, so without the separate user the worker does not run.
 */
export function isolation() {
  let nobody = null; try { const l = fs.readFileSync('/etc/passwd', 'utf8').split('\n').find((x) => x.startsWith('nobody:')); if (l) nobody = Number(l.split(':')[2]); } catch { /* no passwd */ }
  if (nobody === null || !process.getuid) return 'none';
  if (process.getuid() === nobody) return 'nobody';
  return spawnSync('sudo', ['-n', '-u', 'nobody', 'true']).status === 0 ? 'sudo' : 'none';
}

/**
 * Run OpenCode on the card. Returns { ok, kept, dropped, cost_usd, tokens, text, error, timedOut }.
 * Files inside the card's boundary are already copied into the real tree when this returns.
 */
export function runOpencode({ root, item, agent, log = () => {}, bin = process.env.OPENCODE_BIN || 'opencode' }) {
  const mode = isolation();
  if (mode === 'none') {
    const why = 'no separate unprivileged user on this machine (sudo -n -u nobody is not available), so the worker was not started';
    log({ event: 'opencode-refused', isolation: mode, why });
    return { ok: false, refused: true, why, kept: [], dropped: [], cost_usd: 0, tokens: 0, steps: 0, text: '', error: '', timedOut: false };
  }
  const W = makeWorkCopy(root);
  fs.writeFileSync(path.join(W, 'opencode.json'), JSON.stringify(opencodeConfig(agent), null, 2));
  let agentsDoc = ''; try { agentsDoc = fs.readFileSync(path.join(root, 'docs', 'crew', 'AGENTS.md'), 'utf8'); } catch { /* none */ }
  const prompt = buildPrompt(item, agentsDoc);
  fs.writeFileSync(path.join(W, 'AGENTS.md'), `# This copy is a work area for one task\n\nChange only: ${(item.allowed_files || []).join(', ')}\n`);
  spawnSync('chmod', ['-R', 'a+rwX', W]);
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-home-')); spawnSync('chmod', ['-R', 'a+rwX', home]);
  // Only the model key crosses into the worker's environment.
  const keyEnv = agent.provider === 'anthropic' ? { ANTHROPIC_API_KEY: process.env.LLM_API_KEY || process.env.ANTHROPIC_API_KEY || '' } : { OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY || '' };
  const env = { PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin', HOME: home, XDG_CONFIG_HOME: path.join(home, '.config'), XDG_DATA_HOME: path.join(home, '.local/share'), XDG_CACHE_HOME: path.join(home, '.cache'), LANG: 'C.UTF-8', CI: '1', OPENCODE_DISABLE_AUTOUPDATE: '1', ...keyEnv };
  const minutes = MINUTES_BY_SIZE[item.size] || 10;
  const ocArgs = ['run', '--auto', '--format', 'json', '-m', opencodeModel(agent), '--dir', W, prompt];
  const [cmd, args] = mode === 'sudo'
    ? ['sudo', ['-n', '-u', 'nobody', 'env', '-i', ...Object.entries(env).map(([k, v]) => `${k}=${v}`), bin, ...ocArgs]]
    : [bin, ocArgs];
  log({ event: 'opencode-start', model: opencodeModel(agent), minutes, as: 'nobody', isolation: mode, version: OPENCODE_VERSION });
  const r = spawnSync(cmd, args, { cwd: W, env: mode === 'sudo' ? { PATH: env.PATH } : env, encoding: 'utf8', timeout: minutes * 60 * 1000, killSignal: 'SIGKILL', maxBuffer: 64 * 1024 * 1024 });
  const timedOut = r.error?.code === 'ETIMEDOUT' || r.signal === 'SIGKILL';
  const ev = readEvents(r.stdout);
  const { kept, dropped } = collectChanges(root, W, item.allowed_files || [], item.forbidden_files || []);
  for (const rel of kept) { const dst = path.join(root, rel); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(path.join(W, rel), dst); }
  const error = r.error && !timedOut ? String(r.error.message).slice(0, 300) : (r.status ? (ev.error || String(r.stderr || '').slice(-400)) : '');
  log({ event: 'opencode-end', exit: r.status, timed_out: timedOut, kept, dropped: dropped.slice(0, 20), cost_usd: ev.cost_usd, tokens: ev.tokens, said: ev.text.slice(0, 400), error: String(error).slice(0, 400) });
  try { fs.rmSync(W, { recursive: true, force: true }); fs.rmSync(home, { recursive: true, force: true }); } catch { /* the runner is thrown away anyway */ }
  return { ok: r.status === 0 && !timedOut, kept, dropped, ...ev, error, timedOut };
}
