// node ring/trial.mjs   Can these cheap models play at all? Two short matches on the PUBLIC practice world, chairs swapped,
// same folder for both, one shared purse. Needs OPENROUTER_API_KEY. Stops at RING_CAP_USD (never above 0.50).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runMatch } from './engine.mjs';
import { readFolder } from './folder.mjs';
import { modelPlayer, purse } from './model-player.mjs';
import { tell } from './replay.mjs';
const at = p => fileURLToPath(new URL(p, import.meta.url));
const key = process.env.OPENROUTER_API_KEY; if (!key) throw new Error('OPENROUTER_API_KEY is not set');
const asked = Number(process.env.RING_CAP_USD ?? 0.5), cap = Number.isFinite(asked) && asked >= 0 ? Math.min(asked, 0.5) : 0.5, bank = purse(cap);
// Ceilings per million tokens, sent to OpenRouter too: a dearer provider is refused, not used.
const MODELS = [{ model: 'deepseek/deepseek-v4.1-flash-1214', price: { in: 0.05, out: 0.3 } }, { model: 'qwen/qwen4-35b-a3b', price: { in: 0.05, out: 0.3 } }];
const world = JSON.parse(fs.readFileSync(at('./practice/world.json'), 'utf8')), folder = readFolder(at('./practice/folders/example-a'));
fs.mkdirSync('ring-out', { recursive: true });
const results = [];
for (const [i, order] of [MODELS, [...MODELS].reverse()].entries()) {
  const players = order.map(m => { const mv = modelPlayer({ ...m, key, bank, folder }); return { name: m.model, folder, move: async v => { try { return await mv(v); } catch (e) { console.log(`   (${m.model}: ${e.message})`); throw e; } } }; });
  const { events } = await runMatch({ world, matchId: `trial-${i + 1}`, players, onEvent: e => console.log(tell(e)) });
  fs.writeFileSync(`ring-out/trial-${i + 1}.jsonl`, events.map(e => JSON.stringify(e)).join('\n') + '\n');
  results.push(events.at(-1).standings);
}
const summary = { cap_usd: cap, purse_shut_by_overbilling: bank.shut, spent_usd: Number(bank.spent.toFixed(5)), results };
fs.writeFileSync('ring-out/summary.json', JSON.stringify(summary, null, 2)); console.log(JSON.stringify(summary, null, 2));
