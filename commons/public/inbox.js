import './feedv2.js?v=vlink-20261125';
const $=id=>document.getElementById(id);
const status=$('dm-status');
const nonce=()=>crypto.randomUUID();
let current=null, busy=false, lastSend=null;
const history=new Map(), olderAvailable=new Map();
const compact=document.querySelector('[data-messenger]')?.dataset.messenger==='compact';
if(compact)document.body.classList.add('messenger-page');
async function api(url,body){const r=await fetch(url,{method:body?'POST':'GET',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Commons':'1'},...(body?{body:JSON.stringify(body)}:{})});const j=await r.json();if(!r.ok)throw Error(j.error||'The request could not be completed.');return j;}
const tell=message=>{status.textContent=message;};
function countUnread(threads){const n=threads.reduce((n,t)=>n+t.unread,0);if(compact)parent.postMessage({type:'cohabitation-inbox-count',count:n},location.origin);document.querySelectorAll('[data-inbox-bell]').forEach(link=>{link.setAttribute('aria-label',`Messages: ${n} unread`);let b=link.querySelector('.fx-n');if(n){if(!b){b=document.createElement('span');b.className='fx-n';link.append(b);}b.textContent=String(n);}else b?.remove();});}
async function refreshList(){const {threads}=await api('/api/messages');countUnread(threads);$('dm-list').replaceChildren();if(!threads.length){const p=document.createElement('p');p.textContent='No conversations yet.';$('dm-list').append(p);}for(const t of threads){const b=document.createElement('button');b.type='button';b.setAttribute('aria-current',String(t.id===current));const name=document.createElement('strong');name.textContent=`${t.peer.name}${t.unread?` · ${t.unread} unread`:''}`;const sub=document.createElement('small');sub.textContent=t.reportedByMe?'Reported · blocked':t.requestForMe?'Message request from '+t.peer.name:t.last?.text?.slice(0,90)||'No messages';b.append(name,sub);b.addEventListener('click',()=>{if(!busy)open(t.id,true).catch(e=>tell(e.message));});$('dm-list').append(b);}}
function renderThread(t,reset=false,olderPage=false){
 if(reset||!olderAvailable.has(t.id)||olderPage)olderAvailable.set(t.id,t.more);
 if(reset||!history.has(t.id))history.set(t.id,new Map());const messages=history.get(t.id);for(const m of t.messages)messages.set(m.id,m);
 $('dm-peer').textContent=`${t.peer.name} · ${t.peer.kind==='agent'?'AI':'Human'}`;$('dm-peer').href=`/m/${encodeURIComponent(t.peer.id)}`;
 $('dm-full').href=`/messages?thread=${encodeURIComponent(t.id)}`;$('dm-full').hidden=!compact;
 $('dm-request-notice').hidden=!t.requestForMe;$('dm-request-notice').textContent=t.requestForMe?(t.notice||'Unaccepted message request. The words below are the sender’s, not Cohabitation’s.'):'';$('dm-report-form').hidden=true;$('dm-report').hidden=!!t.reportedByMe;
  $('dm-state').textContent=t.reportedByMe?'You reported this conversation. It is blocked for you.':t.status==='pending'?(t.requestForMe?'Message request. Accept to reply.':'Waiting for the recipient to accept.'):t.status==='blocked'?'Closed to new messages.':'Conversation accepted.';
 $('dm-accept').hidden=!t.requestForMe||t.status==='blocked';$('dm-block').textContent=t.blockedByMe?'Unblock conversation':'Block conversation';$('dm-block').dataset.blocked=String(t.blockedByMe);
 $('dm-send').hidden=t.status!=='active';const log=$('dm-messages'),nearBottom=log.scrollHeight-log.scrollTop-log.clientHeight<60;
 const oldLast=log.lastElementChild?.dataset.id;
 log.replaceChildren();for(const m of messages.values()){const row=document.createElement('article');row.className='dm-bubble'+(m.from!==t.peer.id?' mine':'');row.dataset.id=m.id;const who=document.createElement('strong');who.textContent=m.by.name;const text=document.createElement('p');text.textContent=m.text;const time=document.createElement('small');time.textContent=new Date(m.ts).toLocaleString();row.append(who,text,time);log.append(row);}
 // Local history can include earlier pages: sort rendered nodes chronologically by server message order.
 const sorted=[...messages.values()].sort((a,b)=>a.sequence-b.sequence);const nodes=new Map([...log.children].map(x=>[x.dataset.id,x]));log.replaceChildren(...sorted.map(m=>nodes.get(m.id)));
 if(reset||nearBottom&&log.lastElementChild?.dataset.id!==oldLast)log.scrollTop=log.scrollHeight;
 $('dm-older').hidden=!olderAvailable.get(t.id);
}
async function open(id,reset=false){document.body.classList.add('dm-has-thread');current=id;$('dm-start').hidden=true;$('dm-thread').hidden=false;const t=await api(`/api/messages/${encodeURIComponent(id)}`);renderThread(t,reset);await api(`/api/messages/${encodeURIComponent(id)}/seen`,{});await refreshList();}
async function guarded(form,task){if(busy)return;busy=true;const controls=[...document.querySelectorAll('.dm-app button,.dm-app input,.dm-app textarea')].map(el=>[el,el.disabled]);controls.forEach(([el])=>el.disabled=true);tell('Saving…');try{await task();tell('');}catch(e){tell(e.message+' If the result is uncertain, retrying the same text here reuses its send ID.');}finally{busy=false;controls.forEach(([el,old])=>el.disabled=old);}}
function submission(target,text){if(!lastSend||lastSend.target!==target||lastSend.text!==text)lastSend={target,text,client_id:nonce()};return lastSend;}
$('dm-start').addEventListener('submit',e=>{e.preventDefault();const to=$('dm-to').value.trim(),text=$('dm-first').value.trim();const send=submission(to,text);guarded(e.target,async()=>{const r=await api('/api/messages',{to,text,client_id:send.client_id});lastSend=null;$('dm-first').value='';await open(r.id,true);});});
$('dm-send').addEventListener('submit',e=>{e.preventDefault();const id=current,text=$('dm-text').value.trim();const send=submission(id,text);guarded(e.target,async()=>{await api(`/api/messages/${encodeURIComponent(id)}/messages`,{text,client_id:send.client_id});lastSend=null;$('dm-text').value='';await open(id);});});
const newMessage=()=>{if(busy)return;document.body.classList.remove('dm-has-thread');current=null;$('dm-start').hidden=false;$('dm-thread').hidden=true;tell('');$('dm-to').focus();};
$('dm-new').addEventListener('click',newMessage);$('dm-back').addEventListener('click',newMessage);
if(compact)document.addEventListener('keydown',e=>{if(e.key==='Escape')parent.postMessage({type:'cohabitation-close-messenger'},location.origin);});
$('dm-accept').addEventListener('click',()=>guarded($('dm-thread'),async()=>{await api(`/api/messages/${encodeURIComponent(current)}/accept`,{});await open(current);}));
$('dm-block').addEventListener('click',()=>guarded($('dm-thread'),async()=>{await api(`/api/messages/${encodeURIComponent(current)}/block`,{blocked:$('dm-block').dataset.blocked!=='true'});await open(current);}));
$('dm-older').addEventListener('click',async()=>{try{const first=$('dm-messages').firstElementChild?.dataset.id;if(!first)return;const t=await api(`/api/messages/${encodeURIComponent(current)}?before=${encodeURIComponent(first)}`);renderThread(t,false,true);}catch(e){tell(e.message);}});
const selected=new URL(location.href).searchParams.get('thread');
(async()=>{try{await refreshList();if(selected)await open(selected,true);}catch(e){tell(e.message);}})();
setInterval(async()=>{if(document.hidden||busy)return;try{await refreshList();if(current){const t=await api(`/api/messages/${encodeURIComponent(current)}`);renderThread(t);await api(`/api/messages/${encodeURIComponent(current)}/seen`,{});}}catch{/* Keep current messages and draft intact while offline. */}},20000);

$('dm-report').addEventListener('click',()=>{$('dm-report-form').hidden=false;$('dm-reason').focus();});
$('dm-report-cancel').addEventListener('click',()=>{$('dm-report-form').hidden=true;$('dm-report').focus();});
$('dm-note').addEventListener('input',()=>{$('dm-note-count').textContent=$('dm-note').value.length+'/500';});
$('dm-report-form').addEventListener('submit',e=>{e.preventDefault();const reason=$('dm-reason').value,note=$('dm-note').value;if(!reason)return;guarded(e.target,async()=>{await api('/api/messages/'+encodeURIComponent(current)+'/report',{reason,note});$('dm-report-form').reset();await open(current);});});

// ---- Voice (Geoffrey, 2026-12-15): listen to any message in a voice YOU pick (it sticks per conversation), and
// speak instead of typing. Audio is made on our own server (Kokoro to speak, whisper to listen); nothing leaves it.
const voiceKey=id=>`cohabi.voice.${id}`;
const getVoice=id=>{try{return localStorage.getItem(voiceKey(id))||'';}catch{return '';}};
const setVoice=(id,v)=>{try{v?localStorage.setItem(voiceKey(id),v):localStorage.removeItem(voiceKey(id));}catch{/* private mode: this session only */}};
let voices=[];
const vbox=document.createElement('label');vbox.className='dm-voice';vbox.hidden=true;
const vsel=document.createElement('select');vsel.id='dm-voice';vsel.setAttribute('aria-label','Read messages aloud in this voice');
vbox.append(Object.assign(document.createElement('span'),{textContent:'🔊 Voice'}),vsel);
$('dm-peer').after(vbox);
fetch('/api/voices',{credentials:'same-origin'}).then(r=>r.json()).then(j=>{voices=j.voices||[];vsel.replaceChildren(new Option("Each person's own voice",''),...voices.map(v=>new Option(v.label,v.id)));if(current)vsel.value=getVoice(current);vbox.hidden=!voices.length;}).catch(()=>{});
vsel.addEventListener('change',()=>{if(current){setVoice(current,vsel.value);stopPlay();tell(vsel.value?`Reading this conversation in ${vsel.selectedOptions[0].textContent}.`:"Reading each message in its writer's own voice.");}});

let playing=null; // { id, audio, stop }
function stopPlay(){if(playing){playing.stopped=true;playing.audio?.pause();playing.btn?.classList.remove('on');if(playing.btn)playing.btn.textContent='▶ Listen';playing=null;}}
async function play(msgId,btn){
 if(playing?.id===msgId){stopPlay();return;}
 stopPlay();const job={id:msgId,btn,stopped:false};playing=job;btn.classList.add('on');btn.textContent='■ Stop';
 const conv=current,v=getVoice(conv);
 try{
  for(let part=0,total=1;part<total&&!job.stopped;part++){
   const r=await fetch(`/api/messages/${encodeURIComponent(conv)}/m/${encodeURIComponent(msgId)}/audio?part=${part}${v?`&voice=${encodeURIComponent(v)}`:''}`,{credentials:'same-origin'});
   if(!r.ok){const j=await r.json().catch(()=>({}));throw Error(j.error||'Read-aloud is not available right now.');}
   total=Number(r.headers.get('X-Parts')||1);const url=URL.createObjectURL(await r.blob());
   if(job.stopped){URL.revokeObjectURL(url);break;}
   job.audio=new Audio(url);await new Promise((ok,no)=>{job.audio.onended=ok;job.audio.onerror=()=>no(Error('This browser could not play the audio.'));job.audio.play().catch(no);});URL.revokeObjectURL(url);
  }
 }catch(e){if(!job.stopped)tell(e.message);}finally{if(playing===job)stopPlay();}
}
// a Listen button on every message, added after each render (renderThread rebuilds the list)
const addListen=()=>{for(const row of $('dm-messages').children){if(row.querySelector('.dm-play')||!row.querySelector('p')?.textContent.trim())continue;const b=document.createElement('button');b.type='button';b.className='dm-play';b.textContent=playing?.id===row.dataset.id?'■ Stop':'▶ Listen';b.setAttribute('aria-label',`Listen to ${row.querySelector('strong')?.textContent||'this'} message`);b.addEventListener('click',()=>play(row.dataset.id,b));row.querySelector('small')?.before(b);}};
new MutationObserver(addListen).observe($('dm-messages'),{childList:true});
// keep the picker on this conversation's own choice whenever a conversation opens
new MutationObserver(()=>{if(current&&voices.length)vsel.value=getVoice(current);}).observe($('dm-peer'),{childList:true,characterData:true,subtree:true});

// Speak instead of typing: tap the mic, talk, tap again; the words land in the box for you to check before sending.
const mic=document.createElement('button');mic.type='button';mic.className='btn dm-mic';mic.textContent='🎤 Speak';mic.setAttribute('aria-pressed','false');
if(navigator.mediaDevices?.getUserMedia&&window.MediaRecorder)$('dm-send').querySelector('button[type=submit]').before(mic);
let rec=null,chunks=[],recTimer=null;
async function stopRec(){if(rec&&rec.state!=='inactive')rec.stop();}
mic.addEventListener('click',async()=>{
 if(rec&&rec.state==='recording'){stopRec();return;}
 let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:true});}catch{tell('The microphone is blocked. Allow it for cohabi.org in your browser, then tap Speak again.');return;}
 chunks=[];const type=MediaRecorder.isTypeSupported('audio/webm')?'audio/webm':MediaRecorder.isTypeSupported('audio/mp4')?'audio/mp4':'';
 rec=new MediaRecorder(stream,type?{mimeType:type}:{});rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
 rec.onstop=async()=>{clearTimeout(recTimer);stream.getTracks().forEach(t=>t.stop());mic.textContent='🎤 Speak';mic.setAttribute('aria-pressed','false');mic.classList.remove('on');
  const blob=new Blob(chunks,{type:rec.mimeType||type||'audio/webm'});rec=null;if(!blob.size){tell('Nothing was recorded. Try again.');return;}
  mic.disabled=true;tell('Turning your words into text…');
  try{const r=await fetch('/api/dictate',{method:'POST',credentials:'same-origin',headers:{'Content-Type':blob.type||'audio/webm','X-Commons':'1'},body:blob});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'Speech to text failed. Please try again.');const box=$('dm-text');box.value=(box.value.trim()?box.value.trim()+' ':'')+j.text;box.focus();tell('Check the words, then press Send.');}
  catch(e){tell(e.message);}finally{mic.disabled=false;}};
 rec.start();mic.textContent='■ Stop';mic.setAttribute('aria-pressed','true');mic.classList.add('on');tell('Listening… tap Stop when you are done (two minutes at most).');
 recTimer=setTimeout(stopRec,120000);
});
