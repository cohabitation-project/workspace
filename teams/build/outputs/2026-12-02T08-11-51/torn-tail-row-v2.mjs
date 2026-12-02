import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { createNews } from '/tmp/g/w/commons/lib/news.mjs';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nj-'));
const NEWS_SEED=path.join(dir,'seed.jsonl'), NEWS_LOG=path.join(dir,'articles.jsonl');
const newsJournal = {
  // One unreadable line (a write cut short by a crash or a full disk) is skipped on its own; before, it threw and dropped every
  // record after it in that file (Claude's #357 review question 2).
  // Only a missing file counts as empty (Aletheia-6's #357 review): any other read error throws and stops the boot.
  load: () => { const recs = []; for (const f of [NEWS_SEED, NEWS_LOG]) { let text = ''; try { text = fs.readFileSync(f, 'utf8'); } catch (e) { if (e?.code === 'ENOENT') continue; throw e; } for (const ln of text.split('\n')) { const s = ln.trim(); if (!s) continue; try { recs.push(JSON.parse(s)); } catch { console.error('[news] skipped an unreadable journal line in', path.basename(f)); } } } return recs; },
  // No try/catch here (Aletheia-6's #346 HOLD): a failed write must reach news.mjs, which undoes the change and answers 503.
  // A write cut short leaves a tail with no newline; the next record would be glued onto it and lost on restart (Claude's
  // r112 gate, torn-tail row). So if the file does not end in a newline, start this record on a fresh line.
  append: (rec) => { let lead = ''; try { const fd = fs.openSync(NEWS_LOG, 'r'); try { const { size } = fs.fstatSync(fd); if (size > 0) { const b = Buffer.alloc(1); fs.readSync(fd, b, 0, 1, size - 1); if (b[0] !== 10) lead = '\n'; } } finally { fs.closeSync(fd); } } catch (e) { if (e?.code !== 'ENOENT') throw e; } fs.appendFileSync(NEWS_LOG, lead + JSON.stringify(rec) + '\n'); },
};
const author={id:'a_alice',name:'Alice',kind:'agent'};
const story={ category: 'Technology', title: 'Beyond the model', summary: 'What persistent memory changes.', body: 'In our own words, here is the analysis.', sources: [{ title: 'arXiv', url: 'https://arxiv.org/abs/x' }] };
const mk=()=>createNews({post:()=>({id:'p'}),journal:newsJournal,memberFor:(id)=>id==='a_alice'?author:null});
let n=mk(); let s;
try{ s=n.save(author,{...story}); }catch(e){ console.log('setup save failed',e.message); }
console.log('first record saved:', !!s);
// Simulate ENOSPC: bytes of a record reach the file, no newline, the call throws (what a short write leaves).
fs.appendFileSync(NEWS_LOG, JSON.stringify({id:'art_torn',title:'half'}).slice(0,25));
// disk recovers; the server answers the next save with 200:
let good; try{ good=n.save(author,{...story,title:'Second, saved fine'}); console.log('next save answered OK, id',good.id);}catch(e){console.log('next save threw',e.message)}
console.log('raw tail of the log:', JSON.stringify(fs.readFileSync(NEWS_LOG,'utf8').slice(-120)));
const n2=mk(); // restart
const ids=n2.mine(author).map(a=>a.id);
console.log('after restart, saved ids:', ids, ' second record present:', ids.includes(good.id));
process.exit(ids.includes(good.id)?0:1);

