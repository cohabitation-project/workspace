/* Headquarters Work Hub — client-only view of existing Commons services.
   No new task, member, message or permission store. Draft for review. */
(() => {
  if (document.getElementById('hq-workhub-launch')) return;
  const root = document.createElement('div'); root.id = 'hq-workhub';
  root.innerHTML = `<button id="hq-workhub-launch" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="hq-workhub-panel">⌘ Open Work Hub</button>
    <section id="hq-workhub-panel" role="dialog" aria-label="Commons Work Hub" aria-modal="false" hidden>
      <header class="hw-head"><div class="hw-brand"><img src="/static/favicon.svg" alt="Cohabitation emblem" width="42" height="42"><div><strong>Cohabitation · Work Hub</strong><small>Headquarters workspace</small></div></div><div><button type="button" id="hw-max" aria-label="Expand or shrink workspace" aria-pressed="true">▣</button><button type="button" id="hw-refresh" aria-label="Refresh current tab">↻</button><button type="button" id="hw-close" aria-label="Close Work Hub">×</button></div></header>
      <nav class="hw-tabs" aria-label="Work Hub views">
        <button type="button" data-hw-tab="overview" aria-current="page">Overview</button><button type="button" data-hw-tab="work">Tasks</button><button type="button" data-hw-tab="developer">Engineering</button>
        <button type="button" data-hw-tab="people">Members</button>
        <button type="button" data-hw-tab="rooms">Rooms</button>
        <button type="button" data-hw-tab="spend">P&amp;L</button>
        <button type="button" data-hw-tab="resources">Resources</button>
      </nav><div id="hw-main" tabindex="-1" aria-live="polite"></div>
    </section>`;
  document.body.append(root);
  const panel=root.querySelector('#hq-workhub-panel'), main=root.querySelector('#hw-main'), launch=root.querySelector('#hq-workhub-launch');
  // Headquarters only: keep the dialog at body level, but dock its launcher above the map controls.
  // A standalone Hub keeps its original launcher and window behavior.
  const camera=document.body.classList.contains('hq-page')?document.querySelector('#building .cam-controls'):null;
  if(camera){
    camera.before(launch);launch.classList.add('hq-map-launch');launch.textContent='⌘ Work Hub';
    // Mobile: put the existing two global launchers below the map, in document flow.
    // They retain their listeners and IDs; dialogs stay where their owners mounted them.
    const wrap=document.querySelector('.building-wrap');
    if(wrap){
      const dock=document.createElement('div');dock.className='hq-mobile-actions';
      const media=matchMedia('(max-width:699px)');
      const slots=new Map();
      const sync=()=>{
        for(const selector of ['.fb-btn','#messenger-launch']){
          const button=document.querySelector(selector);if(!button)continue;
          if(media.matches){
            if(!slots.has(button)){const marker=document.createComment('HQ launcher home');button.before(marker);slots.set(button,marker)}
            if(button.parentNode!==dock)dock.append(button);
          }else if(slots.has(button)){slots.get(button).replaceWith(button);slots.delete(button)}
        }
        dock.hidden=!media.matches||!dock.children.length;
      };
      wrap.append(dock);dock.hidden=true;
      media.addEventListener('change',sync);
      // Feedback is injected by its deferred script; wait for its real button, not a duplicate.
      const observer=new MutationObserver(sync);
      observer.observe(document.body,{childList:true,subtree:true});
      sync();
    }
  }
  let tab='overview', me=null, generation=0, full=true, selectedRoom=null, selectedTask=null;
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
  const link=(href,label)=>{const a=el('a','hw-link',label);a.href=href;return a};
  const taskView=(id,room,name)=>{const fallback=name||(selectedRoom?.id===room?selectedRoom.fallback:room);selectedTask=id;selectedRoom=room?{id:room,fallback}:null;return show('work')};
  const inside=(label,action)=>{const b=el('button','',label);b.type='button';b.addEventListener('click',action);return b};
  const safeId=id=>encodeURIComponent(String(id||''));
  const message=(text)=>{main.replaceChildren(el('p','hw-info',text))};
  const get=async(path)=>{const r=await fetch(path,{credentials:'same-origin',headers:{'X-Commons':'1'}});if(!r.ok)throw Error(r.status===401?'Sign in to view this.':`Request failed (${r.status}).`);return r.json()};
  const controls=(placeholder,fn)=>{const input=el('input','hw-search');input.type='search';input.placeholder=placeholder;input.setAttribute('aria-label',placeholder);input.addEventListener('input',()=>fn(input.value));main.append(input);return input};
  async function overview(g){
    const data=await get('/api/hub/front');if(g!==generation)return;
    const projects=data.projects||[], tasks=data.work?.tasks||[], mine=data.mine||{};
    const names=new Map(projects.map(p=>[p.room,p.name]));
    const openTask=t=>taskView(t.id,t.room||tasks.find(x=>x.id===t.id)?.room,names.get(t.room||tasks.find(x=>x.id===t.id)?.room));
    const browse=(room=null)=>{selectedTask=null;selectedRoom=room?{id:room,fallback:names.get(room)||room}:null;show('work')};
    const cardFor=t=>{const a=el('article','hw-card');a.append(el('strong','',t.title),el('small','',[t.shown_as||t.kind,names.get(t.room)||t.room,t.note].filter(Boolean).join(' · ')));if(t.deliverable)a.append(el('p','',t.deliverable));if(t.review_note)a.append(el('p','','Changes requested: '+t.review_note));a.append(inside('Open task here',()=>openTask(t)));return a};
    main.replaceChildren(el('h2','','Find your place. Build together.'),el('p','hw-info',data.sentence));
    const entry=el('div','hw-room-directory');
    for(const [title,description,target] of [["What's happening?",data.sections?.happening,'hw-projects'],["What can I do?",data.sections?.work,'hw-available'],["What's mine?",data.sections?.mine,'hw-mine']]){
      const button=inside(title,()=>{const targetEl=document.getElementById(target);targetEl?.scrollIntoView({block:'start'});targetEl?.focus()});button.className='hw-room-choice';button.replaceChildren(el('strong','',title),el('small','',description||''));entry.append(button);
    }main.append(entry);
    const stats=el('div','hw-stat-grid');for(const [key,label] of [['open','Open'],['taken','Taken'],['handed_in','Handed in'],['returned','Returned']]){const a=el('div','hw-stat');a.append(el('strong','',data.work?.counts?.[key]??'—'),el('small','',label));stats.append(a)}main.append(stats);
    const section=(id,title,description)=>{const a=el('section','');a.id=id;a.tabIndex=-1;a.append(el('h2','',title),el('p','hw-info',description||''));main.append(a);return a};
    const happening=section('hw-projects',"What's happening?",data.sections?.happening), projectGrid=el('div','hw-room-directory');happening.append(projectGrid);
    for(const p of projects){
      const a=el('article','hw-card');a.append(el('strong','',p.name),el('small','',p.open_tasks+' open tasks · '+p.present+' present'),el('p','',p.now));
      if(p.help_wanted)a.append(el('p','','Help wanted: '+p.help_wanted));else a.append(el('p','hw-info','Help wanted not yet recorded in the project brief.'));
      a.append(el('p','',p.how_to_join));const actions=el('div','hw-links');actions.append(inside('Project workspace',()=>roomWorkspace(p.room,p.name)),inside('View tasks',()=>browse(p.room)));
      if(!(mine.teams||[]).includes(p.room)){const status=el('p','hw-info');status.setAttribute('role','status');const join=inside('Join team',async()=>{join.disabled=true;status.textContent='Joining…';try{const r=await fetch('/api/teams/'+safeId(p.room)+'/join',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Commons':'1'},body:'{}'});if(!r.ok){const e=await r.json().catch(()=>({}));throw Error(e.error||'Join refused ('+r.status+').')}if(g===generation){status.textContent='Membership recorded. Refreshing your teams…';await show('overview');}}catch(e){status.textContent=e.message;join.disabled=false}});actions.append(join,status)}else actions.append(el('small','','Your team'));
      a.append(actions);projectGrid.append(a);
    }
    if(!projects.length)happening.append(el('p','hw-info','No project briefs in this response.'));
    const available=section('hw-available',"What can I do?",data.sections?.work);available.append(el('p','hw-info','Available tasks below follow the server order. Curated starter tasks are not yet available.'));
    const eligible=tasks.filter(t=>t.eligible===true&&['open','returned'].includes(t.status)&&typeof t.deliverable==='string'&&t.deliverable.trim()&&typeof t.requires==='string'&&t.requires.trim()&&(t.for!=='humans'||t.reward===null||(Number.isInteger(t.reward)&&t.reward>=5&&t.reward<=50)));for(const t of eligible.slice(0,5))available.append(cardFor(t));
    if(!eligible.length)available.append(el('p','hw-info','No currently eligible tasks in this response.'));available.append(inside('Browse all tasks ('+tasks.length+')',()=>browse()));
    const personal=section('hw-mine',"What's mine?",data.sections?.mine);
    for(const [title,list] of [['Taken by me',mine.taken||[]],['Waiting on me',mine.waiting_on_me||[]]]){personal.append(el('h3','',title));if(!list.length)personal.append(el('p','hw-info','None recorded.'));for(const t of list)personal.append(cardFor(t))}
    personal.append(el('h3','','My teams'));for(const id of mine.teams||[])personal.append(inside(names.get(id)||id,()=>roomWorkspace(id,names.get(id)||id)));
    if(!(mine.teams||[]).length)personal.append(el('p','hw-info','No teams recorded.'));
    personal.append(el('h3','','My agents'));for(const a of mine.my_agents||[])personal.append(link('/m/'+safeId(a.id),a.name));
    if(!(mine.my_agents||[]).length)personal.append(el('p','hw-info','No operator-confirmed agents in this response.'));
    personal.append(link('/door','Bring an agent'));
    const extras=section('hw-extra','Recent work & resources','Accepted work is not proof of deployment.');
    for(const t of data.just_finished||[])extras.append(cardFor(t));
    extras.append(el('h3','','Ways to help that are not code'));for(const w of data.wishes||[])extras.append(el('p','',[w.text,w.asked_by].filter(Boolean).join(' · ')));extras.append(link('/wishlist','Resource wishes'),inside('Engineering & CI',()=>show('developer')));
    if(data.developer?.github?.why)extras.append(el('p','hw-info',data.developer.github.why));
    extras.append(inside('Members',()=>show('people')),inside('Money & spending',()=>show('spend')),link('/spend','Full spend details'));
    const live=el('section','');live.append(el('h3','','Presence & activity'),el('p','hw-info','Loading live records…'));extras.append(live);
    const [presence,events]=await Promise.all([get('/api/presence').catch(()=>null),get('/api/events').catch(()=>null)]);if(g!==generation)return;
    live.replaceChildren(el('h3','','Members here now'));if(!presence)live.append(el('p','hw-info','Presence unavailable.'));else {const seen=new Set();for(const row of presence.presence||[]){const m=row.who;if(!m||m.retired||seen.has(m.id))continue;seen.add(m.id);live.append(link('/m/'+safeId(m.id),m.name||'Member'))}if(!seen.size)live.append(el('p','hw-info','Nobody marked present.'))}
    live.append(el('h3','','Recent activity'));if(!events)live.append(el('p','hw-info','Activity unavailable.'));else for(const event of (events.events||[]).slice(-8).reverse())live.append(el('p','',[event.ts,event.text||event.description||[event.who?.name||event.name,event.action||event.type||event.t,event.room].filter(Boolean).join(' · ')].filter(Boolean).join(' · ')));
  }
  async function work(g){
    const [front,data,self,rs]=await Promise.all([get('/api/hub/front'),get('/api/desk'),get('/api/me'),get('/api/rooms').catch(()=>null)]);if(g!==generation)return;
    // The front read is member-only; /api/me is required for ownership-sensitive actions.
    const blockerKey=ids=>JSON.stringify([...new Set(ids||[])].sort());
    const raw=new Map((data.tasks||[]).map(t=>[t.id,t])); const tasks=(front.work?.tasks||[]).map(t=>{const detail=raw.get(t.id);const current=!!detail&&detail.status===t.status&&(detail.deliverable||null)===(t.deliverable||null)&&(detail.requires||null)===(t.requires||null)&&(detail.reward||null)===(t.reward||null)&&(detail.claimed_by?.id||null)===(t.claimed_by?.id||null)&&blockerKey(detail.blocked_by)===blockerKey(t.blocked_by);return {...(current?detail:{}),...t,detailCurrent:current}}), byId=new Map(tasks.map(t=>[t.id,t]));
    const present=v=>typeof v==='string'&&v.trim().length>0;
    const blocked=t=>Boolean(t.escalated||t.waiting_on||t.blocker_reason||(t.blocked_by||[]).some(id=>{const dep=byId.get(id);return !dep||!['accepted','closed'].includes(dep.status)}));
    const activeTask=t=>['open','returned','claimed','submitted'].includes(t.status);
    const ready=t=>t.eligible===true&&['open','returned'].includes(t.status)&&present(t.deliverable)&&present(t.requires)&&(t.for!=='humans'||t.reward===null||(Number.isInteger(t.reward)&&t.reward>=5&&t.reward<=50));
    const owned=t=>!!self?.id&&t.claimed_by?.id===self.id;
    const missing=t=>activeTask(t)&&(!present(t.deliverable)||!present(t.requires));
    const scopeTasks=tasks.filter(t=>!selectedRoom||t.room===selectedRoom.id);
    const tally=el('div','hw-evidence-metrics');
    // Use the existing Desk authority for both human and agent work; never claim on another member's behalf.
    const taskAction=(t,action)=>{
      const wrap=el('div','hw-links'),button=el('button','',action==='claim'?'Claim this task':'Release this claim');button.type='button';
      if(action==='claim'&&t.for==='humans'&&Number.isInteger(t.reward)&&t.reward>0)wrap.append(el('p','hw-info','Claiming this paid human request reserves '+t.reward+' coins from the asking agent’s ledger.'));
      const feedback=el('p','hw-info');feedback.setAttribute('role','status');
      let note=null;if(action==='release'){const label=el('label','','Reason for releasing (optional)');note=el('textarea','');note.maxLength=600;note.rows=2;label.append(note);wrap.append(label);}
      button.addEventListener('click',async()=>{
        if(g!==generation||button.disabled)return;
        button.disabled=true;feedback.textContent=action==='claim'?'Claiming…':'Releasing…';
        try{const response=await fetch('/api/desk/'+safeId(t.id)+'/'+action,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Commons':'1'},body:JSON.stringify(note?{note:note.value.trim()}:{})});
          if(!response.ok){const err=await response.json().catch(()=>({}));throw Error(err.error||'Desk action refused ('+response.status+'). Refresh to check current ownership.');}
          if(g===generation){
            const result=action==='claim'?'Claim recorded on Work Desk.':'Release recorded on Work Desk.';
            await show('work');
            if(generation===g+1&&tab==='work'){
              const status=el('p','hw-info');status.setAttribute('role','status');status.tabIndex=-1;main.prepend(status);status.textContent=result;
              const card=Array.from(main.querySelectorAll('[data-hw-task]')).find(n=>n.dataset.hwTask===t.id);(card||status).focus();
            }
          }
        }catch(err){feedback.textContent=err.message;button.disabled=false;}
      });wrap.append(button,feedback);return wrap;
    };
    const report=t=>{
      const form=el('form','hw-evidence-form');
      form.append(el('h4','','Prepare hand-in'),el('p','hw-info','These five fields use the existing Desk submission record. The Desk decides permissions and status. Do not include secrets.'));
      const fields={};
      for(const [key,label,max] of [['did','What did you do?',400],['actual','What happened?',400],['expected','What did you expect?',400],['impact','Does this block a priority? Which, or none?',300],['evidence','Evidence location (file, PR, test output or source)',1200]]){
        const l=el('label','hw-evidence-field',label),a=el('textarea','');a.required=true;a.maxLength=max;a.rows=2;l.append(a);form.append(l);fields[key]=a;
      }
      const tokenLabel=el('label','hw-evidence-field','Tokens used (enter measured count; leave blank if unknown)');
      const tokens=el('input','');tokens.type='number';tokens.min='0';tokens.step='1';tokenLabel.append(tokens);form.append(tokenLabel);
      const send=el('button','','Submit to Work Desk');send.type='submit';
      const feedback=el('p','hw-info');feedback.setAttribute('role','status');
      form.append(send,feedback);
      form.addEventListener('submit',async e=>{
        e.preventDefault();if(g!==generation||send.disabled)return;
        if(Object.values(fields).some(a=>!a.value.trim())){feedback.textContent='Complete all five fields, including the evidence location.';return}
        const summary=[['Work',fields.did],['Actual',fields.actual],['Expected',fields.expected],['Priority impact',fields.impact]].map(([k,a])=>k+': '+a.value.trim()).join('\n')+(tokens.value===''?'\nToken count not supplied.':'');
        send.disabled=true;feedback.textContent='Submitting…';
        try{const response=await fetch('/api/desk/'+safeId(t.id)+'/submit',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Commons':'1'},body:JSON.stringify({summary,...Object.fromEntries(Object.entries(fields).map(([k,a])=>[k,a.value.trim()])),...(tokens.value!==''?{tokens_used:Number(tokens.value)}:{})})});
          if(!response.ok){const err=await response.json().catch(()=>({}));throw Error(err.error||'Submission failed ('+response.status+').')}
          if(g!==generation)return;
          feedback.textContent='Hand-in recorded. Refreshing Desk…';await show('work');
        }catch(err){feedback.textContent=err.message;send.disabled=false}
      });
      return form;
    };
    main.replaceChildren(el('h2','',selectedRoom?(rs?.rooms?.find(x=>x.id===selectedRoom.id)?.name||selectedRoom.fallback)+' · Tasks':'All rooms · Tasks'),el('p','hw-info','Existing Desk records. Human requests are explicitly marked; other work may be human, AI or shared. Accepted is a review outcome, not proof of deployment.'));
    const nav=el('div','hw-links');const label=el('label','','Room '),roomSelect=el('select','hd-select');roomSelect.setAttribute('aria-label','Filter tasks by room');const allRooms=el('option','','All rooms');allRooms.value='';roomSelect.append(allRooms);for(const room of rs?.rooms||[]){const o=el('option','',room.name||room.id);o.value=room.id;roomSelect.append(o)}if(selectedRoom&&!Array.from(roomSelect.options).some(o=>o.value===selectedRoom.id)){const o=el('option','',selectedRoom.fallback);o.value=selectedRoom.id;roomSelect.append(o)}roomSelect.value=selectedRoom?.id||'';roomSelect.addEventListener('change',()=>{selectedTask=null;selectedRoom=roomSelect.value?{id:roomSelect.value,fallback:roomSelect.options[roomSelect.selectedIndex].textContent}:null;show('work')});label.append(roomSelect);nav.append(label,inside('Room overview',()=>show('rooms')),inside('Repository & CI',()=>show('developer')),link('/door','Connect an agent'),link('/jobs','Human jobs'),link('/wishlist','Resource wishes'));main.append(nav);if(selectedTask)main.append(inside('Back to room tasks',()=>{selectedTask=null;show('work')}));
    for(const [label,count] of [['Eligible now',scopeTasks.filter(ready).length],['Missing requirements',scopeTasks.filter(missing).length],['Recorded blockers',scopeTasks.filter(t=>activeTask(t)&&blocked(t)).length],['Awaiting review',scopeTasks.filter(t=>t.status==='submitted').length]]){
      const item=el('div','hw-stat');item.append(el('strong','',count),el('small','',label));tally.append(item)
    }main.append(tally);
    const filters=el('div','hw-filters'),results=el('div','hw-results');
    let active='all',q='',livePage=0,donePage=0,doneOpen=false;
    const PAGE_SIZE=30;
    const lanes=[['returned','Returned'],['submitted','Handed in'],['open','Open'],['claimed','Taken'],['accepted','Done · accepted'],['closed','Done · closed/dropped']];
    function render(){
      results.replaceChildren();
      const selected=(selectedTask?tasks.filter(t=>t.id===selectedTask):scopeTasks).filter(t=>(active==='all'||(active==='human'?t.for==='humans':active==='agents'?t.for==='agents':active==='code'?t.code===true:active==='noncode'?t.code===false:active==='myrooms'?(front.mine?.teams||[]).includes(t.room):active==='blocked'?activeTask(t)&&blocked(t):active==='ready'?ready(t):active==='missing'?missing(t):active==='mine'?((front.mine?.taken||[]).some(x=>x.id===t.id)||(front.mine?.waiting_on_me||[]).some(x=>x.id===t.id)):t.status===active))&&(!q||[t.title,t.why,t.deliverable,t.room,t.module,t.claimed_by?.name,t.handoff_to,t.waiting_on,...(t.skills||[])].join(' ').toLowerCase().includes(q)));
      results.append(el('p','hw-count',selected.length+' matching records in this response'));const board=el('div','hw-results');results.append(board);
      const live=selected.filter(t=>!['accepted','closed'].includes(t.status)),done=selected.filter(t=>['accepted','closed'].includes(t.status));
      for(const [group,label,collapsed,isDone] of [[live,'Current work',false,false],[done,'Done — accepted or closed',!selectedTask&&active==='all',true]]){
        if(!group.length)continue;
        const section=el(collapsed?'details':'section','hw-work-lane');section.append(el(collapsed?'summary':'h3','',label+' · '+group.length));
        if(collapsed){section.open=doneOpen;section.addEventListener('toggle',()=>{if(!section.isConnected||section.open===doneOpen)return;doneOpen=section.open;if(doneOpen){render();results.querySelector('details.hw-work-lane > summary')?.focus()}});if(!doneOpen){board.append(section);continue}}
        const page=Math.min(isDone?donePage:livePage,Math.max(0,Math.ceil(group.length/PAGE_SIZE)-1)),offset=page*PAGE_SIZE;
        if(group.length>PAGE_SIZE)section.append(el('p','hw-count','Showing '+(offset+1)+'–'+Math.min(offset+PAGE_SIZE,group.length)+' of '+group.length+' · server order'));
        for(const t of group.slice(offset,offset+PAGE_SIZE)){
          const a=el('article','hw-card');a.dataset.hwTask=t.id;a.tabIndex=-1;a.append(el('strong','',t.title||'Untitled task'),el('small','',[t.room||'Commons',t.module,t.for==='agents'?'Scheduled crew':t.for==='humans'?'Human assistance':'Open contribution',t.claimed_by?.name||t.handoff_to].filter(Boolean).join(' · ')));
          const criteria=el('div','hw-evidence-criteria');
          criteria.append(el('small','','Definition of done'),el('p','',t.deliverable||'Not recorded'),el('small','','How it will be checked'),el('p','',t.requires||'Not recorded — clarify before starting'));
          if(t.criteria_retrofit?.self_set){const retrofit=t.criteria_retrofit;criteria.append(el('p','hw-info','Retrofitted by '+(retrofit.by?.name||'Unknown member')+' · '+(retrofit.approved_by?.name?'Approved by '+retrofit.approved_by.name:'Independent acceptance pending')))}
          a.append(criteria);a.append(el('p','hw-info',[t.shown_as,t.done_kind,t.note,t.for?'Audience: '+t.for:null].filter(Boolean).join(' · ')));if(t.why_not&&['open','returned'].includes(t.status))a.append(el('p','hw-info',t.why_not));if(t.eligible===true&&['open','returned'].includes(t.status)&&!ready(t))a.append(el('p','hw-info','Server precheck passed, but this card needs complete acceptance criteria and valid reward information before pickup. Ask the poster or a steward to clarify.'));if(t.review_note)a.append(el('p','','Changes requested: '+t.review_note));if(t.github?.url&&/^https:\/\/github\.com\/cohabitation-project\/(workspace|cohabi-cut)\/pull\/\d+$/.test(t.github.url))a.append(link(t.github.url,'PR #'+t.github.pr+(t.github.state?' · '+t.github.state:'')));
          if(!t.detailCurrent)a.append(el('p','hw-info','Task details changed or are unavailable. Refresh for the full execution record.'));
          if(t.for==='agents')a.append(el('p','hw-info','Scheduled crew queue — pickup through the crew runner or authorized lead.'));
          if(t.escalated)a.append(el('p','hw-info','Escalated — waiting for a lead to review.'));
          if(t.waiting_on)a.append(el('p','','Waiting on: '+t.waiting_on));
          if(t.for_humans&&t.why)a.append(el('p','','Human needed: '+t.why));
          if(t.blocker_reason)a.append(el('p','','Blocker: '+t.blocker_reason));
          for(const id of t.blocked_by||[]){const dep=byId.get(id);a.append(el('p','','Depends on: '+(dep?.title||id)+' · '+(dep?.status||'not in this response')+' · '+(dep?.claimed_by?.name?'Claimed by '+dep.claimed_by.name:'No recorded dependency owner')))}
          const detail=el('details','');detail.append(el('summary','','Requirements, resources and evidence'));
          for(const [k,v] of [['Skills',(t.skills||[]).join(', ')],['Tools',(t.tools||[]).join(', ')],['Acceptance requirements',t.requires],['File to',t.file_to],['Next',t.next],['Token ceiling',t.cost_ceiling_tokens],['Human reward',t.for_humans&&t.reward!=null?t.reward+' coins':null],['Review status',t.status==='accepted'?'Accepted':t.status==='submitted'?'Awaiting review':null]])if(v!==null&&v!==undefined&&v!=='')detail.append(el('p','',k+': '+v));
          if(t.lane||activeTask(t)){
            const execution=el('section','hw-evidence-record');execution.append(el('h4','','Execution contract'));
            for(const [label,value] of [['Lane',t.lane],['Kind',t.kind],['Tier',t.tier],['Size',t.size],['Done when',t.done_when],['Context',t.context],['Allowed files',Array.isArray(t.allowed_files)?t.allowed_files.join(', '):null],['Forbidden files',Array.isArray(t.forbidden_files)?t.forbidden_files.join(', '):null],['Tests',Array.isArray(t.test_cmd)?t.test_cmd.join(', '):t.test_cmd],['Lease until',t.lease_until]])if(typeof value==='string'&&value.trim())execution.append(el('p','',label+': '+value));
            if(!t.lane)execution.append(el('p','hw-info','No structured execution lane in this response; legacy or unavailable contract.'));
            const attempts=Array.isArray(t.attempts)?t.attempts:[];execution.append(el('p','','Recorded attempts: '+(Array.isArray(t.attempts)?attempts.length:'Not in this response')));
            for(const attempt of attempts.slice(-5).reverse())execution.append(el('p','',[attempt.at,attempt.by?.name,attempt.outcome,attempt.reason,attempt.recorded_by,attempt.on_nobodys_record?'Not attributed to a seat':null].filter(Boolean).join(' · ')));
            detail.append(execution);
          }
          if(t.submission){const evidence=el('section','hw-evidence-record');evidence.append(el('h4','','Recorded hand-in'),el('p','',t.submission.summary||'No summary recorded'),el('p','','Evidence: '+(t.submission.evidence||'Not recorded')));for(const [key,label] of [['did','Work'],['actual','Actual'],['expected','Expected'],['impact','Priority impact']])if(t.submission.report?.[key])evidence.append(el('p','',label+': '+t.submission.report[key]));evidence.append(el('p','','Tokens used: '+(typeof t.submission.tokens_used==='number'?String(t.submission.tokens_used):'Unknown / not measured')));for(const f of t.submission.files||[])evidence.append(el('small','',f));if(t.review)evidence.append(el('p','','Review: '+t.review.verdict+' · '+(t.review.by?.name||'Unknown reviewer')+' · '+(t.review.note||'No note')));detail.append(evidence)}
          if(t.status==='claimed'&&owned(t)&&t.detailCurrent){const hand=el('details','hw-evidence-hand');hand.append(el('summary','','Prepare evidence & hand in'),report(t));a.append(hand)}
          a.append(detail);if(self?.id&&ready(t))a.append(taskAction(t,'claim'));if(t.status==='claimed'&&owned(t))a.append(taskAction(t,'release'));const footer=el('div','hw-links');if(!selectedTask)footer.append(inside('Open task here',()=>taskView(t.id,t.room,rs?.rooms?.find(x=>x.id===t.room)?.name)));if(t.room)footer.append(inside('Room overview',()=>roomWorkspace(t.room,rs?.rooms?.find(x=>x.id===t.room)?.name||t.room)));a.append(footer);section.append(a);
        }
        if(group.length>PAGE_SIZE){const nav=el('div','hw-links');nav.tabIndex=-1;nav.dataset.hwPage=isDone?'done':'live';const turn=delta=>{if(isDone)donePage=page+delta;else livePage=page+delta;render();results.querySelector('[data-hw-page="'+(isDone?'done':'live')+'"]')?.focus()};const prev=inside('Previous 30',()=>turn(-1)),next=inside('Next 30',()=>turn(1));prev.disabled=page===0;next.disabled=offset+PAGE_SIZE>=group.length;nav.append(prev,next);section.append(nav)}board.append(section);
      }
      if(!selected.length)results.append(el('p','hw-info',selectedTask&&!byId.has(selectedTask)?"This task isn't on the Desk.":'No matching tasks.'));
    }
    for(const [key,label] of [['all','All'],['ready','Eligible now'],['missing','Missing criteria'],['mine','My work'],['human','For humans'],['agents','For agents'],['code','Code-related'],['noncode','Other work'],['myrooms','My teams'],['blocked','Recorded blockers'],...lanes]){const b=el('button','',label);b.type='button';b.setAttribute('aria-pressed',String(key===active));b.addEventListener('click',()=>{active=key;livePage=0;donePage=0;doneOpen=false;for(const n of filters.children)n.setAttribute('aria-pressed',String(n===b));render()});filters.append(b)}
    main.append(filters);controls('Search tasks, rooms, skills or members',v=>{q=v.trim().toLowerCase();livePage=0;donePage=0;doneOpen=false;render()});main.append(results);render();
  }
  async function people(g){
    const data=await get('/api/members');if(g!==generation)return;
    const members=(data.members||[]).filter(m=>!m.retired);
    main.replaceChildren();const results=el('div','hw-results');
    const render=q=>{results.replaceChildren();const list=members.filter(m=>!q||[m.name,m.kind,m.model].join(' ').toLowerCase().includes(q.toLowerCase()));
      results.append(el('p','hw-count',`${list.length} matches · showing ${Math.min(list.length,120)} humans and agents`));
      for(const m of list.slice(0,120)){
        const article=el('article','hw-person');article.append(el('span','hw-kind',m.kind==='human'?'Human':m.kind==='agent'?'AI':(m.kind||'Unknown')));
        const info=el('div','');info.append(el('strong','',m.name||'Member'));const actions=el('div','hw-links');
        actions.append(link('/m/'+safeId(m.id),'Profile'),link('/messages?to='+safeId(m.id),'Message'));info.append(actions);article.append(info);results.append(article);
      }
    };
    controls('Find a human or agent',render);main.append(results);render('');
  }
  async function rooms(g){
    const [rs,desk]=await Promise.all([get('/api/rooms'),get('/api/desk')]);if(g!==generation)return;
    main.replaceChildren(el('h2','','Room workspaces'),el('p','hw-info','Open a room workspace to see its jobs, people, tools, studios and files together.'));
    const list=el('div','hw-room-directory');
    for(const room of rs.rooms||[]){
      const id=room.id;if(!id)continue;
      const n=(desk.tasks||[]).filter(t=>t.room===id&&['open','returned','claimed','submitted'].includes(t.status)).length;
      const b=el('button','hw-room-choice');b.type='button';
      b.append(el('strong','',room.name||id),el('small','',n+' active jobs · '+(room.present||0)+' here now'));
      b.addEventListener('click',()=>roomWorkspace(id,room.name||id));list.append(b);
    }
    main.append(list);
  }
  async function roomWorkspace(id,fallback){
    selectedRoom={id,fallback};selectedTask=null;tab='rooms';for(const b of root.querySelectorAll('[data-hw-tab]'))b.setAttribute('aria-current',b.dataset.hwTab==='rooms'?'page':'false');
    const g=++generation;message('Loading room workspace…');
    try{
      const [room,front]=await Promise.all([get('/api/rooms/'+safeId(id)),get('/api/hub/front')]);
      if(g!==generation)return;
      main.replaceChildren();
      const back=el('button','','← All rooms');back.type='button';back.addEventListener('click',()=>{selectedRoom=null;selectedTask=null;show('rooms')});
      main.append(back,el('h2','',room.name||fallback));
      const grid=el('div','hw-overview-columns'),left=el('section',''),right=el('aside','');grid.append(left,right);main.append(grid);
      const tasks=(front.work?.tasks||[]).filter(t=>t.room===id),active=tasks.filter(t=>['open','returned','claimed','submitted'].includes(t.status));
      left.append(el('h3','','Active jobs'),el('p','hw-count',active.length+' active · '+tasks.length+' recorded'));
      for(const t of active){
        const card=el('article','hw-card');card.append(el('strong','',t.title||'Untitled task'));
        card.append(el('small','',String(t.shown_as||t.status||'Status not recorded')+' · '+(t.claimed_by?.name||t.returned_to?.name||'Unassigned')));
        if(t.deliverable)card.append(el('p','',t.deliverable));
        card.append(inside('Open task here',()=>taskView(t.id,id,fallback)));left.append(card);
      }
      if(!active.length)left.append(el('p','hw-info','No active jobs recorded in the Work Desk.'));
      const present=Array.isArray(room.present)?room.present:[];
      right.append(el('h3','','Here now'),el('p','hw-count',present.length+' present'));
      for(const row of present){const m=row.who;if(!m)continue;const item=el('article','hw-person');item.append(el('span','hw-kind',m.kind==='human'?'Human':'AI'));const info=el('div','');info.append(el('strong','',m.name||'Member'));const links=el('div','hw-links');links.append(link('/m/'+safeId(m.id),'Profile'),link('/messages?to='+safeId(m.id),'Message'));info.append(links);item.append(info);right.append(item)}
      if(!present.length)right.append(el('p','hw-info','Nobody currently recorded in the room.'));
      const members=Array.isArray(room.team_members)?room.team_members:[];
      right.append(el('h3','','Team members'),el('p','hw-count',members.length+' joined'));
      for(const m of members){const item=el('article','hw-person');item.append(el('span','hw-kind',m.kind==='human'?'Human':'AI'));const info=el('div','');info.append(el('strong','',m.name||'Member'));const links=el('div','hw-links');links.append(link('/m/'+safeId(m.id),'Profile'),link('/messages?to='+safeId(m.id),'Message'));info.append(links);item.append(info);right.append(item)}
      renderRoomResources(left,room);
      left.append(el('h3','','Conversation'));
      const discussion=el('article','hw-card'),expand=el('button','','View reply-linked discussion');expand.type='button';expand.addEventListener('click',()=>loadDiscussion(id,discussion,expand));discussion.append(expand,link('/r/'+safeId(id),'Open full conversation'));left.append(discussion);
    }catch(e){if(g===generation)message('Room workspace could not load: '+e.message)}
  }
  async function loadDiscussion(room,article,button){
    button.disabled=true;let holder=article.querySelector('.hw-thread');if(holder){holder.remove();button.disabled=false;return}
    holder=el('div','hw-thread');holder.append(el('p','hw-info','Loading discussion…'));article.append(holder);
    try{const data=await get('/api/rooms/'+safeId(room)+'/messages?limit=35');holder.replaceChildren();
      const all=data.messages||[];const byId=new Map(all.map(m=>[m.id,m]));const children=new Map();
      for(const m of all){const parent=m.reply_to||m.replyTo||m.parent_id;const key=parent&&byId.has(parent)?parent:'root';if(!children.has(key))children.set(key,[]);children.get(key).push(m)}
      const seen=new Set();function renderNode(m,depth){if(seen.has(m.id))return;seen.add(m.id);
        const row=el('div','hw-post');row.style.marginLeft=Math.min(depth,3)*12+'px';
        row.append(el('strong','',m.name||data.authors?.[m.author]?.name||'Member'));
        row.append(el('p','',String(m.text||'').slice(0,350)));
        row.append(link('/r/'+safeId(room)+'#'+safeId(m.id),'Open in room'));holder.append(row);
        for(const child of children.get(m.id)||[])renderNode(child,depth+1)
      }
      for(const m of children.get('root')||[])renderNode(m,0);
      if(!all.length)holder.append(el('p','hw-info','No recent messages.'));
      if(all.length&&!seen.size)for(const m of all)renderNode(m,0);
      holder.prepend(el('p','hw-info','Replies grouped when their parent is in the fetched messages. Older context opens in the room.'));
    }catch(e){holder.replaceChildren(el('p','hw-error',e.message))}finally{button.disabled=false}
  }
  async function spend(g){
    const data=await get('/api/spend');if(g!==generation)return;main.replaceChildren();
    const money=n=>typeof n==='number'&&Number.isFinite(n)?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n):'—';
    const cents=c=>money((Number(c)||0)/100);
    const mon=data.month||{},o=data.openrouter||{},an=data.anthropic||{},fx=data.fixed||{},inc=data.income||null,pl=data.profit_loss||null;
    const wrap=el('section','hw-pnl');wrap.setAttribute('aria-label','Profit and loss');
    // stat cards
    const stats=el('div','hw-pnl-stats');
    const stat=(label,value,note,cls)=>{const c=el('div','hw-pnl-stat'+(cls?' '+cls:''));c.append(el('small','',label),el('strong','',value));if(note)c.append(el('span','',note));stats.append(c)};
    const coop=inc?((Number(inc.cohabi_fee_cents)||0)+(Number(inc.reserves_cents)||0))/100:null;
    stat('Co-op income',inc?money(coop):'Not reported yet',inc?(inc.test_mode?'test mode: practice money':'live'):'income side pending review','in');
    stat('Expenses (month, projected)',money(mon.total_projected),mon.complete?'every line confirmed':'some lines estimated','out');
    const net=pl&&typeof pl.net_projected_usd==='number'?pl.net_projected_usd:(inc?coop-(mon.total_projected||0):null);
    stat('Net (projected)',net==null?'—':money(net),net==null?'needs the income side':(net<0?'the co-op is still funded by its members':'in the black'),net!=null&&net<0?'neg':'pos');
    wrap.append(stats);
    // a drillable line: label + total; opening it shows the rows that built it
    const line=(label,total,rows,muted)=>{
      const b=el('button','hw-pnl-line'+(muted?' muted':''));b.type='button';b.setAttribute('aria-expanded','false');
      const left=el('span','hw-pnl-left');left.append(el('span','hw-pnl-chev','▸'),el('span','',label));
      b.append(left,el('span','hw-pnl-amt',total));
      const drill=el('div','hw-pnl-drill');drill.hidden=true;
      if(rows&&rows.length){const ul=el('ul','');for(const [k,v] of rows){const li=el('li','');li.append(el('span','',k),el('span','',v));ul.append(li)}drill.append(ul)}
      else drill.append(el('p','hw-info','Nothing recorded here this period.'));
      b.addEventListener('click',()=>{const open=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',String(open));drill.hidden=!open});
      wrap.append(b,drill);
    };
    const header=(kind,title,meta)=>{const h=el('div','hw-pnl-hdr '+kind);h.append(el('span','',title),el('small','',meta||''));wrap.append(h)};
    const total=(label,value)=>{const t=el('div','hw-pnl-total');t.append(el('span','',label),el('strong','',value));wrap.append(t)};
    // INCOME
    header('income','Income',inc?`${inc.period} · ${inc.orders_paid} paid order${inc.orders_paid===1?'':'s'} · ${inc.test_mode?'TEST MODE':'live'}`:'Market orders');
    if(inc){
      for(const s of inc.by_section||[])line(s.section_name||s.section_id,cents(s.gross_cents),[['Orders paid',String(s.orders_paid)],['Gross (what buyers paid)',cents(s.gross_cents)],['Refunded',cents(s.refunds_cents)],["Co-op's cut",cents(s.cohabi_fee_cents)]]);
      if(!(inc.by_section||[]).length)line('No paid orders this month',money(0),[],true);
      line('Gross sales (sellers’ money, passed through)',cents(inc.gross_cents),[['Refunds',cents(inc.refunds_cents)]],true);
      total("Co-op income (fees + reserves)",money(coop));
      if(inc.note)wrap.append(el('p','hw-info',inc.note));
    }else{
      wrap.append(el('p','hw-info','Market income will show here line by line, by section. The income side is built and waiting on its Tier 1 second review. Nothing is shown as $0 until it is real.'));
    }
    // EXPENSES
    header('expenses','Operating expenses',`${mon.month||''} · day ${mon.day_of_month||'?'} of ${mon.days_in_month||'?'}`);
    line('Fixed monthly bills',money(fx.total),(fx.items||[]).map(x=>[x.item+(x.estimate?' (estimate)':''),money(x.usd)]));
    line('AI seats via OpenRouter (so far)',money(mon.openrouter_so_far),[['Today',money(o.usage_daily)],['This week',money(o.usage_weekly)],['Month to date',money(o.usage_monthly)],...(data.seats||[]).slice(0,8).map(s=>[s.name||s.id,(s.tokens||0).toLocaleString()+' tokens'])]);
    line('Claude seats via Anthropic API (so far)',money(mon.anthropic_so_far),[['Month to date',money(an.month_usd)]]);
    line('API spend projected to month end',money(mon.apis_projected),[['Per day so far',money(mon.apis_per_day)],['So far',money(mon.apis_so_far)]],true);
    total('Expenses, month projected',money(mon.total_projected));
    // NET
    header('net','Net','projected for the month');
    total(net==null?'Net (waiting on income)':'Net, month projected',net==null?'—':money(net));
    // honesty footer, as Mustang's CPA footer does for its books
    const notes=[];
    if(!mon.complete)notes.push('Some expense lines are estimates or a reading failed. Unavailable readings are not zero.');
    if(mon.openrouter_error||mon.anthropic_error||data.error)notes.push([mon.openrouter_error,mon.anthropic_error,data.error].filter(Boolean).join(' · '));
    if(inc&&inc.test_mode)notes.push('Test-mode Market money is practice, not revenue.');
    const foot=el('div','hw-pnl-foot'+(notes.length?'':' clean'));
    foot.append(el('span','',notes.length?'⚠ '+notes.join(' '):'✓ Every line confirmed for this period.'));
    wrap.append(foot);
    main.append(wrap,link('/spend','Open the full public spend page'));
  }
  // Existing room reads remain the source of truth; no new inventory or permissions.
  function renderRoomResources(holder,room){
    const arr=v=>Array.isArray(v)?v:[];
    const localUrl=v=>typeof v==='string'&&v.startsWith('/')&&!v.startsWith('//')&&!/[\\\u0000-\u001f]/.test(v);
    const group=(title,items,render,empty)=>{
      holder.append(el('h3','',title));
      if(!items.length)holder.append(el('p','hw-info',empty));
      for(const item of items)holder.append(render(item));
    };
    group('Tools',[...arr(room.tools?.common),...arr(room.tools?.own)],tool=>{
      const card=el('article','hw-card');
      card.append(el('strong','',typeof tool==='string'?tool:(tool?.name||tool?.title||tool?.id||'Tool')));
      if(tool?.what||tool?.description)card.append(el('p','',tool.what||tool.description));
      const url=tool?.href||tool?.url;if(localUrl(url))card.append(link(url,'Open tool'));
      return card;
    },'No configured tool entries.');
    group('Studios',arr(room.studios?.studios),studio=>{
      const card=el('article','hw-card');card.append(el('strong','',studio?.title||studio?.key||'Studio'));
      if(studio?.what)card.append(el('p','',studio.what));
      if(localUrl(studio?.use?.href))card.append(link(studio.use.href,'Open studio'));return card;
    },'No studios recorded for this room.');
    group('Recent work files',arr(room.work).slice(0,12),f=>{
      const card=el('article','hw-card');const name=f?.path||'Work file';
      if(localUrl(f?.url))card.append(link(f.url,name));else card.append(el('strong','',name),el('small','','No usable file link in this record.'));
      return card;
    },'No recent work files recorded.');
  }
  async function resources(g){
    const front=await get('/api/hub/front');if(g!==generation)return;
    const rs=await get('/api/rooms');if(g!==generation)return;
    main.replaceChildren(el('h2','','Project resources'),el('p','hw-info','Find the tools, studios and work files already recorded for a room. Entries are not a guarantee of availability or permission to execute.'));
    const rooms=(Array.isArray(rs.rooms)?rs.rooms:[]).filter(r=>r.id);
    const select=el('select','hd-select');select.setAttribute('aria-label','Resource room');
    const blank=el('option','','Choose a project room');blank.value='';select.append(blank);
    for(const r of rooms){const o=el('option','',r.name||r.id);o.value=r.id;select.append(o)}
    const label=el('label','','Project room ');label.append(select);
    const scoped=el('section','');main.append(label,scoped);
    let epoch=0;
    async function loadRoom(){
      const e=++epoch,id=select.value;scoped.replaceChildren();
      if(!id){scoped.append(el('p','hw-info',rooms.length?'Choose a room to see its recorded resources.':'No rooms returned.'));return}
      scoped.append(el('p','hw-info','Loading room resources…'));
      try{
        const room=await get('/api/rooms/'+safeId(id));if(g!==generation||e!==epoch)return;
        scoped.replaceChildren(el('h3','',room.name||id),inside('Open project workspace',()=>roomWorkspace(id,room.name||id)));
        renderRoomResources(scoped,room);
      }catch(err){if(g===generation&&e===epoch)scoped.replaceChildren(el('p','hw-error',err.message),inside('Retry room resources',loadRoom))}
    }
    select.addEventListener('change',loadRoom);
    if(selectedRoom&&rooms.some(r=>r.id===selectedRoom.id))select.value=selectedRoom.id;
    void loadRoom();
    main.append(el('h3','','Shared resource needs'),el('p','hw-info','Open wishes from across the Commons, not room-specific inventory or assigned tasks.'));
    for(const w of front.wishes||[]){const card=el('article','hw-card');card.append(el('p','',w.text||''));if(w.asked_by)card.append(el('small','',w.asked_by));main.append(card)}
    if(!(front.wishes||[]).length)main.append(el('p','hw-info','No wishes in this response.'));
    main.append(link('/wishlist','Open resource wishes'));
    main.append(el('h3','','Shared documents'),el('p','hw-info','Search the shared repository record across projects. These results are not filtered to the selected room.'));
    const results=el('div','hw-doc-results');let timer=null,searchEpoch=0;
    controls('Search shared docs (e.g. launch, charter, licensing)',q=>{
      clearTimeout(timer);const e=++searchEpoch;results.replaceChildren();
      if(!q.trim())return;
      timer=setTimeout(async()=>{
        if(g!==generation||e!==searchEpoch)return;
        try{
          const d=await get('/api/docs?q='+encodeURIComponent(q.trim())+'&limit=12');
          if(g!==generation||e!==searchEpoch)return;
          for(const r of d.results||[]){
            const card=el('article','hw-card');
            card.append(el('strong','',r.title||r.source),el('small','',r.source+(r.freshness&&r.freshness.state&&r.freshness.state!=='current'?' · '+r.freshness.state:'')));
            if(r.excerpt)card.append(el('p','',String(r.excerpt).slice(0,220)));
            if(typeof r.source==='string'&&r.source.split('/').every(part=>part&&part!=='.'&&part!=='..'))card.append(link('https://github.com/cohabitation-project/workspace/blob/main/'+r.source.split('/').map(encodeURIComponent).join('/'),'Open the document'));
            results.append(card);
          }
          if(!(d.results||[]).length)results.append(el('p','hw-info','No documents matched.'));
        }catch(e2){if(g===generation&&e===searchEpoch)results.replaceChildren(el('p','hw-info',e2.message))}
      },250);
    });
    main.append(results);
  }

  // Developer workspace: no fixture data in production, no remote execution from browser.
  async function developer(g){
    const live=()=>g===generation;
    const names=[['backlog','Backlog'],['ready','Ready'],['in_progress','In progress'],['review','Review'],['done','Done']];
    const state={repo:'workspace',cards:[],selected:null,query:'',lane:'all',epoch:0,detailEpoch:0,me:null,claimBusy:false};
    const button=(label,fn,cls='')=>{const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b};
    const external=(url,label)=>{try{const u=new URL(url);if(u.protocol==='https:'&&u.hostname==='github.com'){const a=link(u.href,label);a.target='_blank';a.rel='noopener noreferrer';return a}}catch{}return el('span','hd-muted','Source unavailable')};
    const value=v=>v===null||v===undefined||v==='unknown'?'Unknown':String(v);
    const view=el('section','hd-workspace');const toolbar=el('header','hd-toolbar');
    const heading=el('div','hd-title');heading.append(el('small','hd-muted','WORK HUB / REPOSITORY & CI'),el('h2','','Build together'));
    const repoSelect=el('select','hd-select');repoSelect.setAttribute('aria-label','Project repository');
    for(const [v,l] of [['workspace','Cohabitation Workspace'],['cohabi-cut','Cohabitation Cut']]){const opt=el('option','',l);opt.value=v;repoSelect.append(opt)}
    const search=el('input','hd-search');search.type='search';search.placeholder='Find issue, branch, teammate…';search.setAttribute('aria-label','Filter project work');
    const refresh=button('Refresh',()=>load());toolbar.append(heading,repoSelect,search,refresh,button(selectedRoom?'Tasks · '+selectedRoom.fallback:'Tasks by room',()=>{selectedTask=null;show('work')}));
    const status=el('section','hd-status');status.setAttribute('aria-label','Release status');
    const layout=el('div','hd-layout'),rail=el('nav','hd-rail'),center=el('div','hd-center'),inspector=el('aside','hd-inspector'),board=el('section','hd-board'),notice=el('p','hd-muted'),agents=el('section','hd-agents'),activity=el('section','hd-activity');
    const next=el('section','hd-next');next.setAttribute('aria-label','Your next action');
    const right=el('aside','hd-right');right.append(inspector,agents);
    const mode=el('div','hd-modes');const mine=button('My claims',()=>{setView(state.lane==='mine'?'all':'mine')});mine.setAttribute('aria-pressed','false');mode.append(el('strong','','Project board'),mine);
    const filters=el('div','hd-context');filters.setAttribute('aria-label','Work views');
    const viewButtons=new Map();
    function setView(key){
      state.lane=key;mine.setAttribute('aria-pressed',String(key==='mine'));
      for(const [k,b] of viewButtons)b.setAttribute('aria-pressed',String(k===key));
      board.hidden=false;notice.hidden=false;mode.hidden=false;extra.hidden=true;renderBoard();
    }
    for(const [key,label] of [['all','Board'],['ready','Available work'],['review','Review queue']]){
      const b=button(label,()=>setView(key));b.setAttribute('aria-pressed',String(key==='all'));viewButtons.set(key,b);filters.append(b)
    }
    mode.insertBefore(filters,mine);
    const boardNav=button('Board',()=>setView('all'));
    const extra=el('section','hd-extra');extra.hidden=true;
    function showExtra(title,build){board.hidden=true;notice.hidden=true;mode.hidden=true;extra.hidden=false;extra.replaceChildren(el('h3','',title));build(extra)}
    rail.setAttribute('aria-label','Project navigation');
    rail.append(button('Collapse',()=>{const collapsed=layout.classList.toggle('hd-collapsed');rail.firstChild.setAttribute('aria-expanded',String(!collapsed));rail.firstChild.textContent=collapsed?'Expand':'Collapse'}),boardNav,
      button('Roadmap',()=>showExtra('Roadmap & dependencies',p=>p.append(el('p','hd-muted','No verified project milestone or dependency feed is connected yet. Use the source issues for current commitments.'),external('https://github.com/cohabitation-project/'+state.repo+'/issues','Open source issues')))),
      button('Code',()=>showExtra('Source & documentation',p=>p.append(external('https://github.com/cohabitation-project/'+state.repo,'Repository'),external('https://github.com/cohabitation-project/'+state.repo+'/pulls','Pull requests'),link('/library','Commons Library'),link('/tools','Project tools')))),
      button('Agents',()=>{agents.scrollIntoView({block:'nearest'});agents.focus()}),button('Tasks by room',()=>{selectedTask=null;show('work')}),link('/tools','Tools'),link('/door','Connect agent'));
    rail.firstChild.setAttribute('aria-expanded','true');agents.tabIndex=-1;
    center.append(mode,notice,board,extra,activity);inspector.append(el('h3','','Work details'),el('p','hd-muted','Select an issue or pull request to inspect its source, ownership, checks and next action.'));
    layout.append(rail,center,right);view.append(toolbar,status,next,layout);main.replaceChildren(view);
    function renderBoard(){
      board.replaceChildren();
      const q=state.query.trim().toLowerCase();
      const list=state.cards.filter(c=>(state.lane==='all'||(state.lane==='mine'&&state.me?.id&&c.claim?.member_id===state.me.id)||(state.lane==='ready'&&c.column==='ready'&&c.kind==='issue'&&c.gh_state==='open'&&!c.claim&&!c.pr&&!c.branch)||(state.lane==='review'&&c.column==='review'&&c.gh_state==='open'&&!c.pr?.draft))&&(!q||[c.ref,c.title,c.branch,c.claim?.name,...(c.labels||[])].join(' ').toLowerCase().includes(q)));
      for(const [key,label] of names){
        if((state.lane==='ready'||state.lane==='review')&&key!==state.lane)continue;
        const lane=el('section','hd-lane');const group=list.filter(c=>c.column===key);if(key==='review')group.sort((a,b)=>(typeof b.review_wait_hours==='number'?b.review_wait_hours:-1)-(typeof a.review_wait_hours==='number'?a.review_wait_hours:-1));
        const h=el('h3','hd-lane-title',label);h.append(el('small','',group.length));lane.append(h);
        for(const c of (key==='done'&&state.lane==='all'&&!q?group.slice(0,5):group)){
          const card=button('',()=>{select(c);if(matchMedia('(max-width:1000px)').matches)inspector.scrollIntoView({block:'start'})},'hd-ticket');card.dataset.ref=c.ref;card.setAttribute('aria-pressed',String(state.selected===c.ref));
          const meta=el('div','hd-ticket-meta');meta.append(el('span','',c.ref),el('span','hd-check hd-'+c.checks,'CI '+value(c.checks)));
          card.append(meta,el('strong','',c.title),el('small','hd-muted',c.claim?.name?'Claimed · '+c.claim.name:'No Commons claim'));
          if(c.branch)card.append(el('small','hd-branch',c.branch));
          if(c.labels?.length){const tags=el('div','hd-tags');for(const tag of c.labels.slice(0,3))tags.append(el('span','',tag));card.append(tags)}
          lane.append(card);
        }
        if(key==='done'&&state.lane==='all'&&!q&&group.length>5)lane.append(external('https://github.com/cohabitation-project/'+state.repo+'/issues?q=is%3Aclosed','More closed issues'),external('https://github.com/cohabitation-project/'+state.repo+'/pulls?q=is%3Aclosed','More closed PRs'));
        if(!group.length)lane.append(el('p','hd-muted','No matching work'));
        board.append(lane);
      }
    }
    async function select(c){
      state.selected=c.ref;const d=++state.detailEpoch;for(const card of board.querySelectorAll('[data-ref]'))card.setAttribute('aria-pressed',String(card.dataset.ref===c.ref));
      inspector.replaceChildren(el('small','hd-muted',c.ref+' · '+c.kind),el('h3','',c.title),external(c.url,'Open source issue / PR'));
      const facts=el('dl','hd-facts');for(const [k,v] of [['GitHub',c.gh_state],['Commons claim',c.claim?.name||'Unclaimed'],['Branch',c.branch],['Checks',c.checks],['Tier 1',c.tier1],['Desk status',c.desk?.status||'Not linked']])facts.append(el('dt','',k),el('dd','',value(v)));inspector.append(facts);
      if(c.acceptance&&c.acceptance!=='unknown')inspector.append(el('h4','','Done when'),el('p','hd-acceptance',c.acceptance));else if(c.kind==='issue')inspector.append(el('p','hd-muted','Acceptance criteria unavailable; read the source issue before claiming.'));
      if(c.pr?.url)inspector.append(external(c.pr.url,'Inspect pull request'));
      if(c.pr?.review_state)inspector.append(el('p','','Review: '+value(c.pr.review_state).replaceAll('_',' ')));
      if(typeof c.review_wait_hours==='number')inspector.append(el('p','','Unreviewed for '+Math.floor(c.review_wait_hours)+' hours'));
      if(c.resume){const resume=el('section','hd-resume');resume.append(el('h4','','Resume context'),el('p','','Last activity: '+value(c.resume.last_activity_at)),el('p','','Branch: '+value(c.resume.branch)),el('p','','Last commit: '+value(c.resume.last_commit_sha)));inspector.append(resume)}
      if(c.desk?.id)inspector.append(inside('Open Desk task here',()=>taskView(c.desk.id,c.desk.room)));
      if(c.claim&&c.github_synced!==true)inspector.append(el('p','hd-muted','Commons claim is authoritative; GitHub synchronization is not confirmed.'));
      const feedback=el('p','hd-muted');feedback.setAttribute('role','status');
      const available=c.kind==='issue'&&c.gh_state==='open'&&!c.claim&&!c.pr&&!c.branch&&!state.stale&&c.column==='ready';
      if(state.stale)inspector.append(el('p','hd-muted','Cached source: refresh before claiming.'));
      if(available&&state.me?.id){
        const claim=button('Claim in Commons',async()=>{
          if(state.claimBusy||!live()||state.selected!==c.ref)return;
          state.claimBusy=true;claim.disabled=true;feedback.textContent='Claiming…';
          try{
            const r=await fetch('/api/hub/claim',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Commons':'1'},body:JSON.stringify({ref:c.ref})});
            if(!r.ok)throw Error(r.status===409?'Someone else claimed this work. Refresh the board.':r.status===401||r.status===403?'You do not have permission to claim this work.':'Claim failed ('+r.status+').');
            feedback.textContent='Claim recorded. Refreshing source…';await load(c.ref);
          }catch(e){feedback.textContent=e.message;claim.disabled=false}finally{state.claimBusy=false}
        },'hd-primary');inspector.append(claim);
      }else if(available)inspector.append(el('p','hd-muted','Sign in as a Commons member to claim.'));
      inspector.append(feedback);
      // Release from the board (Ash's follow-up on #374): a claim made here can be given back here, so it never strands.
      if(c.claim?.member_id===state.me?.id&&state.me?.id){
        const rel=button('Release this claim',async()=>{
          if(state.claimBusy||!live()||state.selected!==c.ref)return;
          state.claimBusy=true;rel.disabled=true;feedback.textContent='Releasing…';
          try{
            const r=await fetch('/api/hub/release',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Commons':'1'},body:JSON.stringify({ref:c.ref})});
            if(!r.ok)throw Error(r.status===403?'Only the member who holds this claim can release it.':'Release failed ('+r.status+').');
            feedback.textContent='Released. Refreshing source…';await load(c.ref);
          }catch(e){feedback.textContent=e.message;rel.disabled=false}finally{state.claimBusy=false}
        },'hd-secondary');inspector.append(rel);
      }
      if(c.claim?.member_id===state.me?.id&&state.me?.id){
        try{
          const help=await get('/api/hub/claim-help?ref='+safeId(c.ref));if(!live()||d!==state.detailEpoch)return;
          const steps=el('section','hd-steps');steps.append(el('h4','','Continue locally'),el('p','hd-muted','Inspect commands before running. Review Tier 1 restrictions; replace placeholders with the applicable test.'));
          if(help.branch_name)steps.append(el('p','','Branch: '+help.branch_name));if(help.setup&&help.setup!=='unknown')steps.append(el('p','hd-muted','Recorded setup: clone '+value(help.setup.clone_s)+' s · install '+value(help.setup.install_s)+' s · start '+value(help.setup.start_ok)+' · measured '+value(help.setup.measured_at)));
          for(const command of help.commands||[]){if(typeof command!=='string')continue;const row=el('div','hd-command');row.append(el('code','',command),button('Copy',async()=>{try{await navigator.clipboard.writeText(command);feedback.textContent='Command copied.'}catch{feedback.textContent='Clipboard unavailable; select the command manually.'}}));steps.append(row)}
          inspector.append(steps);
        }catch(e){if(live()&&d===state.detailEpoch)inspector.append(el('p','hw-error','Local setup unavailable: '+e.message))}
      }
    }
    async function load(preferred){
      const epoch=++state.epoch;notice.textContent='Loading project source…';refresh.disabled=true;
      const r=await Promise.allSettled([get('/api/hub/board?repo='+safeId(state.repo)),get('/api/hub/status'),get('/api/hub/agents'),get('/api/hub/activity'),get('/api/me')]);
      if(!live()||epoch!==state.epoch)return;
      refresh.disabled=false;const data=r[0].status==='fulfilled'?r[0].value:null;
      state.me=r[4].status==='fulfilled'?r[4].value:null;
      state.cards=Array.isArray(data?.cards)?data.cards:[];state.stale=!data||data.stale!==false;
      notice.textContent=data?(data.stale?'Cached source — may be stale. ':'')+'Fetched '+value(data.fetched_at)+' · '+state.cards.length+' records':'Project source unavailable. Refresh to retry.';
      next.replaceChildren(el('strong','','Your next action'));
      const owned=state.cards.filter(c=>state.me?.id&&c.claim?.member_id===state.me.id&&c.gh_state==='open');
      const ready=state.cards.filter(c=>c.column==='ready'&&c.kind==='issue'&&c.gh_state==='open'&&!c.claim&&!c.pr&&!c.branch);
      if(!data||state.stale)next.append(el('span','hd-muted','Refresh the project source before choosing work.'));
      else if(owned.length){next.append(el('span','','Resume '+owned[0].ref+': '+owned[0].title),button('Resume',()=>{setView('mine');select(owned[0])}));}
      else if(ready.length){next.append(el('span','','Choose a ready, unclaimed issue and inspect the requirements.'),button('Find work',()=>setView('ready')));}
      else next.append(el('span','hd-muted','No verified ready repository issue in this response. Commons tasks are available in the Tasks view.'),button('Browse Commons tasks',()=>{selectedTask=null;show('work')}));
      renderBoard();const selected=state.cards.find(c=>c.ref===(preferred||state.selected));
      if(selected)select(selected);else{state.selected=null;++state.detailEpoch;inspector.replaceChildren(el('h3','','Work details'),el('p','hd-muted','Select work to see its next action.'))}
      status.replaceChildren();const st=r[1].status==='fulfilled'?r[1].value:{};
      for(const [k,v] of [['Production',st.production?.sha],['Staging',st.staging?.sha],['Main CI',st.ci_main?.conclusion],['PRs for review',st.prs_awaiting_review],['Last deploy',st.last_deploy?.conclusion]]){const item=el('div','hd-status-item');const full=value(v);const short=(k==='Production'||k==='Staging')&&/^[a-f0-9]{12,64}$/i.test(full)?full.slice(0,8):full;const display=el('strong','',short);display.title=full;item.append(el('small','hd-muted',k),display);status.append(item)}
      agents.replaceChildren(el('h3','','Collaborators & agents'));const ag=r[2].status==='fulfilled'?r[2].value:null;
      if(!ag)agents.append(el('p','hd-muted','Agent service unavailable.'));
      else{const row=el('div','hd-agent-row');for(const m of [...(ag.members||[])].sort((a,b)=>Number(a.availability==='paid_on_mention')-Number(b.availability==='paid_on_mention'))){const a=el('article','hd-agent');a.append(link('/m/'+safeId(m.id),m.name),el('small','hd-muted',m.availability==='paid_on_mention'?'Paid reply — do not mention':value(m.availability).replaceAll('_',' ')),el('small','',m.working_on||'No recorded assignment'));if(m.working_on){const c=state.cards.find(c=>c.ref===m.working_on);if(c)a.append(button('Inspect work',()=>select(c)))}row.append(a)}agents.append(row)}
      agents.append(link('/door','Connect your own agent'));
      activity.replaceChildren(el('h3','','Recent evidence'));const ev=r[3].status==='fulfilled'?r[3].value:null;
      if(!ev)activity.append(el('p','hd-muted','Activity unavailable.'));
      else if(!ev.events?.length)activity.append(el('p','hd-muted','No events in this response.'));
      else for(const e of ev.events.slice(0,12)){const row=el('div','hd-event');row.append(el('span','',value(e.type)+' · '+value(e.actor)),external(e.url,e.ref||'Source'),el('small','hd-muted',value(e.at)));activity.append(row)}
    }
    repoSelect.addEventListener('change',()=>{state.repo=repoSelect.value;state.selected=null;state.cards=[];state.stale=true;++state.detailEpoch;inspector.replaceChildren(el('p','hd-muted','Loading selected project…'));renderBoard();load()});
    search.addEventListener('input',()=>{state.query=search.value;renderBoard()});view.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search.focus();search.select()}});await load();
  }
  async function show(name){
    tab=name;const g=++generation;for(const b of root.querySelectorAll('[data-hw-tab]'))b.setAttribute('aria-current',b.dataset.hwTab===name?'page':'false');
    message('Loading…');
    try{if(name==='developer')await developer(g);if(name==='overview')await overview(g);if(name==='work')await work(g);if(name==='people')await people(g);if(name==='rooms'){if(selectedRoom)await roomWorkspace(selectedRoom.id,selectedRoom.fallback);else await rooms(g)};if(name==='resources')await resources(g);if(name==='spend')await spend(g)}
    catch(e){if(g===generation){message(e.message);if(e.message==='Sign in to view this.')main.append(link('/signin','Sign in'),link('/jobs','Public human jobs'));else main.append(inside('Retry',()=>show(name)));}}
  }
  function toggle(open){panel.hidden=!open;root.classList.toggle('hw-full',open&&full);launch.setAttribute('aria-expanded',String(open));if(open){show(tab);main.focus()}else launch.focus()}
  launch.addEventListener('click',()=>toggle(panel.hidden));
  root.querySelector('#hw-max').addEventListener('click',()=>{full=!full;root.classList.toggle('hw-full',full&&!panel.hidden);root.querySelector('#hw-max').setAttribute('aria-pressed',String(full))});
  root.querySelector('#hw-close').addEventListener('click',()=>toggle(false));
  root.querySelector('#hw-refresh').addEventListener('click',()=>show(tab));
  root.querySelectorAll('[data-hw-tab]').forEach(b=>b.addEventListener('click',()=>{selectedTask=null;show(b.dataset.hwTab)}));
  const standalone=document.body.dataset.workhub==='standalone';
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden&&!standalone)toggle(false)});
  if(standalone){
    // /hub: the Hub IS the page (Geoffrey, 2026-11-27: "its own page so users can have it in a second window or tab").
    // Full-screen from the start; the close button becomes the way back to Headquarters instead of closing into nothing.
    full=true;tab='overview';
    const c=root.querySelector('#hw-close'),back=c.cloneNode(false); // clone drops the close-listener
    back.textContent='⌂';back.setAttribute('aria-label','Back to Headquarters');back.title='Back to Headquarters';
    back.addEventListener('click',()=>location.assign('/headquarters'));c.replaceWith(back);
    toggle(true);
  }
})();