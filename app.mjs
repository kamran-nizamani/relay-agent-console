import {agents,fixture,dollars,totals,decide,filterRuns,budgetPercent,parseRunLog,MAX_IMPORT_BYTES} from './engine.mjs';
const $=s=>document.querySelector(s);
const views={Overview:'◫',Agents:'◇',Runs:'≡',Approvals:'◎',Budgets:'▥',Board:'▦',Chat:'✧'};
const colors={Mint:'#42efb0',Violet:'#a892ff',Amber:'#f5c87a',Ice:'#64c9fb'};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};
let runs=fixture.map(r=>({...r}));
for(const [id,status] of Object.entries(read('relay-decisions',{}))) runs=decide(runs,id,status);
let accent=read('relay-accent','Mint'),cap=read('relay-cap',2000),query='',selected='all',reply='',imported=false,logMessage='';
let importRequest=0,stagedLog=null,renderedPage=null;
const card=(html)=>'<article class="card">'+html+'</article>';
const ring=(n)=>'<div class="ring" style="--fill:'+Math.min(Math.max(n,0),100)+'%"><b>'+n+'%</b></div>';
const chart='<svg class="chart" viewBox="0 0 400 130" preserveAspectRatio="none" role="img" aria-label="Illustrative sample activity curve"><defs><linearGradient id="fade" x2="0" y2="100%"><stop stop-color="var(--accent)" stop-opacity=".35"/><stop offset="1" stop-color="var(--accent)" stop-opacity=".02"/></linearGradient></defs><path d="M0 110 C40 115 45 67 85 77 S135 111 170 62 S220 87 255 53 S320 88 355 43 S375 44 400 13 V130 H0Z" fill="url(#fade)"/><path class="trace" d="M0 110 C40 115 45 67 85 77 S135 111 170 62 S220 87 255 53 S320 88 355 43 S375 44 400 13" fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>';
const row=(r,actions='')=>'<div class="row"><div><strong>'+esc(r.title)+'</strong><br><small>'+esc(r.id)+' · '+esc(r.agent)+' · '+r.tokens.toLocaleString()+' tokens</small></div><div class="actions"><span class="badge">'+esc(r.status)+'</span>'+actions+'</div></div>';
const current=()=>Object.keys(views).find(k=>k.toLowerCase()===location.hash.slice(1))??'Overview';
function theme(){
 if(!Object.hasOwn(colors,accent)) accent='Mint';
 document.documentElement.style.setProperty('--accent',colors[accent]);
 $('#themes').innerHTML=Object.entries(colors).map(([name,c])=>'<button class="swatch" data-color="'+name+'" aria-label="'+name+' accent" aria-pressed="'+(accent===name)+'"><i style="--dot:'+c+'"></i></button>').join('');
}
function stageLog(value){
 stagedLog=value;
 const banner=$('#import-ready');
 banner.hidden=!value;
 banner.textContent=value?'Run log ready. Return to Runs to apply it; the displayed data has not changed.':'';
}
function applyRunLog(validated){
 runs=validated; imported=true; reply='';
 logMessage=validated.length+' runs imported locally. Nothing was uploaded.';
 stageLog(null);
 $('#notice').textContent=logMessage;
}
function render(){
 const page=current();
 if(page==='Runs' && stagedLog){const validated=stagedLog;query='';selected='all';applyRunLog(validated);}
 const t=totals(runs),p=budgetPercent(t.cents,cap);
 $('#crumb').textContent=page;
 $('#nav').innerHTML=Object.entries(views).map(([name,icon])=>'<button data-page="'+name+'" '+(page===name?'aria-current="page"':'')+'><span aria-hidden="true">'+icon+'</span>'+name+'</button>').join('');
 let content,subtitle;
 if(page==='Overview'){
  subtitle=imported?'Review recorded activity and spend from this run log.':'Explore sample agent activity and spend.';
  const agentMetric=imported
   ? ['Agents in this log',new Set(runs.map(r=>r.agent)).size]
   : ['Sample agents marked running',agents.filter(a=>a.state==='Running').length];
  content='<div class="stack"><div class="grid">'+[agentMetric,['Total tokens',t.tokens.toLocaleString()],['Recorded spend',dollars(t.cents)],['Pending reviews',t.pending]].map(([l,n])=>card('<div class="micro">'+l+'</div><strong class="metric">'+n+'</strong>')).join('')+'</div><div class="grid two">'+card('<h2>Activity pulse</h2><div class="micro">Sample trend</div>'+chart)+card('<h2>Budget used</h2>'+ring(p)+'<div class="muted">'+dollars(t.cents)+' of '+dollars(cap)+'</div>')+'</div>'+card('<h2>Recent runs</h2>'+runs.slice(0,3).map(r=>row(r)).join(''))+'</div>';
 }else if(page==='Agents'){
  subtitle='Four sample agents, with status and per-agent totals.';
  content='<div class="grid">'+agents.map(a=>{const x=totals(runs.filter(r=>r.agent===a.id));return card('<div class="avatar" style="color:'+a.color+'">◈</div><h2>'+a.name+'</h2><p class="muted">'+a.role+'</p><span class="badge">'+a.state+'</span><p>'+x.tokens.toLocaleString()+' tokens · '+dollars(x.cents)+'</p><button class="btn" data-agent="'+a.id+'">View runs</button>')}).join('')+'</div>';
 }else if(page==='Runs'){
  subtitle='Search by title, run ID or status; filter by agent. Import a sanitized run log to replace the sample data in this tab.';
  content=card('<form id="run-import" class="actions"><label>Run log JSON <input type="file" name="file" accept=".json,application/json" required></label><button class="btn">Import locally</button><button class="btn" type="button" data-reset-log="yes">Reset sample</button></form><p class="muted" id="import-result" role="status">'+esc(logMessage)+'</p><div class="actions"><input id="query" value="'+esc(query)+'" placeholder="Search runs" aria-label="Search runs"><select id="agent-filter" aria-label="Agent filter"><option value="all">All agents</option>'+agents.map(a=>'<option value="'+a.id+'" '+(selected===a.id?'selected':'')+'>'+a.name+'</option>').join('')+'</select></div><div id="results"></div>');
 }else if(page==='Approvals'){
  subtitle=imported?'Review imported requests. Decisions are temporary in this tab.':'Review sample requests. Decisions are saved only in this browser.';
  const pending=runs.filter(r=>r.status==='Pending');
  content=card('<h2>Review queue · '+pending.length+'</h2>'+ (pending.map(r=>row(r,'<button class="btn" data-id="'+r.id+'" data-decision="Approved">Approve</button><button class="btn" data-id="'+r.id+'" data-decision="Rejected">Reject</button>')).join('')||'<p class="muted">No reviews waiting.</p>')+'<h2>Decisions</h2>'+(runs.filter(r=>['Approved','Rejected'].includes(r.status)).map(r=>row(r)).join('')||'<p class="muted">No decisions yet.</p>'));
 }else if(page==='Budgets'){
  subtitle='Track recorded cost against a local budget.';
  content='<div class="grid two">'+card('<h2>Spend by agent</h2>'+agents.map(a=>{const x=totals(runs.filter(r=>r.agent===a.id));return '<div class="row"><strong>'+a.name+'</strong><small>'+dollars(x.cents)+'</small></div><div class="bar"><span style="width:'+Math.min(budgetPercent(x.cents,cap),100)+'%"></span></div>'}).join(''))+card('<h2>Workspace cap</h2>'+ring(p)+'<p class="muted">'+dollars(t.cents)+' recorded'+(t.cents>cap?' · Over budget':'')+'</p><form id="budget" class="actions"><input aria-label="Budget in US dollars" type="number" name="cap" value="'+cap/100+'" min="1" max="100000" step=".01" required><button class="btn">Save</button></form>')+'</div>';
 }else if(page==='Board'){
  subtitle='A board view of the same run data and review decisions.';
  content='<div class="grid">'+['Pending','Approved','Rejected','Complete'].map(s=>card('<h2>'+s+'</h2>'+(runs.filter(r=>r.status===s).map(r=>row(r)).join('')||'<p class="muted">No runs</p>'))).join('')+'</div>';
 }else{
  subtitle='Ask about this dashboard. Answers are local summaries, not an AI service.';
  content=card('<div class="stage"><div class="orb" aria-hidden="true"></div><h2>Workspace assistant</h2><div class="muted">'+esc(reply||'Try “spend”, “tokens”, or “approvals”.')+'</div></div><form id="chat" class="actions"><input name="prompt" aria-label="Ask about the workspace" maxlength="200" required placeholder="Ask about the current run data"><button class="btn">Ask</button></form>');
 }
 $('#view').innerHTML='<section class="heading enter"><span class="badge">'+(imported?'IMPORTED DATA':'SAMPLE DATA')+' · LOCAL</span><h1>'+page+'</h1><p>'+subtitle+'</p></section><section class="enter">'+content+'</section>';
 renderedPage=page;
 if(page==='Runs') showRuns();
}
function showRuns(){const out=$('#results');if(out) out.innerHTML=filterRuns(runs,query,selected).map(r=>row(r)).join('')||'<p class="muted">No matching runs.</p>'}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const {color,page,agent,id,decision}=b.dataset;
 if(color){accent=color;save('relay-accent',color);theme();$('#themes button[data-color="'+color+'"]').focus()}
 if(page)location.hash=page.toLowerCase();
 if(agent){selected=agent;query='';location.hash='runs'}
 if(b.dataset.resetLog){importRequest++;stageLog(null);runs=fixture.map(r=>({...r}));for(const [key,value] of Object.entries(read('relay-decisions',{})))runs=decide(runs,key,value);imported=false;query='';selected='all';reply='';logMessage='Sample data restored.';render();$('#notice').textContent=logMessage;$('#main').focus();}
 if(decision){if(current()!=='Approvals'||renderedPage!=='Approvals'||b.isConnected===false)return;const next=decide(runs,id,decision);if(next===runs)return;runs=next;if(!imported)save('relay-decisions',Object.fromEntries(runs.filter(r=>['Approved','Rejected'].includes(r.status)).map(r=>[r.id,r.status])));render();$('#main').focus();$('#notice').textContent='Review '+decision.toLowerCase()}
});
document.addEventListener('input',e=>{if(e.target.id==='query'){query=e.target.value;showRuns()}});
document.addEventListener('change',e=>{if(e.target.id==='agent-filter'){selected=e.target.value;showRuns()}});
document.addEventListener('submit',async e=>{
 const form=e.target, d=new FormData(form);
 if(form.id==='run-import'){
  e.preventDefault();
  const request=++importRequest;
  stageLog(null);
  const file=d.get('file');
  try{
   if(!file?.name||file.size>MAX_IMPORT_BYTES)throw Error('Choose JSON no larger than 256 KB.');
   const raw=await file.text();
   if(request!==importRequest)return;
   const validated=parseRunLog(raw);
   // Do not change the data backing visible controls outside Runs. A hash
   // transition can be pending even when current() already names Runs.
   if(current()!=='Runs'||renderedPage!=='Runs'){
    stageLog(validated);
    return;
   }
   applyRunLog(validated);
   if(form.isConnected){
    query=''; selected='all'; render(); $('#main').focus();
   }else{
    $('#view .heading .badge').textContent='IMPORTED DATA · LOCAL';
    $('#import-result').textContent=logMessage;
    showRuns();
   }
  }catch(err){
   if(request!==importRequest)return;
   logMessage=err.message;
   const box=$('#import-result');
   if(box)box.textContent=logMessage;
   else $('#notice').textContent=logMessage;
  }
 }
 if(form.id==='budget'){e.preventDefault();const next=Math.round(Number(d.get('cap'))*100);if(!Number.isSafeInteger(next)||next<100||next>10000000)return;cap=next;save('relay-cap',cap);render();$('#main').focus();$('#notice').textContent='Budget saved'}
 if(form.id==='chat'){e.preventDefault();const q=String(d.get('prompt')).toLowerCase(),t=totals(runs);reply=/approv|review/.test(q)?t.pending+' request(s) pending.':/token/.test(q)?t.tokens.toLocaleString()+' tokens recorded.':/budget|spend|cost/.test(q)?dollars(t.cents)+' recorded against a '+dollars(cap)+' cap.':'Ask about spend, tokens, or pending approvals.';render();$('#chat input').focus();$('#notice').textContent=reply}
});
addEventListener('hashchange',()=>{render();$('#main').focus()});
theme();render();
