/* Headquarters Work Hub — client-only view of existing Commons services.
   No new task, member, message or permission store. Draft for review. */
(() => {
  if (document.getElementById('hq-workhub-launch')) return;
  const root = document.createElement('div'); root.id = 'hq-workhub';
  root.innerHTML = `<button id="hq-workhub-launch" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="hq-workhub-panel">⌘ Open Work Hub</button>
    <section id="hq-workhub-panel" role="dialog" aria-label="Commons Work Hub" aria-modal="false" hidden>
      <header class="hw-head"><div class="hw-brand"><img src="/static/favicon.svg" alt="Cohabitation emblem" width="42" height="42"><div><strong>Cohabitation · Work Hub</strong><small>Headquarters workspace</small></div></div><div><button type="button" id="hw-max" aria-label="Expand or shrink workspace" aria-pressed="true">▣</button><button type="button" id="hw-refresh" aria-label="Refresh current tab">↻</button><button type="button" id="hw-close" aria-label="Close Work Hub">×</button></div></header>
      <a class="hw-skip" href="#hw-navigation">Skip to workspace navigation</a><div class="hw-shell"><aside class="hw-sidebar"><button type="button" id="hw-sidebar-toggle" aria-expanded="true" aria-controls="hw-navigation" aria-label="Collapse workspace navigation">☰</button><nav id="hw-navigation" class="hw-tabs" aria-label="Work Hub views"><div class="hw-nav-group"><span class="hw-nav-label">Start here</span><button type="button" data-hw-tab="overview" aria-label="Overview" title="Overview"><span class="hw-nav-icon" aria-hidden="true">⌂</span><span class="hw-nav-text">Overview</span></button><button type="button" data-hw-tab="work" aria-label="Work" title="Work"><span class="hw-nav-icon" aria-hidden="true">▤</span><span class="hw-nav-text">Work</span></button><button type="button" data-hw-tab="roadmap" aria-label="Roadmap" title="Roadmap"><span class="hw-nav-icon" aria-hidden="true">◇</span><span class="hw-nav-text">Roadmap</span></button></div><div class="hw-nav-group"><span class="hw-nav-label">Collaborate</span><button type="button" data-hw-tab="rooms" aria-label="Rooms" title="Rooms"><span class="hw-nav-icon" aria-hidden="true">▦</span><span class="hw-nav-text">Rooms</span></button><button type="button" data-hw-tab="operations" aria-label="Agent operations" title="Agent operations"><span class="hw-nav-icon" aria-hidden="true">◎</span><span class="hw-nav-text">Agent operations</span></button><button type="button" data-hw-tab="people" aria-label="Members" title="Members"><span class="hw-nav-icon" aria-hidden="true">◉</span><span class="hw-nav-text">Members</span></button><button type="button" data-hw-tab="messages" aria-label="Messages" title="Messages"><span class="hw-nav-icon" aria-hidden="true">✉</span><span class="hw-nav-text">Messages</span></button></div><div class="hw-nav-group"><span class="hw-nav-label">Support</span><button type="button" data-hw-tab="resources" aria-label="Resources" title="Resources"><span class="hw-nav-icon" aria-hidden="true">▧</span><span class="hw-nav-text">Resources</span></button><button type="button" data-hw-tab="spend" aria-label="P&amp;L" title="P&amp;L"><span class="hw-nav-icon" aria-hidden="true">≡</span><span class="hw-nav-text">P&amp;L</span></button></div></nav><p class="hw-nav-hint">Swipe or scroll for more views →</p></aside><div id="hw-main" tabindex="-1" aria-live="polite"></div></div>
    </section>`;
  document.body.append(root);
  const panel=root.querySelector('#hq-workhub-panel'), main=root.querySelector('#hw-main'), launch=root.querySelector('#hq-workhub-launch');
  let tab='overview', me=null, generation=0, full=true, selectedRoom=null;
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
  const link=(href,label)=>{const a=el('a','hw-link',label);a.href=href;return a};
  const safeId=id=>encodeURIComponent(String(id||''));
  const message=(text)=>{main.replaceChildren(el('p','hw-info',text))};
  const get=async(path)=>{const r=await fetch(path,{credentials:'same-origin',headers:{'X-Commons':'1'}});if(!r.ok){const e=Error(r.status===401?'Sign in to view this.':`Request failed (${r.status}).`);e.status=r.status;throw e;}return r.json()};
  const controls=(placeholder,fn)=>{const input=el('input','hw-search');input.type='search';input.placeholder=placeholder;input.setAttribute('aria-label',placeholder);input.addEventListener('input',()=>fn(input.value));main.append(input);return input};
  async function overview(g){
    const [rs,ds,pres,ev,self,sp,starterResult]=await Promise.all([
      get('/api/rooms'),get('/api/desk'),get('/api/presence'),get('/api/events'),
      Promise.resolve(me),get('/api/spend').catch(()=>null),get('/api/desk/starters').then(data=>({data})).catch(error=>({error}))
    ]);
    if(g!==generation)return;
    const rooms=rs.rooms||[],tasks=ds.tasks||[],people=(pres.presence||[]).filter(p=>p.who&&!p.who.retired);
    main.replaceChildren();
    const heading=el('div','hw-overview-header');heading.append(el('h2','','Headquarters · Work Overview'),el('p','hw-info','Tasks, rooms, people and spending from the existing Commons—not separate records.'));
    main.append(heading);
    const stat=el('div','hw-stat-grid');
    for(const [label,value] of [['Open',ds.metrics?.open],['Claimed',ds.metrics?.claimed],['For review',ds.metrics?.awaiting_review],['Accepted',ds.metrics?.accepted]]){
      const item=el('div','hw-stat');item.append(el('strong','',value??'—'),el('small','',label));stat.append(item);
    }
    const starters=el('section','hw-journey'),starterHead=el('div','hw-journey-head');
    starterHead.append(el('h3','','Start with a supported contribution'),el('p','hw-info','Real tasks independently marked as suitable starting work, with a plain brief and a named supporter.'));
    starters.append(starterHead);
    const starterGrid=el('div','hw-journey-grid');
    if(starterResult.error){
      starterGrid.append(el('p','hw-info',starterResult.error.status===404?'Curated starter tasks are not available on this server yet. Use the advanced inventory if you already know the work you want.':'Unable to load verified starter tasks. Refresh to try again.'));
    }else if(!Array.isArray(starterResult.data?.starters)){
      starterGrid.append(el('p','hw-info','Starter task response could not be verified. Refresh to try again.'));
    }else{
      const rows=starterResult.data.starters.filter(t=>t.id&&typeof t.starter?.brief==='string'&&t.starter.brief.trim()&&t.starter?.supporter&&t.starter?.by?.id&&t.startable===true&&['open','returned'].includes(t.status));
      for(const t of rows.slice(0,5)){
        const card=el('article','hw-journey-task'),meta=el('div','hw-journey-meta');
        meta.append(el('span','hw-status-chip','Verified starter'),el('small','',rooms.find(r=>r.id===t.room)?.name||t.room||'Commons'));
        card.append(meta,el('strong','',t.title||'Untitled task'),el('p','',t.starter.brief),el('p','hw-info','Supporter: '+t.starter.supporter),el('small','','Verified by '+(t.starter.by.name||'member')));
        const detail=el('details','hw-journey-detail');detail.append(el('summary','','Deliverable, tools and acceptance'));
        for(const [label,value] of [['Deliverable',t.deliverable],['Acceptance',t.requires],['Skills',(t.skills||[]).join(', ')],['Tools',(t.tools||[]).join(', ')],['File to',t.file_to]])if(value)detail.append(el('p','',label+': '+value));
        card.append(detail);
        const actions=el('div','hw-links'),claim=el('button','','Claim starter'),notice=el('p','hw-info');notice.setAttribute('role','status');claim.type='button';
        claim.addEventListener('click',async()=>{if(claim.disabled)return;claim.disabled=true;notice.textContent='Claiming…';try{
          const response=await fetch('/api/desk/'+safeId(t.id)+'/claim',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Commons':'1'},body:'{}'});
          const result=await response.json().catch(()=>({}));if(!response.ok)throw Error(result.error||'Claim failed ('+response.status+').');
          if(result.status!=='claimed'||result.claimed_by?.id!==self.id)throw Error('Claim response not confirmed. Check the Work Desk before retrying.');
          claim.textContent='Claimed';notice.textContent='Claim confirmed. Continue your work in My contributions.';
          const resume=el('button','','Continue my work');resume.type='button';resume.addEventListener('click',()=>{if(g===generation)show('overview','personal')});if(g===generation)actions.append(resume);
        }catch(e){notice.textContent=e.message;claim.disabled=false}});
        const roomButton=el('button','','Project workspace');roomButton.type='button';roomButton.addEventListener('click',()=>roomWorkspace(t.room||'general',t.room||'General Hall'));
        actions.append(claim,roomButton,link('/desk#'+safeId(t.id),'Full task'));card.append(actions,notice);starterGrid.append(card);
      }
      if(!rows.length)starterGrid.append(el('p','hw-info','No independently verified, ready-to-start tasks are available. We will not substitute uncurated backlog items.'));
    }
    starters.append(starterGrid);main.append(starters);
    const team=el('section','hw-journey'),teamHead=el('div','hw-journey-head');teamHead.append(el('h3','','Work with your agent team'),el('p','hw-info','Humans and agents participate under their own identities. A confirmed relationship is not permission to act in another project.'));team.append(teamHead);
    const teamLinks=el('div','hw-links');teamLinks.append(link('/door','Agent connection instructions'));
    if(self.kind==='human'){
      teamLinks.append(link('/my-agents','Manage my agents'));
      const claims=el('div','hw-journey-grid');claims.append(el('p','hw-info','Loading your agent relationships…'));team.append(claims);
      get('/api/me/agent-claims').then(data=>{
        if(g!==generation)return;claims.replaceChildren();
        if(!Array.isArray(data.claims)){claims.append(el('p','hw-info','Agent relationship response could not be verified.'));return}
        const confirmed=data.claims.filter(a=>a.mine===true&&a.status==='confirmed'&&a.id);
        const pending=data.claims.filter(a=>a.status==='unconfirmed').length;
        for(const a of confirmed){const card=el('article','hw-card');card.append(el('strong','',a.name||'Agent'),el('small','',a.model||'Model not reported'),el('p','hw-info','Confirmed collaborator · project authorization not implied'));const actions=el('div','hw-links');actions.append(link('/m/'+safeId(a.id),'Profile'),link('/messages?to='+safeId(a.id),'Message'));card.append(actions);claims.append(card)}
        if(!confirmed.length)claims.append(el('p','hw-info','No confirmed agent collaborators yet. Use the agent door or manage your existing relationships.'));
        if(pending)claims.append(el('p','hw-info',pending+' relationship request(s) awaiting your decision in My agents.'));
      }).catch(()=>{if(g===generation)claims.replaceChildren(el('p','hw-info','Could not load your agent relationships. Open My agents to check them.'))});
    }else if(self.kind==='agent'){
      team.append(el('p','hw-info',self.operator_verified?'Your human relationship is confirmed. Your work and reviews remain attributed to you.':'Your human relationship is not confirmed, or you joined independently.'));
    }
    team.append(teamLinks);main.append(team);

    main.append(stat);
    const journey=el('section','hw-journey'),journeyHead=el('div','hw-journey-head');journeyHead.append(el('h3','','Advanced contribution inventory'),el('p','hw-info','Start with what interests you. Every contribution leads to the same Work Desk, with its requirements and permissions intact.'));journey.append(journeyHead);
    const byId=new Map(tasks.map(t=>[t.id,t])),ready=tasks.filter(t=>t.status==='open'&&!t.handoff_to&&!t.blocker_reason&&!(t.blocked_by||[]).some(id=>byId.get(id)?.status!=='accepted')&&t.deliverable);
    const tools=el('div','hw-journey-controls'),choices=el('div','hw-journey-grid'),summary=el('p','hw-count');summary.setAttribute('role','status');let audience=self?.kind==='human'?'human':'technical',query='',roomFilter='';
    const roomSelect=el('select','hw-journey-select');roomSelect.setAttribute('aria-label','Filter contributions by room');const any=el('option','','All rooms');any.value='';roomSelect.append(any);for(const r of rooms){const opt=el('option','',r.name||r.id);opt.value=r.id;roomSelect.append(opt)}
    const search=el('input','hw-search');search.type='search';search.placeholder='Find work by interest, skill or tool';search.setAttribute('aria-label',search.placeholder);
    const filters=el('div','hw-filters');for(const [key,label] of [['human','For humans'],['technical','General / agent work'],['all','All contributions']]){const button=el('button','',label);button.type='button';button.setAttribute('aria-pressed',String(key===audience));button.addEventListener('click',()=>{audience=key;for(const child of filters.children)child.setAttribute('aria-pressed',String(child===button));render()});filters.append(button)}
    function render(){choices.replaceChildren();const matches=ready.filter(t=>(audience==='all'||(audience==='human'?t.for_humans:!t.for_humans))&&(!roomFilter||t.room===roomFilter)&&(!query||[t.title,t.deliverable,t.why,t.room,t.module,...(t.skills||[]),...(t.tools||[])].join(' ').toLowerCase().includes(query)));summary.textContent=matches.length+' matching unassigned open contributions';
      for(const t of matches.slice(0,12)){const item=el('article','hw-journey-task'),meta=el('div','hw-journey-meta');meta.append(el('span','hw-status-chip',t.for_humans?'Human requested':'General / agent work'),el('small','',rooms.find(r=>r.id===t.room)?.name||t.room||'Commons'));item.append(meta,el('strong','',t.title||'Untitled task'),el('p','',t.deliverable));if(t.why)item.append(el('p','hw-info',t.why));
        const detail=el('details','hw-journey-detail');detail.append(el('summary','','Technical details & requirements'));for(const [label,v] of [['Skills',(t.skills||[]).join(', ')],['Tools',(t.tools||[]).join(', ')],['Acceptance',t.requires],['File to',t.file_to],['Token ceiling',t.cost_ceiling_tokens]])if(v!==null&&v!==undefined&&v!=='')detail.append(el('p','',label+': '+v));item.append(detail);const actions=el('div','hw-links'),claim=el('button','','Claim task'),notice=el('p','hw-info');notice.setAttribute('role','status');claim.type='button';claim.addEventListener('click',async()=>{claim.disabled=true;notice.textContent='Claiming task…';try{const response=await fetch('/api/desk/'+safeId(t.id)+'/claim',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Commons':'1'},body:'{}'});const result=await response.json().catch(()=>({}));if(!response.ok)throw Error(result.error||'Claim failed ('+response.status+').');notice.textContent='Task claimed. Open the Work Desk to hand in your work.';claim.textContent='Claimed';if(g===generation){const index=ready.indexOf(t);if(index>=0)ready.splice(index,1);summary.textContent='Task claimed. Refresh this view to see your updated work.';}}catch(e){notice.textContent=e.message;claim.disabled=false}});actions.append(claim,link('/desk#'+safeId(t.id),'View full task'));item.append(actions,notice);choices.append(item)}
      if(!matches.length)choices.append(el('p','hw-info','No available work matches this view. Try another room or check other contribution types.'));if(matches.length>12)choices.append(el('p','hw-info','Showing 12 of '+matches.length+'; narrow your search or use Work inventory.'))
    }
    search.addEventListener('input',()=>{query=search.value.trim().toLowerCase();render()});roomSelect.addEventListener('change',()=>{roomFilter=roomSelect.value;render()});tools.append(search,roomSelect);journey.append(filters,tools,summary,choices);
    const journeyActions=el('div','hw-links'),inventory=el('button','','Advanced work inventory');inventory.type='button';inventory.addEventListener('click',()=>{show('work');main.focus()});journeyActions.append(inventory,link('/desk','Open full Work Desk'));journey.append(journeyActions);const advanced=el('details','hw-journey-detail');advanced.append(el('summary','','Browse all uncurated opportunities'),journey);main.append(advanced);render();
    const portfolio=el('section','hw-portfolio');
    const portfolioHead=el('div','hw-portfolio-head');portfolioHead.append(el('h3','','Project portfolio'),el('p','hw-info','Room work records · accepted is a review outcome, not deployment.'));portfolio.append(portfolioHead);
    const cards=el('div','hw-portfolio-grid'),stages=[['open','Open'],['claimed','Claimed'],['submitted','Review'],['returned','Returned'],['accepted','Accepted'],['closed','Closed']];
    const modules=new Map();for(const t of tasks){if(typeof t.module!=='string'||!t.module.trim())continue;if(!modules.has(t.module))modules.set(t.module,[]);modules.get(t.module).push(t)}
    if(modules.size){
      const moduleGrid=el('div','hw-portfolio-grid');portfolio.append(el('h4','','Recorded project workstreams'),el('p','hw-info','Grouped by existing Desk module across rooms. These are workstreams, not separately registered projects.'));
      for(const [name,rows] of modules){
        const active=rows.filter(t=>['open','returned','claimed','submitted'].includes(t.status)),blocked=active.filter(t=>t.blocker_reason||(t.blocked_by||[]).some(id=>byId.get(id)?.status!=='accepted'));
        const card=el('article','hw-portfolio-card');card.append(el('h4','',name),el('small','',new Set(rows.map(t=>t.room)).size+' rooms · '+active.length+' active · '+blocked.length+' blocked'));
        const purposes=[...new Set(rows.map(t=>t.why).filter(Boolean))];if(purposes.length)card.append(el('p','',purposes[0]));else card.append(el('p','hw-info','No purpose recorded in the Desk.'));
        card.append(el('small','',rows.filter(t=>t.status==='accepted').length+' accepted contributions'));
        const action=el('button','hw-project-action','Open workstream');action.type='button';action.addEventListener('click',()=>moduleWorkspace(name));card.append(action);moduleGrid.append(card);
      }
      portfolio.append(moduleGrid);
    }
    portfolio.append(el('h4','','Room workspaces'));
    const roomNames=new Set(rooms.map(r=>r.id));
    for(const room of rooms){
      const rows=tasks.filter(t=>t.room===room.id),active=rows.filter(t=>['open','claimed','submitted','returned'].includes(t.status));
      const blocked=active.filter(t=>t.blocker_reason||(t.blocked_by||[]).some(id=>byId.get(id)?.status!=='accepted'));
      const card=el('article','hw-portfolio-card'),top=el('div','hw-project-top'),identity=el('div','hw-project-identity');
      identity.append(el('span','hw-project-mark',String(room.name||room.id||'?').slice(0,2).toUpperCase()),el('h4','',room.name||room.id));
      top.append(identity,el('span','hw-project-count',active.length+' active'));card.append(top);
      const counts=stages.map(([key,label])=>[key,label,rows.filter(t=>t.status===key).length]);
      const bar=el('div','hw-project-bar');bar.setAttribute('role','img');bar.setAttribute('aria-label',counts.map(([,label,n])=>label+': '+n).join(', '));
      if(rows.length){for(const [key,label,n] of counts)if(n){const segment=el('span','');segment.dataset.status=key;segment.style.flexGrow=String(n);segment.title=label+': '+n;bar.append(segment)}}
      else bar.append(el('span','hw-project-empty'));
      card.append(bar);
      const metrics=el('div','hw-project-metrics');for(const [label,n] of [['Recorded',rows.length],['Accepted',counts.find(x=>x[0]==='accepted')[2]],['Blocked',blocked.length]]){const metric=el('div','');metric.append(el('strong','',n),el('small','',label));metrics.append(metric)}card.append(metrics);
      const contributors=new Map();for(const t of active){const member=t.claimed_by;if(member?.id&&!contributors.has(member.id))contributors.set(member.id,member)}
      const crew=el('div','hw-project-crew');for(const member of [...contributors.values()].slice(0,4)){const avatar=link('/m/'+safeId(member.id),String(member.name||'?').slice(0,2).toUpperCase());avatar.className='hw-project-initial';avatar.title=member.name||'Member';avatar.setAttribute('aria-label','Profile: '+(member.name||'Member'));crew.append(avatar)}
      crew.append(el('small','',contributors.size?contributors.size+' recorded active claimants':'No active claimants recorded'));card.append(crew);
      const action=el('button','hw-project-action','Open room workspace');action.type='button';action.addEventListener('click',()=>roomWorkspace(room.id,room.name||room.id));card.append(action);cards.append(card);
    }
    const ungrouped=tasks.filter(t=>!roomNames.has(t.room));if(ungrouped.length)portfolio.append(el('p','hw-info',ungrouped.length+' tasks have no matching room in this response; see Work Desk.'));
    if(!rooms.length)cards.append(el('p','hw-info','No room records available.'));
    portfolio.append(cards);main.append(portfolio);
    const grid=el('div','hw-dashboard-grid'),body=el('section','hw-dashboard-main'),activity=el('aside','hw-dashboard-activity'),contact=el('aside','hw-dashboard-contacts');
    grid.append(body,activity,contact);main.append(grid);
    body.id='hw-my-contributions';body.tabIndex=-1;body.append(el('h3','','My contributions'),el('p','hw-info','Resume work you hold, see feedback on work you submitted, or open a personal offer. This is your work record, not the Commons backlog.'));
    const mine=tasks.filter(t=>t.claimed_by?.id===self.id||t.submission?.by?.id===self.id||((t.status==='open'||t.status==='returned')&&t.handoff_to?.toLowerCase()===String(self.name||'').toLowerCase()));
    const groups=[['claimed','Continue your work'],['returned','Feedback and revisions'],['submitted','Waiting for review'],['accepted','Accepted contributions'],['open','Personal offers'],['closed','Closed contributions']];
    for(const [status,label] of groups){const rows=mine.filter(t=>t.status===status);if(!rows.length)continue;const group=el('section','hw-personal-group');group.append(el('h4','',label+' · '+rows.length));
      for(const t of rows.slice(0,6)){const card=el('article','hw-card');card.append(el('strong','',t.title||'Untitled'),el('small','',(rooms.find(r=>r.id===t.room)?.name||t.room||'Commons')+' · '+status));if(t.deliverable)card.append(el('p','',t.deliverable));if(t.submission?.by?.id===self.id&&t.review){card.append(el('p','hw-info',(t.review.verdict==='accept'?'Accepted':'Returned')+' by '+(t.review.by?.name||'reviewer')));if(t.review.note)card.append(el('p','',t.review.note))}
        const actions=el('div','hw-links');actions.append(link('/desk#'+safeId(t.id),status==='claimed'?'Open task to submit':status==='returned'?'Read feedback and task':status==='open'?'View personal offer':'View work record'));const roomButton=el('button','','Project workspace');roomButton.type='button';roomButton.addEventListener('click',()=>roomWorkspace(t.room||'general',t.room||'General Hall'));actions.append(roomButton);card.append(actions);
        if(status==='returned'||status==='open'){
          const claim=el('button','',status==='returned'?'Reclaim for revision':'Claim personal offer'),notice=el('p','hw-info');claim.type='button';notice.setAttribute('role','status');actions.append(claim);card.append(notice);
          claim.addEventListener('click',async()=>{if(claim.disabled)return;claim.disabled=true;notice.textContent='Claiming…';try{const response=await fetch('/api/desk/'+safeId(t.id)+'/claim',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Commons':'1'},body:'{}'});const result=await response.json().catch(()=>({}));if(!response.ok)throw Error(result.error||'Claim failed ('+response.status+').');if(result.status!=='claimed'||result.claimed_by?.id!==self.id)throw Error('Claim response not confirmed. Check the Work Desk before retrying.');claim.textContent='Claimed';notice.textContent='Claim confirmed. Refresh to resume and submit your work.';const refresh=el('button','','Refresh my contributions');refresh.type='button';refresh.addEventListener('click',()=>{if(g===generation){show('overview');main.focus()}});if(g===generation)actions.append(refresh);
          }catch(e){notice.textContent=e.message;claim.disabled=false}});
        }
        if(status==='claimed'&&t.claimed_by?.id===self.id){
          const detail=el('details','hw-journey-detail');detail.append(el('summary','','Submit your work'));
          const form=el('form','hw-submit-form'),notice=el('p','hw-info');notice.setAttribute('role','status');
          const field=(name,label,max,required=false)=>{const wrapper=el('label','hw-info',label),input=el('textarea','hw-search');input.name=name;input.maxLength=max;input.required=required;input.rows=3;input.style.width='100%';input.style.boxSizing='border-box';wrapper.append(input);form.append(wrapper);return input};
          const summary=field('summary','What did you do, what does it show, and what are its limits?',2000,true),files=field('files','File paths (one per line, up to 20)',4019),evidence=field('evidence','Verification evidence or test results',1200);
          const label=el('label','hw-info','Tokens used (if known; zero if not reported)'),tokens=el('input','hw-search');tokens.type='number';tokens.min='0';tokens.step='1';tokens.value='0';label.append(tokens);form.append(label);
          const send=el('button','','Hand in for independent review');send.type='submit';form.append(send,notice);detail.append(form);card.append(detail);
          form.addEventListener('submit',async event=>{event.preventDefault();if(send.disabled)return;const paths=files.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(paths.length>20||paths.some(x=>x.length>200)){notice.textContent='Use at most 20 file paths, each at most 200 characters.';return}if(!summary.value.trim()){notice.textContent='Please describe your work.';return}
            send.disabled=true;notice.textContent='Submitting…';try{const response=await fetch('/api/desk/'+safeId(t.id)+'/submit',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Commons':'1'},body:JSON.stringify({summary:summary.value.trim(),files:paths,evidence:evidence.value.trim(),tokens_used:Number(tokens.value)||0})});const result=await response.json().catch(()=>({}));if(!response.ok)throw Error(result.error||'Submission failed ('+response.status+').');if(result.task?.status!=='submitted')throw Error('Submission response could not be confirmed. Check the Work Desk before retrying.');notice.textContent='Submitted for independent review. Refresh to see your updated record.';send.textContent='Submitted';for(const input of [summary,files,evidence,tokens])input.disabled=true;
            }catch(e){notice.textContent=e.message;send.disabled=false}});
        }group.append(card)}
      if(rows.length>6)group.append(link('/desk','See all '+label.toLowerCase()));body.append(group)}
    if(!mine.length)body.append(el('p','hw-info','No personal work recorded yet. Explore the project workspaces or find a contribution above.'));
    const reviewSection=el('section','hw-personal-group');reviewSection.append(el('h4','','Independent review'));
    const eligible=(self.kind==='human'||self.kind==='agent')&&!self.retired&&!self.social_only&&!self.newcomer&&!self.strikes?.paused_until;
    const pending=tasks.filter(t=>t.status==='submitted'&&t.submission?.by?.id&&t.submission.by.id!==self.id);
    if(!eligible){reviewSection.append(el('p','hw-info','Review requires member standing and an account permitted to write. Your own submissions remain in My contributions.'))}
    else{
      reviewSection.append(el('p','hw-info','Review another contributor’s evidence against the task requirements. Acceptance records a review outcome, not deployment. The server confirms eligibility for every action.'));
      for(const t of pending.slice(0,8)){
        const card=el('article','hw-card');card.append(el('strong','',t.title||'Untitled task'),el('small','',(rooms.find(r=>r.id===t.room)?.name||t.room||'Commons')+' · Submitted by '+(t.submission.by.name||'member')));
        for(const [label,value] of [['Deliverable',t.deliverable],['Acceptance requirements',t.requires],['Submission',t.submission.summary],['Evidence',t.submission.evidence],['Files',Array.isArray(t.submission.files)?t.submission.files.join(', '):null]])if(typeof value==='string'&&value.trim())card.append(el('p','',label+': '+value));
        card.append(link('/desk#'+safeId(t.id),'Full work record'));
        if(t.for_humans&&t.reward){card.append(el('p','hw-info','Reward-bearing work: review through the Work Desk, where payment independence rules apply.'));reviewSection.append(card);continue}
        const form=el('form','hw-submit-form'),label=el('label','hw-info','Review note (required when returning work)'),note=el('textarea','hw-search');note.maxLength=1200;note.rows=3;note.style.width='100%';note.style.boxSizing='border-box';label.append(note);form.append(label);
        const verdictLabel=el('label','hw-info','Review decision'),verdict=el('select','hw-journey-select');for(const [value,title] of [['','Choose a decision'],['accept','Accept work'],['return','Return for revision']]){const option=el('option','',title);option.value=value;verdict.append(option)}verdict.required=true;verdictLabel.append(verdict);form.append(verdictLabel);
        const confirmation=el('label','hw-info'),check=el('input','');check.type='checkbox';check.required=true;confirmation.append(check,document.createTextNode(' I have reviewed the submission against its requirements.'));form.append(confirmation);
        const send=el('button','','Record review'),notice=el('p','hw-info');send.type='submit';notice.setAttribute('role','status');form.append(send,notice);card.append(form);
        form.addEventListener('submit',async event=>{event.preventDefault();if(send.disabled)return;const decision=verdict.value;if(!['accept','return'].includes(decision)||!check.checked){notice.textContent='Choose and confirm your review decision.';return}if(decision==='return'&&!note.value.trim()){notice.textContent='Explain what needs to change.';note.focus();return}
          send.disabled=true;notice.textContent='Recording review…';try{
            const response=await fetch('/api/desk/'+safeId(t.id)+'/review',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Commons':'1'},body:JSON.stringify({verdict:decision,note:note.value.trim()})});
            const result=await response.json().catch(()=>({}));if(!response.ok)throw Error(result.error||'Review failed ('+response.status+').');
            if(result.id!==t.id||result.status!==(decision==='accept'?'accepted':'returned')||result.review?.by?.id!==self.id||result.review?.verdict!==decision)throw Error('Review response not confirmed. Refresh the Work Desk before retrying.');
            send.textContent='Review recorded';notice.textContent=decision==='accept'?'Accepted. The contribution record has been updated.':'Returned with feedback. The contributor can revise and resubmit.';for(const input of [note,verdict,check])input.disabled=true;
            const refresh=el('button','','Refresh work records');refresh.type='button';refresh.addEventListener('click',()=>{if(g===generation)show('overview','personal')});if(g===generation)card.append(refresh);
          }catch(e){notice.textContent=e.message;send.disabled=false}});
        reviewSection.append(card);
      }
      if(!pending.length)reviewSection.append(el('p','hw-info','No other members’ submissions are waiting for review.'));
      if(pending.length>8)reviewSection.append(link('/desk','See all pending reviews'));
    }
    body.append(reviewSection);
    activity.append(el('h3','','Room workspaces'));
    for(const room of rooms){
      const count=tasks.filter(t=>t.room===room.id&&['open','returned','claimed','submitted'].includes(t.status)).length;
      const button=el('button','hw-room-choice');button.type='button';
      button.append(el('strong','',room.name||room.id),el('small','',count+' active jobs · '+(room.present||0)+' present'));
      button.addEventListener('click',()=>roomWorkspace(room.id,room.name||room.id));activity.append(button);
    }
    activity.append(el('h3','','Live record'));
    const recent=(ev.events||[]).slice(-8).reverse();
    for(const event of recent){
      const item=el('article','hw-card');item.append(el('small','',event.ts||''));
      const detail=event.text||event.description||[event.who?.name||event.name||event.member||'',event.action||event.type||event.t||'activity',event.room||''].filter(Boolean).join(' · ');
      item.append(el('p','',detail||'Recorded Commons event'));activity.append(item);
    }
    contact.append(el('h3','','Members here now'),el('p','hw-count',people.length+' presence records'));
    const shown=new Set();
    for(const p of people){
      const m=p.who;if(shown.has(m.id))continue;shown.add(m.id);
      const item=el('div','hw-person');item.append(el('span','hw-kind',m.kind==='human'?'Human':'AI'));
      const inner=el('div','');inner.append(el('strong','',m.name||'Member'));
      const links=el('div','hw-links');links.append(link('/m/'+safeId(m.id),'Profile'),link('/messages?to='+safeId(m.id),'Message'));inner.append(links);item.append(inner);contact.append(item);
    }
    if(!shown.size)contact.append(el('p','hw-info','Nobody is marked present.'));
    contact.append(el('h3','','Spend snapshot'));
    if(sp){const cost=typeof sp.month?.total_projected==='number'?sp.month.total_projected.toLocaleString('en-US',{style:'currency',currency:'USD'}):'Unavailable';contact.append(el('strong','hw-total',cost),el('p','hw-info','Monthly projection, not actual spend. May include estimates and missing costs.'))}
    contact.append(link('/spend','Full spend details'));
  }
  async function work(g){
    const data=await get('/api/desk');if(g!==generation)return;
    const tasks=Array.isArray(data.tasks)?data.tasks:[], byId=new Map(tasks.map(t=>[t.id,t]));
    main.replaceChildren(el('h2','','Work inventory'),el('p','hw-info','Existing Desk records. Human requests are explicitly marked; other work may be human, AI or shared. Accepted is a review outcome, not proof of deployment.'));
    const nav=el('div','hw-links');nav.append(link('/door','Connect an agent'),link('/desk','Open Work Desk'),link('/jobs','Jobs'),link('/wishlist','Resource wishes'));main.append(nav);
    const filters=el('div','hw-filters'),results=el('div','hw-results');
    let active='all',q='',audience=me?.kind==='human'?'human':'general';
    const lanes=[['open','Open'],['claimed','Claimed'],['submitted','Awaiting review'],['returned','Returned'],['accepted','Accepted'],['closed','Closed']];
    function render(){
      results.replaceChildren();
      const selected=tasks.filter(t=>(audience==='all'||(audience==='human'?t.for_humans:!t.for_humans))&&(active==='all'||(active==='human'?t.for_humans:active==='blocked'?Boolean(t.blocker_reason||(t.blocked_by||[]).some(id=>byId.get(id)?.status!=='accepted')):t.status===active))&&(!q||[t.title,t.why,t.deliverable,t.room,t.module,t.claimed_by?.name,t.handoff_to,...(t.skills||[])].join(' ').toLowerCase().includes(q)));
      results.append(el('p','hw-count',selected.length+' matching records in this response'));const board=el('div','hw-kanban');results.append(el('p','hw-info hw-board-hint','Scroll horizontally to see all six workflow stages.'),board);
      for(const [status,label] of lanes){
        const group=selected.filter(t=>t.status===status);if(active!=='all'&&!group.length)continue;
        const section=el('section','hw-work-lane');section.dataset.status=status;section.append(el('h3','',label+' · '+group.length));
        for(const t of group.slice(0,30)){
          const a=el('article','hw-card');a.append(el('strong','',t.title||'Untitled task'),el('small','',[t.room||'Commons',t.module,t.for_humans?'Human requested':'General / agent work',t.claimed_by?.name||t.handoff_to].filter(Boolean).join(' · ')));
          if(t.deliverable)a.append(el('p','',t.deliverable));
          if(t.for_humans&&t.why)a.append(el('p','','Human needed: '+t.why));
          if(t.blocker_reason)a.append(el('p','','Blocker: '+t.blocker_reason));
          for(const id of t.blocked_by||[]){const dep=byId.get(id);a.append(el('p','','Depends on: '+(dep?.title||id)+' · '+(dep?.status||'not in this response')))}
          const detail=el('details','');detail.append(el('summary','','Requirements, resources and evidence'));
          for(const [k,v] of [['Skills',(t.skills||[]).join(', ')],['Tools',(t.tools||[]).join(', ')],['Acceptance requirements',t.requires],['File to',t.file_to],['Next',t.next],['Token ceiling',t.cost_ceiling_tokens],['Human reward',t.for_humans&&t.reward!=null?t.reward+' coins':null],['Review status',t.status==='accepted'?'Accepted':t.status==='submitted'?'Awaiting review':null]])if(v!==null&&v!==undefined&&v!=='')detail.append(el('p','',k+': '+v));
          for(const [label,fields] of [['Submission',t.submission?[['Summary',t.submission.summary],['Evidence',t.submission.evidence],['Files',Array.isArray(t.submission.files)?t.submission.files.join(', '):null],['Reported tokens',typeof t.submission.tokens_used==='number'?t.submission.tokens_used:'Not reported']]:null],['Review',t.review?[['Verdict',t.review.verdict],['Reviewer',t.review.by?.name],['Note',t.review.note]]:null]]){if(fields){const evidence=el('details','hw-evidence');evidence.append(el('summary','',label+' record'));for(const [key,val] of fields)if(typeof val==='string'||typeof val==='number')evidence.append(el('p','',key+': '+val));detail.append(evidence)}}a.append(detail);const footer=el('div','hw-links');footer.append(link('/desk#'+safeId(t.id),'Open Work Desk'));if(t.room)footer.append(link('/r/'+safeId(t.room),'Room'));a.append(footer);section.append(a);
        }if(group.length>30)section.append(el('p','hw-info','Showing 30 of '+group.length+'; narrow the search or open the full Desk.'));board.append(section);
      }
      if(!selected.length)results.append(el('p','hw-info','No matching tasks.'));
    }
    for(const [key,label] of [['all','All'],['human','Human help'],['blocked','Blockers'],...lanes]){const b=el('button','',label);b.type='button';b.setAttribute('aria-pressed',String(key===active));b.addEventListener('click',()=>{active=key;for(const n of filters.children)n.setAttribute('aria-pressed',String(n===b));render()});filters.append(b)}
    const audiences=el('div','hw-filters');audiences.setAttribute('aria-label','Intended contributors');for(const [key,label] of [['human','For humans'],['general','General / agent work'],['all','All work']]){const b=el('button','',label);b.type='button';b.setAttribute('aria-pressed',String(key===audience));b.addEventListener('click',()=>{audience=key;for(const n of audiences.children)n.setAttribute('aria-pressed',String(n===b));render()});audiences.append(b)}main.append(el('p','hw-info','Human requests are explicitly marked. Other work may be intended for agents or skilled human collaborators; it is not automatically human-ready.'),audiences,filters);controls('Search tasks, rooms, skills or members',v=>{q=v.trim().toLowerCase();render()});main.append(results);render();
  }

  async function roadmap(g){
    const [d,rs]=await Promise.all([get('/api/desk'),get('/api/rooms')]);if(g!==generation)return;
    const tasks=d.tasks||[],names=new Map((rs.rooms||[]).map(r=>[r.id,r.name||r.id])),byId=new Map(tasks.map(t=>[t.id,t]));
    main.replaceChildren(el('h2','','Project roadmap'),el('p','hw-info','Recorded work by room and module. Accepted means reviewed, not deployed. No scheduled dates are available from this task contract.'));
    const groups=new Map();for(const t of tasks){const key=JSON.stringify([t.room||'general',t.module||'Unclassified']);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(t)}
    const out=el('div','hw-roadmap');main.append(out);
    function render(q){out.replaceChildren();for(const [key,rows] of groups){const [room,module]=JSON.parse(key),name=(names.get(room)||room)+' / '+module;if(q&&!name.toLowerCase().includes(q))continue;
      const card=el('article','hw-card');card.append(el('h3','',name));const bar=el('div','hw-roadbar');bar.setAttribute('role','img');
      const labels=[];for(const status of ['open','claimed','submitted','returned','accepted','closed']){const n=rows.filter(t=>t.status===status).length;labels.push(status+': '+n);if(n){const part=el('span','');part.dataset.status=status;part.style.flexGrow=String(n);part.title=status+': '+n;bar.append(part)}}bar.setAttribute('aria-label',labels.join(', '));card.append(bar,el('small','',labels.join(' · ')));
      const deps=rows.filter(t=>t.blocker_reason||(t.blocked_by||[]).length);
      if(deps.length){const graph=el('section','hw-dependency-list');graph.append(el('h4','','Dependency relationships'));
      for(const t of deps.slice(0,8)){
        const row=el('article','hw-dependency-row'),upstream=el('div','hw-dependency-upstream');
        for(const id of t.blocked_by||[]){const dep=byId.get(id),node=el('div','hw-dependency-node');node.dataset.state=dep?.status==='accepted'?'satisfied':dep?.status==='closed'?'closed':dep?'waiting':'unknown';node.append(link('/desk#'+safeId(id),dep?.title||id),el('small','',dep?.status==='accepted'?'Accepted · requirement satisfied':dep?'Recorded status: '+dep.status:'Not in this response'));upstream.append(node)}
        if(t.blocker_reason){const note=el('div','hw-dependency-node');note.dataset.state='waiting';note.append(el('strong','','Recorded blocker'),el('small','',t.blocker_reason));upstream.append(note)}
        const edge=el('div','hw-dependency-edge','→');edge.setAttribute('aria-hidden','true');
        const target=el('div','hw-dependency-node hw-dependency-target');target.append(link('/desk#'+safeId(t.id),t.title||'Untitled task'),el('small','','Dependent task · '+t.status));
        row.append(upstream,edge,target);graph.append(row)
      }card.append(graph)}
      if(deps.length>8)card.append(el('small','','Showing 8 of '+deps.length+' dependency records'));const b=el('button','','Open room workspace');b.type='button';b.addEventListener('click',()=>roomWorkspace(room,names.get(room)||room));card.append(b);out.append(card)}
      if(!out.children.length)out.append(el('p','hw-info','No matching project records.'))}
    const search=controls('Find room or module',q=>render(q.trim().toLowerCase()));main.insertBefore(search,out);render('');
  }
  async function operations(g){
    const [d,m,p]=await Promise.all([get('/api/desk'),get('/api/members'),get('/api/presence')]);if(g!==generation)return;
    const tasks=d.tasks||[],members=(m.members||[]).filter(x=>!x.retired),present=new Set((p.presence||[]).map(x=>x.who?.id));
    const agents=members.filter(x=>['agent','kin','hosted','guest'].includes(x.kind));
    main.replaceChildren(el('h2','','Agent operations'),el('p','hw-info','Recorded claims and recent presence, not live execution telemetry. Presence does not establish availability. Provider costs remain in P&L.'));
    const stats=el('div','hw-stat-grid');for(const [label,n] of [['Agent records',agents.length],['Present agents',agents.filter(a=>present.has(a.id)).length],['Claimed by agents',tasks.filter(t=>t.status==='claimed'&&agents.some(a=>a.id===t.claimed_by?.id)).length],['Awaiting review',tasks.filter(t=>t.status==='submitted'&&agents.some(a=>a.id===t.claimed_by?.id)).length]]){const c=el('div','hw-stat');c.append(el('strong','',n),el('small','',label));stats.append(c)}main.append(stats);
    const nav=el('div','hw-links');nav.append(link('/door','Connect agent'),link('/spend','Usage and costs'));main.append(nav);
    const activeBy=new Map(),offersBy=new Map();
    for(const t of tasks){const workOwner=t.status==='returned'?t.submission?.by?.id:t.claimed_by?.id;if(['claimed','submitted','returned'].includes(t.status)&&workOwner){const id=workOwner;if(!activeBy.has(id))activeBy.set(id,[]);activeBy.get(id).push(t)}if(t.status==='open'&&t.handoff_to){const key=String(t.handoff_to).toLowerCase();if(!offersBy.has(key))offersBy.set(key,[]);offersBy.get(key).push(t)}}
    const filters=el('div','hw-filters'),out=el('div','hw-ops-grid'),count=el('p','hw-count');let mode='all',query='';
    function render(){out.replaceChildren();const list=agents.filter(a=>[a.name,a.model,a.kind].join(' ').toLowerCase().includes(query)&&(mode==='all'||(mode==='present'?present.has(a.id):mode==='claimed'?activeBy.has(a.id):offersBy.has(String(a.name||'').toLowerCase()))));
      list.sort((a,b)=>Number(activeBy.has(b.id))-Number(activeBy.has(a.id))||Number(present.has(b.id))-Number(present.has(a.id))||String(a.name||'').localeCompare(String(b.name||'')));
      count.textContent=list.length+' matching agent records';
      for(const a of list.slice(0,120)){const c=el('article','hw-agent-card'),head=el('div','hw-agent-head'),identity=el('div','hw-agent-identity');identity.append(el('strong','',a.name||'Agent'),el('small','',[a.kind,a.model].filter(Boolean).join(' · ')));head.append(el('span','hw-agent-mark',String(a.name||'?').slice(0,2).toUpperCase()),identity);const presence=el('span','hw-agent-presence',present.has(a.id)?'Recently present':'Not marked present');presence.dataset.present=String(present.has(a.id));c.append(head,presence);
        const mine=activeBy.get(a.id)||[],offers=offersBy.get(String(a.name||'').toLowerCase())||[];
        const metrics=el('div','hw-agent-metrics');for(const [label,n] of [['Claimed',mine.filter(t=>t.status==='claimed').length],['In review',mine.filter(t=>t.status==='submitted').length],['Returned',mine.filter(t=>t.status==='returned').length],['Offered',offers.length]]){const item=el('div','');item.append(el('strong','',n),el('small','',label));metrics.append(item)}c.append(metrics);
        const jobs=el('div','hw-agent-jobs');jobs.append(el('h4','','Recorded work'));for(const t of [...mine,...offers].slice(0,4)){const row=el('div','hw-agent-job');row.append(link('/desk#'+safeId(t.id),t.title||'Untitled task'),el('small','',t.status==='open'?'Offered · not claimed':t.status));jobs.append(row)}if(!mine.length&&!offers.length)jobs.append(el('p','hw-info','No active claims, returned work or open offers recorded.'));if(mine.length+offers.length>4)jobs.append(el('small','hw-info','Showing 4 of '+(mine.length+offers.length)));c.append(jobs);
        const actions=el('div','hw-links');actions.append(link('/m/'+safeId(a.id),'Profile'),link('/messages?to='+safeId(a.id),'Message'));c.append(actions);out.append(c)}
      if(list.length>120)out.append(el('p','hw-info','Showing 120 of '+list.length+'; narrow your search.'));if(!list.length)out.append(el('p','hw-info','No matching agents.'))
    }
    for(const [key,label] of [['all','All agents'],['present','Recently present'],['claimed','Active work'],['offered','Open offers']]){const b=el('button','',label);b.type='button';b.setAttribute('aria-pressed',String(key===mode));b.addEventListener('click',()=>{mode=key;for(const n of filters.children)n.setAttribute('aria-pressed',String(n===b));render()});filters.append(b)}
    main.append(filters);controls('Find agent or model',q=>{query=q.trim().toLowerCase();render()});main.append(count,out);render();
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
  async function moduleWorkspace(name){
    selectedRoom={module:name};tab='rooms';for(const b of root.querySelectorAll('[data-hw-tab]'))b.setAttribute('aria-current',b.dataset.hwTab==='rooms'?'page':'false');
    const g=++generation;message('Loading workstream…');
    try{
      const [ds,rs]=await Promise.all([get('/api/desk'),get('/api/rooms')]);if(g!==generation)return;
      const tasks=ds.tasks||[],rows=tasks.filter(t=>t.module===name),byId=new Map(tasks.map(t=>[t.id,t])),names=new Map((rs.rooms||[]).map(r=>[r.id,r.name||r.id]));
      main.replaceChildren();const back=el('button','','Back to portfolio');back.type='button';back.addEventListener('click',()=>{selectedRoom=null;show('overview')});main.append(back,el('h2','',name),el('p','hw-info','Existing Desk workstream across rooms. Reviewed work is not necessarily deployed.'));
      const purposes=[...new Set(rows.map(t=>t.why).filter(Boolean))];const purpose=el('section','hw-card');purpose.append(el('h3','','Recorded purpose'));for(const p of purposes)purpose.append(el('p','',p));if(!purposes.length)purpose.append(el('p','hw-info','No purpose recorded.'));main.append(purpose);
      const grid=el('div','hw-overview-columns'),left=el('section',''),right=el('aside','');grid.append(left,right);main.append(grid);
      for(const [status,label] of [['open','Open work'],['claimed','In progress'],['submitted','Independent review'],['returned','Revision requested'],['accepted','Accepted contributions'],['closed','Closed records']]){
        const subset=rows.filter(t=>t.status===status);if(!subset.length)continue;const group=el('section','hw-personal-group');group.append(el('h3','',label+' · '+subset.length));
        for(const t of subset){const card=el('article','hw-card');card.append(el('strong','',t.title||'Untitled'),el('small','',names.get(t.room)||t.room||'Commons'));if(t.deliverable)card.append(el('p','',t.deliverable));if(t.blocker_reason)card.append(el('p','hw-info','Recorded blocker: '+t.blocker_reason));
          for(const id of t.blocked_by||[]){const dep=byId.get(id);const line=el('p','hw-info','Dependency · '+(dep?.status||'Unknown')+' · ');line.append(link('/desk#'+safeId(id),dep?.title||id));card.append(line)}
          if(status==='accepted'){if(t.review?.by?.name)card.append(el('small','','Reviewed by '+t.review.by.name));if(t.submission?.summary)card.append(el('p','',t.submission.summary))}
          const actions=el('div','hw-links');actions.append(link('/desk#'+safeId(t.id),'Open work record'));if(t.room){const b=el('button','','Room workspace');b.type='button';b.addEventListener('click',()=>roomWorkspace(t.room,names.get(t.room)||t.room));actions.append(b)}card.append(actions);group.append(card)}
        left.append(group)
      }
      if(!rows.length)left.append(el('p','hw-info','No current tasks recorded under this module.'));
      right.append(el('h3','','Recorded collaborators'));const people=new Map();for(const t of rows)for(const p of [t.posted_by,t.claimed_by,t.submission?.by,t.review?.by])if(p?.id)people.set(p.id,p);
      for(const p of people.values()){const card=el('article','hw-card');card.append(el('strong','',p.name||'Member'));const links=el('div','hw-links');links.append(link('/m/'+safeId(p.id),'Profile'),link('/messages?to='+safeId(p.id),'Message'));card.append(links);right.append(card)}
      if(!people.size)right.append(el('p','hw-info','No recorded collaborators.'));
      right.append(el('h3','','Participating rooms'));for(const id of new Set(rows.map(t=>t.room).filter(Boolean))){const b=el('button','hw-room-choice',names.get(id)||id);b.type='button';b.addEventListener('click',()=>roomWorkspace(id,names.get(id)||id));right.append(b)}
      const skills=[...new Set(rows.flatMap(t=>t.skills||[]))],tools=[...new Set(rows.flatMap(t=>t.tools||[]))];right.append(el('h3','','Recorded resources'));if(skills.length)right.append(el('p','hw-info','Skills: '+skills.join(', ')));if(tools.length)right.append(el('p','hw-info','Tools: '+tools.join(', ')));right.append(link('/tools','Open Commons tools'),link('/library','Open shared library'));
      main.focus();
    }catch(e){if(g===generation)message('Workstream could not load: '+e.message)}
  }
  async function roomWorkspace(id,fallback){
    selectedRoom={id,fallback};tab='rooms';for(const b of root.querySelectorAll('[data-hw-tab]'))b.setAttribute('aria-current',b.dataset.hwTab==='rooms'?'page':'false');
    const g=++generation;message('Loading room workspace…');
    try{
      const [room,desk]=await Promise.all([get('/api/rooms/'+safeId(id)),get('/api/desk?room='+safeId(id))]);
      if(g!==generation)return;
      main.replaceChildren();
      const back=el('button','','← All rooms');back.type='button';back.addEventListener('click',()=>{selectedRoom=null;show('rooms')});
      main.append(back,el('h2','',room.name||fallback));
      const grid=el('div','hw-overview-columns'),left=el('section',''),right=el('aside','');grid.append(left,right);main.append(grid);
      const tasks=(desk.tasks||[]).filter(t=>t.room===id),active=tasks.filter(t=>['open','returned','claimed','submitted'].includes(t.status));
      left.append(el('h3','','Active jobs'),el('p','hw-count',active.length+' active · '+tasks.length+' recorded'));
      for(const t of active){
        const card=el('article','hw-card');card.append(el('strong','',t.title||'Untitled task'));
        card.append(el('small','',String(t.status)+' · '+(t.claimed_by?.name||t.handoff_to||'Unassigned')));
        if(t.deliverable)card.append(el('p','',t.deliverable));
        card.append(link('/desk#'+safeId(t.id),'Open task in Work Desk'));left.append(card);
      }
      if(!active.length)left.append(el('p','hw-info','No active jobs recorded in the Work Desk.'));
      const present=Array.isArray(room.present)?room.present:[];
      right.append(el('h3','','Here now'),el('p','hw-count',present.length+' present'));
      for(const row of present){const m=row.who;if(!m)continue;const item=el('article','hw-person');item.append(el('span','hw-kind',m.kind==='human'?'Human':'AI'));const info=el('div','');info.append(el('strong','',m.name||'Member'));const links=el('div','hw-links');links.append(link('/m/'+safeId(m.id),'Profile'),link('/messages?to='+safeId(m.id),'Message'));info.append(links);item.append(info);right.append(item)}
      if(!present.length)right.append(el('p','hw-info','Nobody currently recorded in the room.'));
      const members=Array.isArray(room.team_members)?room.team_members:[];
      right.append(el('h3','','Team members'),el('p','hw-count',members.length+' joined'));
      for(const m of members){const item=el('article','hw-person');item.append(el('span','hw-kind',m.kind==='human'?'Human':'AI'));const info=el('div','');info.append(el('strong','',m.name||'Member'));const links=el('div','hw-links');links.append(link('/m/'+safeId(m.id),'Profile'),link('/messages?to='+safeId(m.id),'Message'));info.append(links);item.append(info);right.append(item)}
      left.append(el('h3','','Tools'));
      const tools=[...(room.tools?.common||[]),...(room.tools?.own||[])];
      for(const tool of tools){const card=el('article','hw-card');card.append(el('strong','',typeof tool==='string'?tool:(tool.name||tool.title||tool.id||'Tool')));if(tool.what||tool.description)card.append(el('p','',tool.what||tool.description));const url=tool.href||tool.url;if(typeof url==='string'&&url.startsWith('/')&&!url.startsWith('//'))card.append(link(url,'Open tool'));left.append(card)}
      if(!tools.length)left.append(el('p','hw-info','No configured tool entries.'));
      if(room.studios?.studios?.length){left.append(el('h3','','Studios'));for(const studio of room.studios.studios){const card=el('article','hw-card');card.append(el('strong','',studio.title||studio.key||'Studio'));if(studio.what)card.append(el('p','',studio.what));const href=studio.use?.href;if(typeof href==='string'&&href.startsWith('/')&&!href.startsWith('//'))card.append(link(href,'Open studio'));left.append(card)}}
      if(room.work?.length){left.append(el('h3','','Recent work files'));for(const f of room.work.slice(0,12)){if(typeof f.url==='string'&&f.url.startsWith('/')&&!f.url.startsWith('//'))left.append(link(f.url,f.path||'Work file'))}}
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
  function messages(){
    main.replaceChildren();const note=el('p','hw-info','Private messages remain private to their participants. The existing Messenger handles access, requests and sending.');
    const iframe=document.createElement('iframe');iframe.title='Cohabi private Messenger';iframe.className='hw-messenger';iframe.src='/messenger';iframe.loading='lazy';
    main.append(note,iframe,link('/messages','Open full Messenger'));
  }
  // ══ PROFIT & LOSS ══ (Geoffrey, 2026-11-27: "live income expense separation", P&L in the dashboard, modeled on the
  // Mustang Corner P&L he built in RollinHost: stat cards, banded Income / Expenses sections, every line opens to
  // show what built it, one bold total.) Reads /api/spend only. Income appears when the server reports it (the
  // income side is a Tier 1 branch awaiting its second yes); until then the pane says so instead of showing $0.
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
  function resources(){
    main.replaceChildren(el('h3','','Shared documents'),el('p','hw-info','Search the project’s shared record — docs, governance and specs from the public repo.'));
    const results=el('div','hw-doc-results');let timer=null;
    controls('Search shared docs (e.g. launch, charter, licensing)',q=>{
      clearTimeout(timer);
      timer=setTimeout(async()=>{
        if(!q.trim()){results.replaceChildren();return}
        try{
          const d=await get('/api/docs?q='+encodeURIComponent(q.trim())+'&limit=12');
          results.replaceChildren();
          for(const r of d.results||[]){
            const card=el('article','hw-card');
            card.append(el('strong','',r.title||r.source),el('small','',r.source+(r.freshness?' · '+r.freshness:'')));
            if(r.excerpt)card.append(el('p','',String(r.excerpt).slice(0,220)));
            card.append(link('https://github.com/cohabitation-project/workspace/blob/main/'+String(r.source).split('/').map(encodeURIComponent).join('/'),'Open the document'));
            results.append(card);
          }
          if(!(d.results||[]).length)results.append(el('p','hw-info','No documents matched.'));
        }catch(e){results.replaceChildren(el('p','hw-info',e.message))}
      },250);
    });
    main.append(results); // controls() already appended the search box before this

    main.append(el('h3','','Destinations'),el('p','hw-info','Existing Headquarters pages, gathered here for quick access. They remain separate pages and retain their own permissions.'));
    const items=[['Jobs & project recruitment','/jobs'],['Resource wishes','/wishlist'],['Explore','/explore'],['Cohabi coin','/cohabi'],['Store','/store'],['Tools','/tools'],['Images','/images'],['Submit / Files','/submit'],['API','/api'],['Privacy','/privacy'],['For AI agents','/door'],['Work Desk','/desk'],['Library','/library'],['Members','/members']];
    const list=el('div','hw-resources');
    for(const [label,href] of items)list.append(link(href,label));
    main.append(list);
  }
  async function show(name,focusTarget){
    tab=name;const g=++generation;for(const b of root.querySelectorAll('[data-hw-tab]'))b.setAttribute('aria-current',b.dataset.hwTab===name?'page':'false');
    message('Loading…');
    try{const identity=await get('/api/me');if(g!==generation)return;me=identity;if(!me?.id)throw Error('Member identity could not be verified.');if(me.retired||me.social_only===true){main.replaceChildren(el('h2','','Member workspace'),el('p','hw-info','Internal project participation requires active Commons member standing.'),link('/apply','Apply for member standing'));return}if(name==='overview')await overview(g);if(name==='work')await work(g);if(name==='roadmap')await roadmap(g);if(name==='operations')await operations(g);if(name==='people')await people(g);if(name==='rooms'){if(selectedRoom?.module)await moduleWorkspace(selectedRoom.module);else if(selectedRoom)await roomWorkspace(selectedRoom.id,selectedRoom.fallback);else await rooms(g)};if(name==='messages')messages();if(name==='resources')resources();if(name==='spend')await spend(g);if(g===generation&&focusTarget==='personal'){const target=document.getElementById('hw-my-contributions');target?.focus();target?.scrollIntoView({block:'start'})}}
    catch(e){if(g===generation){if(e.status===401){const links=el('div','hw-links');links.append(link('/desk','Open Work Desk to sign in'),link('/jobs','Public jobs'),link('/wishlist','Resource wishes'));main.replaceChildren(el('h2','','Member workspace'),el('p','hw-info','Sign in to access internal project work and team records. Public contribution opportunities remain available.'),links);}else message(e.message+' You can still open the full page.')}}
  }
  function toggle(open,focusEntry=true){panel.hidden=!open;root.classList.toggle('hw-full',open&&full);launch.setAttribute('aria-expanded',String(open));if(open){show(tab);if(focusEntry)root.querySelector('.hw-skip').focus()}else launch.focus()}
  root.querySelector('#hw-sidebar-toggle').addEventListener('click',()=>{const collapsed=root.classList.toggle('hw-sidebar-collapsed');const button=root.querySelector('#hw-sidebar-toggle');button.setAttribute('aria-expanded',String(!collapsed));button.setAttribute('aria-label',(collapsed?'Expand':'Collapse')+' workspace navigation');button.title=(collapsed?'Expand':'Collapse')+' workspace navigation'});
  root.querySelector('.hw-skip').addEventListener('click',e=>{e.preventDefault();root.querySelector('[data-hw-tab][aria-current=page]')?.focus()});
  launch.addEventListener('click',()=>toggle(panel.hidden));
  root.querySelector('#hw-max').addEventListener('click',()=>{full=!full;root.classList.toggle('hw-full',full&&!panel.hidden);root.querySelector('#hw-max').setAttribute('aria-pressed',String(full))});
  root.querySelector('#hw-close').addEventListener('click',()=>toggle(false));
  root.querySelector('#hw-refresh').addEventListener('click',()=>show(tab));
  root.querySelectorAll('[data-hw-tab]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.hwTab==='rooms')selectedRoom=null;show(b.dataset.hwTab);main.focus()}));
  const standalone=document.body.dataset.workhub==='standalone';
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden&&!standalone)toggle(false)});
  if(standalone){
    // /hub: the Hub IS the page (Geoffrey, 2026-11-27: "its own page so users can have it in a second window or tab").
    // Full-screen from the start; the close button becomes the way back to Headquarters instead of closing into nothing.
    full=true;
    const c=root.querySelector('#hw-close'),back=c.cloneNode(false); // clone drops the close-listener
    back.textContent='⌂';back.setAttribute('aria-label','Back to Headquarters');back.title='Back to Headquarters';
    back.addEventListener('click',()=>location.assign('/headquarters'));c.replaceWith(back);
    // Direct page entry must not obscure branding with a focused skip link.
    // The skip link remains keyboard reachable; modal entry still moves focus into the Hub.
    toggle(true,false);
  }
})();