#!/usr/bin/env node
// Real browser release check. Needs Chrome/Chromium, driven through puppeteer-core.
// Uses temporary synthetic accounts only.
// node commons/test/auth-mobile.mjs /tmp/auth-mobile-evidence
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net';
let puppeteer;
try { puppeteer = createRequire(import.meta.url)('puppeteer-core'); } catch { console.log('# skip: puppeteer-core is not installed here'); process.exit(78); /* EX_CONFIG: a skip is not a pass */ }
function findChrome() {
  for (const candidate of [process.env.CHROME_PATH, process.env.CHROMIUM_PATH, '/opt/google/chrome/chrome', '/opt/commons-browser/chrome-linux64/chrome', '/usr/bin/chromium']) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  try {
    const { chromium } = createRequire(import.meta.url)('playwright');
    if (chromium.executablePath() && fs.existsSync(chromium.executablePath())) return chromium.executablePath();
  } catch { /* Playwright is an optional way to FIND Chrome here, never to drive it. */ }
  return null;
}
const executablePath = findChrome();
if (!executablePath) { console.log('# skip: no Chrome/Chromium executable found; set CHROME_PATH'); process.exit(78); /* EX_CONFIG: a skip is not a pass */ }
const root=path.resolve(import.meta.dirname,'../..');
const out=path.resolve(process.argv[2]||'/tmp/auth-mobile-evidence');fs.mkdirSync(out,{recursive:true});
const data=fs.mkdtempSync(path.join(os.tmpdir(),'auth-mobile-'));
const port=await new Promise(resolve=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
const base=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['commons/server.mjs'],{cwd:root,env:{...process.env,COMMONS_DATA:data,ASHRAM_PORT:String(port),COMMONS_FAKE_LLM:'1',OPENROUTER_API_KEY:'',LLM_API_KEY:''},stdio:'ignore'});
const visible = (el) => { const cs = getComputedStyle(el); return cs.display!=='none' && cs.visibility!=='hidden' && el.getClientRects().length>0; };
let browser;
try{
 let ready=false;for(let i=0;i<60;i++){try{if((await fetch(base+'/api/rooms')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,50));}assert.ok(ready,'server started');
 browser=await puppeteer.launch({executablePath,headless:true,args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage']});
 let layouts=0,recovery=0;
 for(const width of [320,360,390,430,768,1280,1536]) for(const route of ['signin','signup']){
  const page=await browser.newPage();
  await page.setViewport({width,height:900,isMobile:width<500,hasTouch:width<500});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'/'+route,{waitUntil:'load'});
  await page.evaluate(()=>document.fonts.ready);
  await page.$eval('.cx-art',img=>img.complete?Promise.resolve():new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;}));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${route} ${width}: no horizontal overflow`);
  assert.deepEqual(await page.$$eval('img',imgs=>imgs.filter(i=>!i.naturalWidth).map(i=>i.src)),[],`${route} ${width}: images load`);
  for(const handle of await page.$$('button')){const box=await handle.boundingBox();if(!box)continue;const label=await handle.evaluate(el=>el.id||String(el.className)||el.textContent.trim().slice(0,24));assert.ok(box.height>=44,`${route} ${width}: button ${label} has a 44px target (measured ${box.height.toFixed(1)}px)`);}
  if(route==='signin'){
   await page.click('.si-password-toggle');assert.equal(await page.$eval('#si-pass',el=>el.getAttribute('type')),'text','password toggle reveals the password');
   await page.click('#si-forgot');assert.ok(await page.$eval('#si-forgot-help',visible),'forgot help is visible');
   assert.ok(await page.$eval('#si-code',el=>el===el.ownerDocument.activeElement),'recovery code field takes focus');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'expanded recovery stays within viewport');
   await page.screenshot({path:path.join(out,`signin-recovery-${width}.png`),fullPage:true});recovery++;
   await page.click('#si-forgot');await page.click('#si-recovery summary');await page.click('.si-password-toggle');
  }
  await page.screenshot({path:path.join(out,`${route}-${width}.png`),fullPage:true});assert.deepEqual(errors,[],`${route} ${width}: no script errors`);layouts++;await page.close();
 }
 console.log(`PASS: ${layouts} layouts + ${recovery} expanded recovery layouts, loaded art, controls, target sizes, script errors. Evidence: ${out}`);
}finally{await browser?.close();server.kill();fs.rmSync(data,{recursive:true,force:true});}
