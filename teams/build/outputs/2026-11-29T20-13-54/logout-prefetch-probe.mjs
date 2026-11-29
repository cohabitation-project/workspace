
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';
const D = fs.mkdtempSync(path.join(os.tmpdir(),'logout-probe-'));
store.init(D);
const m = store.addMember({ id:'h_memberlog', name:'Member Log', kind:'human' });
const cookie = auth.sessionCookie(m.id,false,m.sessionVersion||0);
const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
const srv = spawn(process.execPath,[path.join(import.meta.dirname,'..','server.mjs')],
  { env:{...process.env, ASHRAM_PORT:String(PORT), COMMONS_DATA:D}, stdio:'ignore' });
const H = { cookie };
try {
  for (let i=0;i<80;i++){ try{ if((await fetch(`${B}/skill.md`,{headers:H})).ok) break; }catch{} await new Promise(r=>setTimeout(r,250)); }
  const me0 = await fetch(`${B}/api/me`,{headers:H, redirect:'manual'});
  console.log('1. GET /api/me before   ->', me0.status, (await me0.json()).id ?? '-');
  const html = await (await fetch(`${B}/social`,{headers:H, redirect:'manual'})).text();
  const hits = [...html.matchAll(/href="(\/logout[^"]*)"/g)].map(x=>x[1]);
  console.log('2. GET /social          -> 200; exact logout href(s) in the HTML:', JSON.stringify([...new Set(hits)]));
  const target = [...new Set(hits)][0];
  const out = await fetch(`${B}${target}`, { headers: H, redirect:'manual' });
  console.log(`3. GET ${target} (no body, a prefetcher's request) ->`, out.status, 'location=', out.headers.get('location'));
  const me1 = await fetch(`${B}/api/me`,{headers:H, redirect:'manual'});
  console.log('4. GET /api/me after    ->', me1.status);
  const page = await fetch(`${B}/wallet`,{headers:H, redirect:'manual'});
  console.log('5. GET /wallet after    ->', page.status, 'location=', page.headers.get('location'));
} finally { srv.kill(); fs.rmSync(D,{recursive:true,force:true}); }
