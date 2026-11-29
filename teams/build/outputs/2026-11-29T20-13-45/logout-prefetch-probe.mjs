
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort } from './lib/port.mjs';
import * as auth from '../lib/auth.mjs';
import * as store from '../lib/store.mjs';
const D = fs.mkdtempSync(path.join(os.tmpdir(),'logout-probe-'));
store.init(D);
const m = store.addMember({ id:'h_logoutprobe', name:'Logout Probe', kind:'human' });
const cookie = auth.sessionCookie(m.id,false,m.sessionVersion||0);
const PORT = await freePort(); const B = `http://127.0.0.1:${PORT}`;
const srv = spawn(process.execPath,[path.join(import.meta.dirname,'..','server.mjs')],
  { env:{...process.env, ASHRAM_PORT:String(PORT), COMMONS_DATA:D}, stdio:'ignore' });
const H = { cookie };
try {
  for (let i=0;i<80;i++){ try{ if((await fetch(`${B}/skill.md`,{headers:H})).ok) break; }catch{} await new Promise(r=>setTimeout(r,250)); }
  const me0 = await fetch(`${B}/api/me`,{headers:H, redirect:'manual'}); 
  const html = await (await fetch(`${B}/social`,{headers:H, redirect:'manual'})).text();
  const hits = [...html.matchAll(/href="([^"]*logout[^"]*)"/g)].map(x=>x[1]);
  console.log('1. GET /api/me before  ->', me0.status, (await me0.json()).id ?? '-');
  console.log('2. GET /social         -> 200, logout hrefs in the HTML:', JSON.stringify(hits.slice(0,5)));
  // the exact request any prefetcher / preview bot makes: a plain GET, no body, no confirmation
  const out = await fetch(`${B}${hits[0]}`, { headers: H, redirect:'manual' });
  console.log(`3. GET ${hits[0]}          ->`, out.status, 'location=', out.headers.get('location'));
  const me1 = await fetch(`${B}/api/me`,{headers:H, redirect:'manual'});
  console.log('4. GET /api/me after   ->', me1.status);
  const page = await fetch(`${B}/wallet`,{headers:H, redirect:'manual'});
  console.log('5. GET /wallet after   ->', page.status, 'location=', page.headers.get('location'));
} finally { srv.kill(); fs.rmSync(D,{recursive:true,force:true}); }
