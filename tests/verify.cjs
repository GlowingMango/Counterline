const fs=require("fs"),assert=require("assert"),vm=require("vm");
const html=fs.readFileSync("dist/Counterline.html","utf8");
let code=html.split('<script>')[1].split('</script>')[0];
new vm.Script(code);
let env={value:"1"};
let document={getElementById:id=>env};
eval(code.replace('buildUI();demo();','')+`
let output={};
let origRender=render;
render=function(){for(let t of pair){seen.add(t.id);if(!loaded.includes(t.cell))loaded.push(t.cell)}};
msg=()=>{};updateSaved=()=>{};
bar=Q*4;bars=4;L=bars*bar;key=2;mode='major';A=demos[0].notes;B=demos[1].notes;meter="4/4";
newPool();choices=[];stash=[];seen=new Set();undo=[];original=pool[0];seen.add(original.id);pair=[original,next(original)];render();
console.log('candidate count',tested,pool.length);
assert.equal(noteKey(B),original.id);
function valid(ns){
 let t0=0;
 for(let n of ns){assert(n.p>=0&&n.p<=127&&n.t>=t0&&n.t+n.d<=L&&n.d>0&&Number.isInteger(n.t)&&Number.isInteger(n.d));t0=n.t+n.d}
}
function midiQA(){
 for(let t of pool){
   valid(t.notes);assert(t.x.every(v=>isFinite(v)));assert(isFinite(t.quality));
   let bytes=midiBytes([{title:'Fixed lead',notes:A},{title:'Second line',notes:t.notes}],104,meter,L);
   let read=readMIDI(bytes.buffer);
   assert.equal(read.bpm,104);assert.equal(read.meter,meter);
   assert.deepEqual(read.tracks[0].notes,A);assert.deepEqual(read.tracks[1].notes,t.notes);
 }
}
midiQA();
let prev=pair.slice();
console.log('Original pair',pair.map(describe));
let wider=ranking(original).filter(t=>t.cell===7&&t.spec.entry===0&&t.spec.shape===0);
console.log('explore',wider.slice(0,3).map(t=>[describe(t),t.notes.map(n=>n.p),t.quality]));
output.lead=A;output.first=pair[0].notes;output.second=pair[1].notes;
saveTake(1);
vote(0);let topA=pair[1].id;assert(choices.length===1);
back();assert.equal(choices.length,0);assert.equal(pair[1].id,prev[1].id);
vote(1);assert.equal(pair[0].id,prev[1].id);console.log('Different candidate after different vote',topA!==pair[1].id);
back();pin(0,0);pin(0,3);
for(let t of pool)for(let [k,v] of locks)assert.equal(noteKey(slice(t.notes,k*bar,bar)),noteKey(v));
console.log('Fixed bars 1 and 4',pool.length,describe(pair[1]),pair[1].notes.map(n=>n.p));
output.third=pair[1].notes;
for(let i=0;i<30;i++){vote(i%3-1);assert(pair[0].id!==pair[1].id)}
assert.equal(choices.length,20);
for(let j=0;j<30;j++)back();
assert(!choices.length);assert(locks.size==2);
recall(stash[0]);assert(locks.size==0);assert.equal(pair[1].id,stash[0].id);
back();assert(locks.size==2);
locks=new Map();
let seed=17;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
let checks=0;
for(let m of ['3/4','6/8','4/4','7/8']){
 meter=m;let [a,b]=m.split('/').map(Number);bar=Q*4*a/b;bars=2;L=bars*bar;
 const ran=()=>{let t=0,notes=[];while(t<L){let d=20+Math.floor(rand()*(L/4));notes.push(N(t,Math.min(L-t,d),40+Math.floor(30*rand())));t+=d}return notes};
 A=ran();B=ran();mode='minor';newPool();midiQA();checks+=pool.length;
}
console.log('verified extra roundtrips',checks);
console.log('MIDI type 0 with running status');
let track=[0,144,62,93,120,62,0,0,65,93,120,65,0,0,255,47,0],b=new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,0,120,77,84,114,107,0,0,0,track.length,...track]);
assert.deepEqual(readMIDI(b.buffer).tracks[0].notes,[N(0,480,62,93),N(480,480,65,93)]);
assert.throws(()=>readMIDI(new Uint8Array([0,0,0,0]).buffer));
console.log('All checks passed');
`)
