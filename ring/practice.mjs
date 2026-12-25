// node ring/practice.mjs [out.jsonl]   Two scripted fighters, public world. No model calls, no network, no cost.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runMatch, verifyLog } from './engine.mjs';
import { sealWorld, openSeal } from './referee.mjs';
import { readFolder } from './folder.mjs';
import { explorer } from './scripted.mjs';
import { tell } from './replay.mjs';
const at = p => fileURLToPath(new URL(p, import.meta.url));
const { sealed, commitment } = await sealWorld(JSON.parse(fs.readFileSync(at('./practice/world.json'), 'utf8')));
const { events } = await runMatch({ world: openSeal(sealed, commitment), commitment, matchId: 'practice-001', onEvent: e => console.log(tell(e)), players: [
  { name: 'Lantern', folder: readFolder(at('./practice/folders/example-a')), move: explorer() },
  { name: 'Latch', folder: readFolder(at('./practice/folders/example-b')), move: explorer({ sabotage: true }) }] });
if (process.argv[2]) fs.writeFileSync(process.argv[2], events.map(e => JSON.stringify(e)).join('\n') + '\n');
console.log('log intact:', verifyLog(events));
