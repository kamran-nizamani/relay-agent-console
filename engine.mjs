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
