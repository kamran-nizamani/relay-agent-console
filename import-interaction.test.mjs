import assert from 'node:assert/strict';
import {test} from 'node:test';

function pendingFile() {
 let resolve, reject;
 const text = new Promise((yes, no) => { resolve = yes; reject = no; });
 return {file: {name: 'run.json', size: 150, text: () => text}, resolve, reject};
}
const payload = id => JSON.stringify([
 {id, agent:'atlas', title:id, tokens:1, cents:1, status:'Complete'},
]);

// This harness runs the actual app submit, reset and hash handlers against
// minimal DOM doubles. It controls read order without timing sleeps.
test('run import ordering and reset', async t => {
 const originals = new Map(['document','location','FormData','addEventListener','localStorage'].map(
  key => [key,Object.getOwnPropertyDescriptor(globalThis,key)],
 ));
 const handlers = new Map(), elements = new Map(), storage = new Map();
 const element = selector => {
  if(!elements.has(selector)) elements.set(selector, {innerHTML:'',textContent:'',focus(){}});
  return elements.get(selector);
 };
 const mock = {
  document:{querySelector: element, documentElement:{style:{setProperty(){}}},
   addEventListener(name, handler){handlers.set(name,handler);}},
  location:{hash:'#runs'},
  localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},
  FormData:class {constructor(form) {this.form = form;} get(name) {return this.form[name];}},
  addEventListener(name, handler){handlers.set(name,handler);},
 };
 for(const [key,value] of Object.entries(mock)) {
  Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
 }
 t.after(() => {
  for(const [key,descriptor] of originals) {
   if(descriptor) Object.defineProperty(globalThis,key,descriptor);
   else delete globalThis[key];
  }
 });
 await import('./app.mjs');
 const submit = file => handlers.get('submit')({target:{id:'run-import',file,isConnected:true},preventDefault(){}});
 const reset = () => handlers.get('click')({target:{closest:()=>({dataset:{resetLog:'yes'}})}});
 const output = () => element('#results').innerHTML;

 await t.test('old success cannot overwrite the newer import', async () => {
  const old = pendingFile(), next = pendingFile();
  const a = submit(old.file), b = submit(next.file);
  next.resolve(payload('newest')); await b;
  old.resolve(payload('stale')); await a;
  assert.match(output(),/newest/);
  assert.doesNotMatch(output(),/stale/);
 });

 await t.test('old read failure cannot replace newer success notice', async () => {
  const old = pendingFile(), next = pendingFile();
  const a = submit(old.file), b = submit(next.file);
  next.resolve(payload('success')); await b;
  old.reject(new Error('stale read error')); await a;
  assert.match(element('#notice').textContent,/1 runs imported locally/);
  assert.doesNotMatch(element('#import-result').textContent,/stale read error/);
 });

 await t.test('reset invalidates the pending read', async () => {
  const slow = pendingFile(), request = submit(slow.file);
  reset();
  slow.resolve(payload('arrived-after-reset')); await request;
  assert.match(element('#view').innerHTML,/SAMPLE DATA/);
  assert.doesNotMatch(output(), /arrived-after-reset/);
 });

 await t.test('import overview counts distinct agents represented, not liveness', async () => {
  const go = page => { location.hash = '#' + page; handlers.get('hashchange')(); };
  go('overview');
  assert.match(element('#view').innerHTML,/Sample agents marked running<\/div><strong class="metric">2</);
  go('runs');
  await submit({name:'run.json',size:256,text:async()=>JSON.stringify([
   {id:'qa-1',agent:'mira',title:'Check report totals',tokens:50,cents:7,status:'Pending'},
   {id:'qa-2',agent:'mira',title:'Check table labels',tokens:2,cents:1,status:'Complete'},
  ])});
  go('overview');
  const html = element('#view').innerHTML;
  assert.match(html,/Agents in this log<\/div><strong class="metric">1</);
  assert.match(html,/Total tokens<\/div><strong class="metric">52</);
  assert.match(html,/Recorded spend<\/div><strong class="metric">\$0\.08</);
  assert.match(html,/Pending reviews<\/div><strong class="metric">1</);
  assert.doesNotMatch(html,/Agents online|Sample agents marked running/);
 });

 await t.test('approval subtitle distinguishes temporary imported decisions from saved sample decisions', async () => {
  const go = page => { location.hash = '#' + page; handlers.get('hashchange')(); };
  const click = dataset => handlers.get('click')({target:{closest:()=>({dataset})}});
  go('runs');
  await submit({name:'decisions.json',size:150,text:async()=>JSON.stringify([
   {id:'approval-1',agent:'mira',title:'Check report totals',tokens:50,cents:7,status:'Pending'},
  ])});
  go('approvals');
  assert.match(element('#view').innerHTML,/Review imported requests\. Decisions are temporary in this tab\./);
  storage.set('relay-decisions','{"R-1040":"Rejected"}');
  click({id:'approval-1',decision:'Approved'});
  assert.match(element('#view').innerHTML,/Review queue · 0/);
  assert.match(element('#view').innerHTML,/Approved/);
  assert.equal(storage.get('relay-decisions'),'{"R-1040":"Rejected"}');
  go('runs');
  reset();
  go('approvals');
  assert.match(element('#view').innerHTML,/Review sample requests\. Decisions are saved only in this browser\./);
  assert.doesNotMatch(element('#view').innerHTML,/approval-1|temporary in this tab/);
  assert.match(element('#view').innerHTML,/R-1040[\s\S]+Rejected/);
 });

 await t.test('a completed import cannot redirect a visible approval to a different run with the same ID', async () => {
  const go = page => { location.hash = '#' + page; handlers.get('hashchange')(); };
  const click = dataset => handlers.get('click')({target:{closest:()=>({dataset})}});
  go('runs');
  storage.set('relay-decisions','{}');
  reset();
  const slow = pendingFile(), request = submit(slow.file);
  go('approvals');
  assert.match(element('#view').innerHTML,/Review proposed report changes/);
  slow.resolve(JSON.stringify([
   {id:'R-1040',agent:'mira',title:'Completely different imported request',tokens:999,cents:1,status:'Pending'},
  ]));
  await request;
  assert.match(element('#view').innerHTML,/SAMPLE DATA/);
  const oldView = element('#view').innerHTML;
  click({id:'R-1040',decision:'Approved'});
  assert.match(oldView,/Review proposed report changes/);
  assert.match(element('#view').innerHTML,/Review proposed report changes[\s\S]+Approved/);
  assert.doesNotMatch(element('#view').innerHTML,/Completely different imported request/);
  assert.equal(storage.get('relay-decisions'),'{"R-1040":"Approved"}');
  assert.equal(element('#import-ready').hidden,false);
  go('runs');
  assert.match(output(),/Completely different imported request[\s\S]+Pending/);
  assert.match(element('#view').innerHTML,/IMPORTED DATA/);
  assert.equal(element('#import-ready').hidden,true);
  go('approvals');
  assert.match(element('#view').innerHTML,/Review queue · 1/);
 });

 await t.test('staged import leaves another view intact until Runs is rendered', async () => {
  const go = page => { location.hash = '#' + page; handlers.get('hashchange')(); };
  go('runs');
  reset();
  const slow = pendingFile(), request = submit(slow.file);
  go('budgets');
  const original = element('#view').innerHTML;
  slow.resolve(payload('ready-later')); await request;
  assert.equal(element('#view').innerHTML,original);
  assert.match(element('#import-ready').textContent,/Return to Runs/);
  go('board');
  assert.match(element('#view').innerHTML,/SAMPLE DATA/);
  assert.doesNotMatch(element('#view').innerHTML,/ready-later/);
  go('runs');
  assert.match(output(),/ready-later/);
  assert.equal(element('#import-ready').hidden,true);
 });

 await t.test('hash change before rendering cannot apply an import under stale controls', async () => {
  const go = page => { location.hash = '#' + page; handlers.get('hashchange')(); };
  go('runs');
  reset();
  const slow = pendingFile(), request = submit(slow.file);
  go('approvals');
  location.hash='#runs'; // browser has not delivered hashchange yet
  slow.resolve(payload('hash-race')); await request;
  assert.match(element('#view').innerHTML,/SAMPLE DATA[\s\S]+Approvals/);
  assert.equal(element('#import-ready').hidden,false);
  handlers.get('hashchange')();
  assert.match(output(),/hash-race/);
  assert.equal(element('#import-ready').hidden,true);
 });

});
