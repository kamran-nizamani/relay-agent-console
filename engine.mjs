export const agents = [
 {id:'atlas',name:'Atlas',role:'Research routing',state:'Running',color:'#42efb0'},
 {id:'mira',name:'Mira',role:'Document review',state:'Idle',color:'#a892ff'},
 {id:'quinn',name:'Quinn',role:'Quality checks',state:'Waiting',color:'#f5c87a'},
 {id:'nova',name:'Nova',role:'Data summaries',state:'Running',color:'#64c9fb'}
];
export const fixture = [
 {id:'R-1042',agent:'atlas',title:'Summarize weekly source notes',tokens:17420,cents:122,status:'Complete'},
 {id:'R-1041',agent:'mira',title:'Review parsed tables',tokens:12200,cents:96,status:'Complete'},
 {id:'R-1040',agent:'quinn',title:'Review proposed report changes',tokens:8450,cents:67,status:'Pending'},
 {id:'R-1039',agent:'nova',title:'Generate cost breakdown',tokens:40200,cents:318,status:'Complete'},
 {id:'R-1038',agent:'atlas',title:'Index sample sources',tokens:61200,cents:481,status:'Complete'}
];
export const dollars = n => (n/100).toLocaleString('en-US',{style:'currency',currency:'USD'});
export function totals(runs) {
 return runs.reduce((a,r)=>({tokens:a.tokens+r.tokens,cents:a.cents+r.cents,pending:a.pending+(r.status==='Pending')}),{tokens:0,cents:0,pending:0});
}
export function decide(runs,id,status) {
 if (!['Approved','Rejected'].includes(status) || !runs.some(r=>r.id===id&&r.status==='Pending')) return runs;
 return runs.map(r=>r.id===id?{...r,status}:r);
}
export function filterRuns(runs,query='',agent='all') {
 const needle=query.trim().toLowerCase();
 return runs.filter(r=>(agent==='all'||r.agent===agent)&&[r.id,r.title,r.agent,r.status].some(s=>s.toLowerCase().includes(needle)));
}
export function budgetPercent(cents,cap) { return cap>0?Math.round(100*cents/cap):0; }

export const MAX_IMPORT_BYTES = 256*1024;
export function parseRunLog(source) {
 if(typeof source!=='string'||new TextEncoder().encode(source).length>MAX_IMPORT_BYTES) throw Error('Choose JSON no larger than 256 KB.');
 let data;
 try {data=JSON.parse(source)} catch {throw Error('Invalid JSON.');}
 if(!Array.isArray(data)||data.length<1||data.length>500) throw Error('Expected an array with 1 to 500 runs.');
 const ids=new Set(), keys=['id','agent','title','tokens','cents','status'];
 return data.map((r,i)=>{
  const fail=message=>{throw Error('Row '+(i+1)+': '+message)};
  if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(r,k))) fail('expected only id, agent, title, tokens, cents and status.');
  if(typeof r.id!=='string'||! /^[A-Za-z0-9_-]{1,48}$/.test(r.id)||ids.has(r.id)) fail('invalid or duplicate run id.');
  if(!agents.some(a=>a.id===r.agent)) fail('unknown agent.');
  if(typeof r.title!=='string'||!r.title.trim()||r.title.length>120||/[\x00-\x1f\x7f]/.test(r.title)) fail('invalid title.');
  if(![r.tokens,r.cents].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1_000_000_000)) fail('invalid token or cent count.');
  if(!['Pending','Approved','Rejected','Complete'].includes(r.status)) fail('unknown status.');
  ids.add(r.id);
  return {id:r.id,agent:r.agent,title:r.title.trim(),tokens:r.tokens,cents:r.cents,status:r.status};
 });
}
