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
 const originals = new Map(['document','location','FormData','addEventListener'].map(
  key => [key,Object.getOwnPropertyDescriptor(globalThis,key)],
 ));
 const handlers = new Map(), elements = new Map();
 const element = selector => {
  if(!elements.has(selector)) elements.set(selector, {innerHTML:'',textContent:'',focus(){}});
  return elements.get(selector);
 };
 const mock = {
  document:{querySelector: element, documentElement:{style:{setProperty(){}}},
   addEventListener(name, handler){handlers.set(name,handler);}},
  location:{hash:'#runs'},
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
});
