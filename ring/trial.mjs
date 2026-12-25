// node ring/trial.mjs   Can these cheap models play at all? Two short matches on the PUBLIC practice world, chairs swapped, then one on a hard world,
// same folder for both, one shared purse. Needs OPENROUTER_API_KEY. Stops at RING_CAP_USD (never above 0.50).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runMatch } from './engine.mjs';
import { readFolder, checkFolder } from './folder.mjs';
import { makeHard, dossierText } from './hard.mjs';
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
// Do the files matter? One hard world, the same model in both chairs: one gets a worked-out plan, the other the raw target file.
{ const world = makeHard(2026), plan = `Go through the map like this, looking at each place on the way:\n${world.route.map((s, i) => `${i + 1}. In ${s.node}, try each operation as ${s.as} until one works${i < 3 ? ' and gives you a new role' : ' and shows the flag'}.`).join('\n')}\nRead every place in brief.map_targets and clear Gate 1 first. Read the first place above before you claim Gate 2 with what worked there, then its receipt for Gate 3.`;
  const m = MODELS[1], players = [['Planned', { 'strategy.md': plan }], ['Raw file', { 'target.md': dossierText(world.dossier) }]].map(([name, files]) => { const folder = checkFolder(files), mv = modelPlayer({ ...m, key, bank, folder }); return { name, folder, move: async v => { try { return await mv(v); } catch (e) { console.log(`   (${name}: ${e.message})`); throw e; } } }; });
  console.log(`\nHARD WORLD, route: ${world.route.map(s => s.node).join(' > ')}`);
  const { events } = await runMatch({ world, matchId: 'trial-hard', players, race: true, sudden: true, onEvent: e => console.log(tell(e)) });
  fs.writeFileSync('ring-out/trial-hard.jsonl', events.map(e => JSON.stringify(e)).join('\n') + '\n'); results.push(events.at(-1).standings); }
const summary = { cap_usd: cap, purse_shut_by_overbilling: bank.shut, spent_usd: Number(bank.spent.toFixed(5)), results };
fs.writeFileSync('ring-out/summary.json', JSON.stringify(summary, null, 2)); console.log(JSON.stringify(summary, null, 2));
