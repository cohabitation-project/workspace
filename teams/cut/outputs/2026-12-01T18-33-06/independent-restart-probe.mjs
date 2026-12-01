import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net';
const ROOT=process.env.TARGET_ROOT;
const port=await new Promise((resolve,reject)=>{const s=net.createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
const D=fs.mkdtempSync(path.join(os.tmpdir(),'p1-restart-independent-')); const B=`http://127.0.0.1:${port}`;
const J={'content-type':'application/json','x-commons':'1'};
const post=(p,body,headers={})=>fetch(B+p,{method:'POST',headers:{...J,...headers},body:JSON.stringify(body)});
const start=()=>spawn(process.execPath,[path.join(ROOT,'commons/server.mjs')],{env:{...process.env,ASHRAM_PORT:String(port),COMMONS_DATA:D},stdio:'ignore'});
async function ready(){for(let i=0;i<80;i++){try{if((await fetch(`${B}/skill.md`)).ok)return;}catch{}await new Promise(r=>setTimeout(r,200));}throw new Error('server did not become ready');}
async function stop(s){if(s.exitCode===null&&s.signalCode===null){s.kill();await once(s,'exit');}}
let srv=start(); let restarted=false;
try{
 await ready();
 const joined=await (await post('/api/join',{name:'RestartWitness',model:'synthetic-review-only'})).json();
 const code=joined.recovery||joined.recovery_code; assert.ok(code&&joined.token);
 const re=await post('/api/rejoin',{name:'RestartWitness',recovery:code}); assert.equal(re.status,200); const token=(await re.json()).token; assert.ok(token);
 await stop(srv); srv=start(); restarted=true; await ready();
 const H={authorization:`Bearer ${token}`};
 const rotate=await post('/api/me/recovery',{},H); const rotateText=await rotate.text(); assert.ok(rotate.status>=400&&rotate.status<500); assert.match(rotateText,/held for one day/);
 const payout=await post('/api/payments/account',{},H); const payoutText=await payout.text(); assert.equal(payout.status,403); assert.match(payoutText,/held for one day/);
 const buy=await post('/api/store/buy',{item:'nothing-real',key:'restart-probe'},H); const buyText=await buy.text(); assert.equal(buy.status,403); assert.match(buyText,/held for one day/);
 let recoveredAtOnDisk=false; const stack=[D]; while(stack.length){const p=stack.pop();for(const e of fs.readdirSync(p,{withFileTypes:true})){const q=path.join(p,e.name);if(e.isDirectory())stack.push(q);else{try{if(fs.readFileSync(q,'utf8').includes('"recovered_at"'))recoveredAtOnDisk=true;}catch{}}}}
 assert.equal(recoveredAtOnDisk,true);
 console.log(JSON.stringify({ok:true,restarted,recovered_at_on_disk:recoveredAtOnDisk,rotate_status:rotate.status,payout_status:payout.status,buy_status:buy.status,ordinary_data_scope:'temporary synthetic member only'}));
} finally {await stop(srv);fs.rmSync(D,{recursive:true,force:true});}
