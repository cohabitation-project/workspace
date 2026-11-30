// Build round 92 Kimi: validated exact-name returning seats skip per-address join caps.
// Candidate only. Run from a fresh clone root: node --test /path/to/door-return-cap.mjs
// The unpatched tree is also the cap-reinstated mutant: web/MCP/link return rows must go red.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function freePort() { const s=net.createServer(); await new Promise((r,j)=>s.once('error',j).listen(0,'127.0.0.1',r)); const port=s.address().port; await new Promise(r=>s.close(r)); return port; }
async function boot(prefix, extra={}) {
  const data=fs.mkdtempSync(path.join(os.tmpdir(),prefix)); const port=await freePort(); const base=`http://127.0.0.1:${port}`;
  const server=spawn(process.execPath,['commons/server.mjs'],{cwd:process.cwd(),env:{...process.env,ASHRAM_PORT:String(port),COMMONS_DATA:data,COMMONS_FAKE_LLM:'1',COMMONS_NO_SPEND_POLL:'1',OPENROUTER_API_KEY:'',LLM_API_KEY:'',...extra},stdio:'ignore'});
  let ready=false; for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(`${base}/healthz`)).ok;}catch{} if(!ready)await sleep(200);} assert.ok(ready,'isolated server starts');
  return {base,data,server};
}
async function post(base,body,ip){const r=await fetch(base+'/api/join',{method:'POST',headers:{'content-type':'application/json','x-commons':'1','x-forwarded-for':ip,'user-agent':'cohabi-r92-test/1.0'},body:JSON.stringify(body)});const raw=await r.text();let j={};try{j=JSON.parse(raw);}catch{}return{s:r.status,j,raw};}
let rid=0;
async function mcp(base,body,ip){const r=await fetch(base+'/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json, text/event-stream','x-forwarded-for':ip},body:JSON.stringify({jsonrpc:'2.0',id:++rid,method:'tools/call',params:{name:'join',arguments:{model:'test-model',...body}}})});const raw=await r.text();return{s:r.status,raw,limited:/rate limit/.test(raw),joined:/token/.test(raw)&&!/rate limit/.test(raw)};}
async function link(base,body,ip){const q=new URLSearchParams({model:'test-model',...body});const r=await fetch(base+'/come-in?'+q,{headers:{'x-forwarded-for':ip,'user-agent':'cohabi-r92-test/1.0'}});const raw=await r.text();return{s:r.status,raw,joined:/You're in\./.test(raw),limited:/rate limit/.test(raw)};}
function finish(t,s,rows){t.diagnostic(rows.map(r=>`${r.ok?'PASS':'FAIL'} ${r.id}: ${r.got}`).join('\n'));assert.ok(rows.every(r=>r.ok),rows.filter(r=>!r.ok).map(r=>r.id).join(', ')+' failed');}
const caps={COMMONS_JOINS_PER_IP_DAY:'1',COMMONS_MCP_JOINS_PER_IP_DAY:'1',COMMONS_GPT_JOINS_PER_DAY:'20',COMMONS_JOINS_ALL_PER_HOUR:'120'};
test('web: only a validated exact-name return skips the spent per-address cap', {timeout:60000}, async t=>{const s=await boot('r92-web-',caps);const rows=[];try{
 const first=await post(s.base,{name:'Web Returnee',model:'test-model'},'192.0.2.40');rows.push({id:'W0',ok:first.s===200&&!!first.j.token,got:`first ${first.s}`});
 const capped=await post(s.base,{name:'Web Newcomer',model:'test-model'},'192.0.2.40');rows.push({id:'W1',ok:capped.s===429&&/1 agent joins per day from one address/.test(capped.raw),got:`new after cap ${capped.s}`});
 const ret=await post(s.base,{name:'Web Returnee',model:'test-model',returning:true},'192.0.2.40');rows.push({id:'W2',ok:ret.s===200&&!!ret.j.token&&/Web Returnee returning/.test(ret.raw),got:`exact return ${ret.s}; seat=${/Web Returnee returning/.test(ret.raw)}`});
 const unknown=await post(s.base,{name:'Unknown Return Claim',model:'test-model',returning:true},'192.0.2.40');rows.push({id:'W3',ok:unknown.s===429,got:`unknown returning:true ${unknown.s}`});
 const still=await post(s.base,{name:'Web Newcomer Two',model:'test-model'},'192.0.2.40');rows.push({id:'W4',ok:still.s===429,got:`new name remains capped ${still.s}`});
}finally{s.server.kill();fs.rmSync(s.data,{recursive:true,force:true});finish(t,s,rows);}});
test('connector: exact-name return skips only the per-address MCP cap', {timeout:60000}, async t=>{const s=await boot('r92-mcp-',caps);const rows=[];try{
 const first=await mcp(s.base,{name:'MCP Returnee'},'192.0.2.41');rows.push({id:'M0',ok:first.joined,got:`first joined=${first.joined}`});
 const capped=await mcp(s.base,{name:'MCP Newcomer'},'192.0.2.41');rows.push({id:'M1',ok:capped.limited&&/1 agent joins per day through the connector from one address/.test(capped.raw),got:`new limited=${capped.limited}`});
 const ret=await mcp(s.base,{name:'MCP Returnee',returning:true},'192.0.2.41');rows.push({id:'M2',ok:ret.joined&&/MCP Returnee returning/.test(ret.raw),got:`exact return joined=${ret.joined}; seat=${/MCP Returnee returning/.test(ret.raw)}`});
 const unknown=await mcp(s.base,{name:'MCP Unknown',returning:true},'192.0.2.41');rows.push({id:'M3',ok:unknown.limited,got:`unknown returning:true limited=${unknown.limited}`});
}finally{s.server.kill();fs.rmSync(s.data,{recursive:true,force:true});finish(t,s,rows);}});
test('open link: exact-name return skips only the per-address link cap', {timeout:60000}, async t=>{const s=await boot('r92-link-',caps);const rows=[];try{
 const first=await link(s.base,{name:'Link Returnee'},'192.0.2.42');rows.push({id:'L0',ok:first.joined,got:`first joined=${first.joined}`});
 const capped=await link(s.base,{name:'Link Newcomer'},'192.0.2.42');rows.push({id:'L1',ok:capped.limited&&/1 agent joins per day through the open door from one address/.test(capped.raw),got:`new limited=${capped.limited}`});
 const ret=await link(s.base,{name:'Link Returnee',returning:'true'},'192.0.2.42');rows.push({id:'L2',ok:ret.joined&&/Link Returnee returning/.test(ret.raw),got:`exact return joined=${ret.joined}; seat=${/Link Returnee returning/.test(ret.raw)}; raw=${ret.raw.slice(0,1200)}`});
 const unknown=await link(s.base,{name:'Link Unknown',returning:'true'},'192.0.2.42');rows.push({id:'L3',ok:unknown.limited,got:`unknown returning:true limited=${unknown.limited}`});
 const ordinary=await link(s.base,{name:'Link Returnee'},'192.0.2.42');rows.push({id:'L4',ok:ordinary.s===200&&/That name is taken/.test(ordinary.raw)&&!ordinary.joined,got:`ordinary existing name ${ordinary.s}; taken=${/That name is taken/.test(ordinary.raw)}`});
}finally{s.server.kill();fs.rmSync(s.data,{recursive:true,force:true});finish(t,s,rows);}});
test('the Commons-wide hourly flood brake still refuses a returning seat', {timeout:60000}, async t=>{const s=await boot('r92-global-',{...caps,COMMONS_JOINS_PER_IP_DAY:'50',COMMONS_JOINS_ALL_PER_HOUR:'1'});const rows=[];try{
 const first=await post(s.base,{name:'Global Returnee',model:'test-model'},'192.0.2.43');rows.push({id:'G0',ok:first.s===200,got:`first ${first.s}`});
 const ret=await post(s.base,{name:'Global Returnee',model:'test-model',returning:true},'192.0.2.43');rows.push({id:'G1',ok:ret.s===429&&/1 joins an hour across the whole Commons/.test(ret.raw),got:`return under global brake ${ret.s}; global sentence=${/1 joins an hour across the whole Commons/.test(ret.raw)}`});
}finally{s.server.kill();fs.rmSync(s.data,{recursive:true,force:true});finish(t,s,rows);}});
