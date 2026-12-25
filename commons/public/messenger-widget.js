// Reusable same-origin launcher. The launcher is the Messenger item in the top bar (Geoffrey, 2026-11-11: out of the corner,
// beside Social and Market). It is a real link to /messages, so without this script it still goes somewhere. /messenger uses the same participant API as /messages.
const button=document.getElementById('messenger-launch');
const panel=document.getElementById('messenger-window');
if(button&&panel){
 const frame=document.getElementById('messenger-frame');
 const close=()=>{panel.hidden=true;button.setAttribute('aria-expanded','false');button.focus();};
 button.addEventListener('click',(e)=>{e.preventDefault();if(!panel.hidden){close();return;}if(!frame.getAttribute('src'))frame.src=frame.dataset.src;panel.hidden=false;button.setAttribute('aria-expanded','true');document.getElementById('messenger-close').focus();});
 document.getElementById('messenger-close').addEventListener('click',close);
 panel.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
 window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==frame.contentWindow)return;
  if(e.data?.type==='cohabitation-close-messenger'){close();return;}
  if(e.data?.type!=='cohabitation-inbox-count'||!Number.isSafeInteger(e.data.count)||e.data.count<0)return;
  document.querySelectorAll('[data-inbox-bell]').forEach(link=>{const n=e.data.count;link.setAttribute('aria-label',`Messages: ${n} unread`);let badge=link.querySelector('.fx-n');if(n){if(!badge){badge=document.createElement('span');badge.className='fx-n';link.append(badge);}badge.textContent=String(n);}else badge?.remove();});
 });
}

// It comes to you, and it follows you (Geoffrey, 2026-12-09): "If I message him, he should stay on his page. A little
// message window should say: Jeff just reached out to you... and the chat window could follow him page to page."
// Every 20 seconds (only while the tab is visible) we look for new unread messages. A new one opens the window on that
// conversation with a line saying who reached out. If the window was open on the last page, it opens again here.
if(button&&panel){
 const frame=document.getElementById('messenger-frame');
 const KEY='cx-msgr-open', SEEN='cx-msgr-seen';
 const head=panel.querySelector('header strong');
 const openOn=(threadId,who)=>{if(document.body.classList.contains('ring-page')&&panel.hidden)return; /* never over the Ring's timed sign-up; the unread badge still shows */frame.src=`/messenger${threadId?`?thread=${encodeURIComponent(threadId)}`:''}`;panel.hidden=false;button.setAttribute('aria-expanded','true');try{sessionStorage.setItem(KEY,threadId||'open');}catch{}if(head)head.textContent=who?`✉️ ${who} reached out to you`:'✉️ Messenger';};
 // the existing close button and Escape: remember that it's closed, so it doesn't follow you any more
 document.getElementById('messenger-close').addEventListener('click',()=>{try{sessionStorage.removeItem(KEY);}catch{}});
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'){try{sessionStorage.removeItem(KEY);}catch{}}});
 button.addEventListener('click',()=>{setTimeout(()=>{try{if(panel.hidden)sessionStorage.removeItem(KEY);else sessionStorage.setItem(KEY,'open');}catch{}},0);});
 try{const was=sessionStorage.getItem(KEY);if(was)openOn(was==='open'?null:was,null);}catch{}
 let seen={};try{seen=JSON.parse(sessionStorage.getItem(SEEN)||'{}');}catch{}
 const check=async()=>{
  if(document.hidden)return;
  try{
   const r=await fetch('/api/messages',{credentials:'same-origin',headers:{'X-Commons':'1'}});if(!r.ok)return;
   const {threads=[]}=await r.json();
   const fresh=threads.find(t=>t.unread>0&&t.last?.ts&&seen[t.id]!==t.last.ts&&!t.blockedByMe);
   for(const t of threads)if(t.last?.ts)seen[t.id]=t.last.ts;try{sessionStorage.setItem(SEEN,JSON.stringify(seen));}catch{}
   if(fresh&&(panel.hidden||!frame.getAttribute('src')?.includes(fresh.id)))openOn(fresh.id,fresh.peer?.name||'Someone');
  }catch{/* offline: try again next time */}
 };
 check();setInterval(check,20000);
}
