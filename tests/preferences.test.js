import assert from 'node:assert/strict';
import test from 'node:test';
import { fitPreferences, suggest } from '../src/preferences.js';

const near = (a,b,tol=1e-8) => assert.ok(Math.abs(a-b) < tol, a+' vs '+b);
const row = (...delta) => ({ delta });
test('Gaussian prior and no information for an identical pair', () => {
  const prior = fitPreferences([],2);
  near(prior.compare([1,2]).variance,5);
  near(prior.compare([0,0]).gain,0);
  assert.deepEqual(prior.mode,[0,0]);
});
test('One-dimensional posterior mode and curvature agree with direct solution',()=>{
  const f=fitPreferences([row(1)],1);
  const m=0.401058137541547;
  near(f.mode[0],m);
  const p=1/(1+Math.exp(-m));
  near(f.compare([1]).variance,1/(1+p*(1-p)));
});
test('Observation shrinks uncertainty only along its feature direction',()=>{
  const f=fitPreferences([row(1,1)],2);
  near(f.compare([1,-1]).variance,2);
  assert.ok(f.compare([1,1]).variance<2);
  const g=fitPreferences([row(-1,-1)],2);
  near(f.mode[0],-g.mode[0]);
  near(f.compare([1,0]).variance,g.compare([1,0]).variance);
});
test('Conflicting votes center the prediction while informing the curvature',()=>{
  const f=fitPreferences([row(1,2),row(-1,-2)],2);
  near(f.compare([1,2]).logOdds,0);
  near(f.compare([1,2]).variance,5/3.5);
  assert.ok(f.compare([1,2]).gain<fitPreferences([],2).compare([1,2]).gain);
});
test('Suggested challenger depends on explicit comparisons',()=>{
  const p=[{x:[1],quality:1,cell:0},{x:[-1],quality:1,cell:0}];
  assert.equal(suggest(p,{x:[0]},[row(1)],[],1)[0],p[0]);
  assert.equal(suggest(p,{x:[0]},[row(-1)],[],1)[0],p[1]);
});
test('Query gain distinguishes uncertain comparisons from near duplicates',()=>{
  const p=[{x:[0.01],quality:1,cell:0},{x:[1],quality:1,cell:0}];
  assert.equal(suggest(p,{x:[0]},[],[],2)[0],p[1]);
  assert.equal(suggest(p,{x:[0]},[],[],0)[0],p[0]);
});
test('Handles repeated observations and rejects incompatible feature vectors',()=>{
  const f=fitPreferences(Array.from({length:400},()=>row(1,4)),2);
  assert.ok(f.compare([1,4]).logOdds>1 && Number.isFinite(f.compare([1,4]).logOdds));
  assert.throws(()=>fitPreferences([row(1)],2));
  assert.throws(()=>fitPreferences([row(NaN)],1));
  assert.throws(()=>fitPreferences([],1,0));
});
