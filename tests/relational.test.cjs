// Acceptance test for the relational features (hang, follow, late, fast) on synthetic two-bar fixtures.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ctx={TextDecoder,console};vm.createContext(ctx);
vm.runInContext(fs.readFileSync('src/music.js','utf8'),ctx);
const Q=480,bar=4*Q,L=2*bar,n=(t,d,p)=>({t,d,p,v:80});
const rel=line=>ctx.relation(line,lead,bar);
// Lead: a stepwise descent in quarter notes, E5 down to E4 and back (the 'climactic descent').
const lead=[76,74,72,71,69,67,65,64].map((p,i)=>n(i*Q,Q,p));
const held=[n(0,L,60)];                                            // one note held under everything
const thirds=lead.map(m=>n(m.t,m.d,m.p-3));                        // moves with the lead a third below
const contrary=lead.map((m,i)=>n(m.t,m.d,57+i));                   // climbs while the lead falls
const sixteenths=Array.from({length:32},(_,i)=>n(i*Q/4,Q/4,60+(i%3)));
const offbeat=[n(0,Q*1.5,60),n(Q*1.5,Q*2.5,62),n(Q*4,Q*4,64)];   // changes on the 'and' of 2
const [hH,fH]=rel(held), [hT,fT,lT,qT]=rel(thirds), [,fC]=rel(contrary);
assert.ok(hH>0.8 && fH===0, 'a held note under a moving lead hangs and does not follow: '+[hH,fH]);
assert.ok(hT===0 && fT===1 && lT===0 && qT===0, 'parallel thirds follow and do not hang: '+[hT,fT,lT,qT]);
assert.equal(fC,-1, 'contrary motion scores -1');
assert.equal(rel(sixteenths)[3],1, 'all-sixteenth line is maximally fast');
const leadHeld=[n(0,2*Q,72),n(2*Q,2*Q,71),n(4*Q,4*Q,72)];
assert.ok(ctx.relation(offbeat,leadHeld,bar)[2]>0, 'a change off the beat under a sustained lead is late');
// Features sit inside analyze() and keep their ranges.
const x=ctx.analyze(thirds,lead,thirds,bar,L,{}).x;
assert.equal(x.length,19);
for(const [i,v] of x.slice(15).entries()) assert.ok(v>=-1&&v<=1&&isFinite(v),'feature '+(15+i)+' out of range');
console.log('relational features passed');
