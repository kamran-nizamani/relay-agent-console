import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,totals,decide,filterRuns,budgetPercent,dollars} from './engine.mjs';
test('counts sample data, preserving integer cents',()=>assert.deepEqual(totals(fixture),{tokens:139470,cents:1084,pending:1}));
test('review only changes a pending item and is irreversible in the workspace',()=>{const next=decide(fixture,'R-1040','Approved');assert.equal(totals(next).pending,0);assert.equal(fixture[2].status,'Pending');assert.equal(decide(next,'R-1040','Rejected'),next)});
test('rejects unknown IDs and invalid decisions',()=>{assert.equal(decide(fixture,'missing','Approved'),fixture);assert.equal(decide(fixture,'R-1040','Other'),fixture)});
test('rejects a pending run without changing the other rows',()=>{const next=decide(fixture,'R-1040','Rejected');assert.equal(next[2].status,'Rejected');assert.equal(next[1],fixture[1])});
test('search combines query and agent filter',()=>{assert.deepEqual(filterRuns(fixture,' INDEX ','atlas').map(r=>r.id),['R-1038']);assert.deepEqual(filterRuns(fixture,'index','mira'),[])});
test('budget reports overages without clamping and handles a zero cap',()=>{assert.equal(budgetPercent(3000,2000),150);assert.equal(budgetPercent(1,0),0);assert.equal(dollars(1084),'$10.84')});

import {parseRunLog} from './engine.mjs';
test('accepts a sanitized run log without changing its integers',()=>assert.deepEqual(parseRunLog(JSON.stringify(fixture)),fixture));
test('rejects duplicates, private fields, unknown agents and unsafe numeric fields',()=>{
 for(const rows of [[fixture[0],fixture[0]],[{...fixture[0],prompt:'private'}],[{...fixture[0],agent:'unregistered'}],[{...fixture[0],cents:0.01}],[{...fixture[0],tokens:-1}]])
  assert.throws(()=>parseRunLog(JSON.stringify(rows)));
});
test('rejects invalid, empty and over-limit logs',()=>{
 for(const source of ['{','[]',' '.repeat(262145),JSON.stringify(Array.from({length:501},(_,i)=>({...fixture[0],id:'r'+i})))])
  assert.throws(()=>parseRunLog(source));
});
