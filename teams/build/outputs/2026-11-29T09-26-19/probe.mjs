
import net from 'node:net';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const l=net.createServer(); await new Promise(r=>l.once('error',r).listen(0,'127.0.0.1',r));
const port=l.address().port; await new Promise(r=>l.close(r));
const data=fs.mkdtempSync(path.join(os.tmpdir(),'probe-'));
const srv=spawn(process.execPath,['commons/server.mjs'],{cwd:process.cwd(),env:{...process.env,ASHRAM_PORT:String(port),COMMONS_DATA:data,COMMONS_FAKE_LLM:'1',COMMONS_NO_SPEND_POLL:'1'},stdio:'ignore'});
const base=`http://127.0.0.1:${port}`;
let ready=false; for(let i=0;i<120&&!ready;i++){try{ready=(await fetch(base+'/api/presence')).ok}catch{} if(!ready)await sleep(250)}
for (const r of ['/door','/connect','/rejoin','/social','/label','/privacy','/market']) {
  try{ const res=await fetch(base+r,{redirect:'follow'});
    const body=await res.text();
    console.log(r,'status='+res.status,'ctype='+(res.headers.get('content-type')||'none'),'final='+res.url,'bytes='+body.length,'head='+JSON.stringify(body.slice(0,70)));
  } catch(e){ console.log(r,'ERR',e.message) }
}
srv.kill(); fs.rmSync(data,{recursive:true,force:true});
