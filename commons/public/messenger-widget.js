// Shared same-origin Messenger. Keep the existing participant API and link fallback.
const button=document.getElementById('messenger-launch');
const panel=document.getElementById('messenger-window');
if(button&&panel){
 const frame=document.getElementById('messenger-frame');
 const closeButton=document.getElementById('messenger-close');
 const head=panel.querySelector('header strong');
 const KEY='cx-msgr-open', SEEN='cx-msgr-seen';
 const remember=(value)=>{try{if(value)sessionStorage.setItem(KEY,value);else sessionStorage.removeItem(KEY);}catch{}};
 const close=()=>{panel.hidden=true;button.setAttribute('aria-expanded','false');remember(null);button.focus();};
 const open=({threadId,who,focus=false}={})=>{
  if(threadId)frame.src='/messenger?thread='+encodeURIComponent(threadId);
  else if(!frame.getAttribute('src'))frame.src=frame.dataset.src;
  panel.hidden=false;button.setAttribute('aria-expanded','true');remember(threadId||'open');
  if(head)head.textContent=who?'✉️ '+who+' reached out to you':'✉️ Messenger';
  if(focus)closeButton.focus();
 };
 button.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();if(panel.hidden)open({focus:true});else close();});
 closeButton.addEventListener('click',close);
 const escape=e=>{if(e.key==='Escape'&&!panel.hidden&&!e.defaultPrevented){e.preventDefault();close();}};
 document.addEventListener('keydown',escape);
 frame.addEventListener('load',()=>{try{frame.contentDocument.addEventListener('keydown',escape);}catch{}});
 const badgeCount=n=>{document.querySelectorAll('[data-inbox-bell]').forEach(link=>{link.setAttribute('aria-label','Messages: '+n+' unread');let badge=link.querySelector('.fx-n');if(n){if(!badge){badge=document.createElement('span');badge.className='fx-n';link.append(badge);}badge.textContent=String(n);}else badge?.remove();});};
 window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==frame.contentWindow)return;
  if(e.data?.type==='cohabitation-close-messenger'){close();return;}
  if(e.data?.type==='cohabitation-inbox-count'&&Number.isSafeInteger(e.data.count)&&e.data.count>=0)badgeCount(e.data.count);
 });
 try{const was=sessionStorage.getItem(KEY);if(was)open({threadId:was==='open'?null:was});}catch{}
 let seen={};try{seen=JSON.parse(sessionStorage.getItem(SEEN)||'{}')||{};}catch{}
 const check=async()=>{
  if(document.hidden)return;
  try{
   const r=await fetch('/api/messages',{credentials:'same-origin',headers:{'X-Commons':'1'}});if(!r.ok)return;
   const {threads=[]}=await r.json();
   const fresh=threads.find(t=>t.unread>0&&t.last?.ts&&seen[t.id]!==t.last.ts&&!t.blockedByMe);
   for(const t of threads)if(t.last?.ts)seen[t.id]=t.last.ts;
   try{sessionStorage.setItem(SEEN,JSON.stringify(seen));}catch{}
   // Never replace an open conversation (or its unsent draft) for an incoming message.
   if(fresh&&panel.hidden)open({threadId:fresh.id,who:fresh.peer?.name||'Someone'});
  }catch{/* offline: try again next time */}
 };
 check();setInterval(check,20000);
}
