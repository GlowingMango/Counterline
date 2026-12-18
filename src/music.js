'use strict';
// Times are integral ticks. We project inputs to 480 PPQ once, before any transformations.
const Q=480, bound=(v,min,max)=>Math.min(max,Math.max(min,v)), mod=(a,b)=>((a%b)+b)%b;
const names=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const N=(t,d,p,v=79)=>({t,d,p,v});
const byTime=(a,b)=>a.t-b.t||b.p-a.p;
function tune(list){
  let t=0;
  return list.map(([p,d])=>{let n=N(t,d*Q,p,t%(4*Q)===0?87:76);t+=n.d;return n});
}
// Four bars from the violin and cello interlude in the supplied Hark / Gloria score.
const motif1=[[81,1],[81,1],[81,1.5],[74,.5],[79,1],[78,1],[78,1],[76,1]];
const demos=[{title:'Hark! The Herald',notes:tune([...motif1,...motif1])},
             {title:'Gloria',notes:tune([[57,2],[59,.5],[57,.5],[55,.5],[54,.5],[55,2],[57,.5],[55,.5],[54,.5],[52,.5],[54,2],[55,.5],[54,.5],[52,.5],[50,.5],[52,3],[45,1]])}];

function readMIDI(buffer){
 const buf=new Uint8Array(buffer), dec=new TextDecoder();
 let i=0,bpm=null,meter=null,tracks=[],meterChange=false;
 function need(n){if(i+n>buf.length)throw Error('Incomplete MIDI data.')}
 function byte(){need(1);return buf[i++]}
 function uint(n){let v=0;while(n--)v=v*256+byte();return v}
 function tag(){return String.fromCharCode(byte(),byte(),byte(),byte())}
 function vlq(){let a=0,c=0;for(let k=0;k<4;k++){c=byte();a=128*a+(c&127);if(c<128)return a}throw Error('Invalid MIDI delta time.')}
 if(tag()!=='MThd')throw Error('Choose a standard .mid file.');
 let header=uint(4),type=uint(2),ntr=uint(2),ppq=uint(2);
 if(header<6||type>1||!ppq||ppq>32767)throw Error('Use an SMF type 0 or 1 file with ticks per quarter note.');
 i=8+header;
 for(let k=0;k<ntr;k++){
  if(tag()!=='MTrk')throw Error('Missing MIDI track header.');
  let length=uint(4);need(length);let end=i+length,ticks=0,run=null,name='',held=new Map(),channels=new Map();
  while(i<end){
   ticks+=vlq();
   let type=byte();
   if(type<128){if(!run)throw Error('Unexpected running status.');type=run;i--}
   if(type===255){
    let meta=byte(),len=vlq();need(len);
    if(meta===3)name=dec.decode(buf.subarray(i,i+Math.min(80,len))).replace(/[\x00-\x1F]/g,'').trim();
    if(meta===81&&len===3&&!bpm)bpm=Math.round(6e7/Math.max(1,(buf[i]<<16)+(buf[i+1]<<8)+buf[i+2]));
    if(meta===88&&len>=2){
     const m=buf[i]+'/'+Math.pow(2,buf[i+1]);
     if(meter&&meter!==m)meterChange=true;
     if(!meter)meter=m;
    }
    i+=len;run=null;continue;
   }
   if(type===240||type===247){let sz=vlq();i+=sz;run=null;continue}
   if(type>=240)throw Error('Unsupported MIDI system event.');
   run=type;const ch=type&15,kind=type>>4,p=byte(),v=(kind===12||kind===13)?0:byte();
   if(p>127||v>127)throw Error('Malformed MIDI note.');
   const addr=128*ch+p,now=Math.round(ticks*Q/ppq);
   if(kind===9&&v){
    if(!held.has(addr))held.set(addr,[]);
    held.get(addr).push([now,v]);
   }else if(kind===8||kind===9){
    const pair=held.get(addr)?.shift();if(!pair)continue;
    if(!channels.has(ch))channels.set(ch,[]);
    channels.get(ch).push(N(pair[0],Math.max(1,now-pair[0]),p,pair[1]));
   }
  }
  if(i!==end)throw Error('MIDI track length mismatch.');
  for(const [ch,notes] of channels){
   notes.sort(byTime);
   let clean=[],poly=false;
   for(const n of notes){
    let last=clean.at(-1);
    if(last&&last.t===n.t){poly=true;continue}
    if(last&&last.t+last.d>n.t){if(last.t+last.d>n.t+Q/12)poly=true;last.d=n.t-last.t}
    clean.push(n);
   }
   tracks.push({name:(name||'Track '+(k+1))+' · ch '+(ch+1)+(ch===9?' • drums':''),notes:clean,poly,ch});
  }
 }
 if(!tracks.length)throw Error('No complete note events found in this MIDI.');
 tracks.sort((a,b)=>(a.ch===9)-(b.ch===9));
 return {tracks,bpm,meter,meterChange};
}
function midiBytes(parts,tempo,meter,total){
 const vlq=n=>{let a=[n&127];while(n>>=7)a.unshift(128|(n&127));return a};
 const be=(x,n)=>Array.from({length:n},(_,i)=>(x>>>(8*(n-1-i)))&255);
 const ascii=s=>Array.from(s,t=>t.charCodeAt());
 const chunk=(name,data)=>[...ascii(name),...be(data.length,4),...data];
 const [num,den]=meter.split('/').map(Number);
 let file=chunk('MThd',[0,1,...be(parts.length+1,2),...be(Q,2)]);
 let tempoTrack=[0,255,81,3,...be(Math.round(6e7/tempo),3),0,255,88,4,num,Math.log2(den),den===8&&num%3===0?36:24,8,0,255,47,0];
 file.push(...chunk('MTrk',tempoTrack));
 parts.forEach(({title,notes,ch},idx)=>{
  ch=ch??idx;let ev=[];
  for(const n of notes){
   ev.push([n.t,144+ch,n.p,n.v],[n.t+n.d,128+ch,n.p,0]);
  }
  ev.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  let data=[0,255,3,...vlq(title.length),...ascii(title)],last=0;
  for(const [t,s,p,v] of ev){data.push(...vlq(t-last),s,p,v);last=t}
  data.push(...vlq(Math.max(0,total-last)),255,47,0);
  file=file.concat(chunk('MTrk',data));
 });
 return new Uint8Array(file);
}
function slice(notes,start,span){
 const out=[];
 for(const n of notes){let x=Math.max(start,n.t),y=Math.min(start+span,n.t+n.d);
  if(y>x)out.push(N(x-start,y-x,n.p,n.v));
 }
 return out;
}
const noteKey=ns=>ns.map(n=>n.t+','+n.d+','+n.p).join('|');
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const diff=(a,b)=>a.map((x,i)=>x-b[i]);
const sig=x=>1/(1+Math.exp(-x));
function makeScale(root,mode){
 let classes=(mode==='major'?[0,2,4,5,7,9,11]:[0,2,3,5,7,8,10]).map(x=>mod(x+root,12));
 let scale=Array.from({length:176},(_,i)=>i-24).filter(x=>classes.includes(mod(x,12)));
 const ix=Array.from({length:128},(_,m)=>scale.reduce((best,v,i)=>Math.abs(m-v)<Math.abs(m-scale[best])?i:best,0));
 return (m,k,inv)=>{
  if(!k&&inv===null)return m;
  const j=inv!==null?2*ix[inv]-ix[m]:ix[m];
  return scale[j+k]??-1;
 };
}
function pattern(src,A,spec,bar,L,convert){
 const {pulse,shape,entry,speed,shift,resolve}=spec;
 let line=src.map(n=>({...n})),span=L;
 if(pulse===1){
  let s=[],gap=bar/2;
  for(let z=0;z<L;z+=gap){
   let n=line.find(n=>n.t>=z&&n.t<z+gap);
   if(n)s.push({...n,d:Math.max(1,z+gap-n.t)});
  }
  line=s;
 }else if(pulse===2){
  line=A.map((n,i)=>({...n,p:src[Math.floor(src.length*i/A.length)].p}));
 }
 if(shape===2){
  // Exchange the two phrases' pitch contours in alternating bars, keeping the donor's rhythm.
  const delta=12*Math.round((src[0].p-A[0].p)/12);
  line=line.map((n,i)=>Math.floor(n.t/bar)%2?{...n,p:A[Math.floor(i*A.length/line.length)].p+delta}:n);
 }
 const off=Math.round(entry*bar),out=[];
 for(let rep=0;rep*span*speed+off<L;rep++){
  for(const n of line){
   const t=Math.round((n.t+span*rep)*speed)+off;
   const end=Math.min(L,Math.round((n.t+n.d+span*rep)*speed)+off);
   if(t>=L||end<=t)continue;
   if(n.p<0||n.p>127)return null;
   let p=convert(n.p,shift,shape===1?line[0].p:null);
   if(p<0||p>127)return null;
   out.push(N(t,end-t,p,n.v));
  }
 }
 if(!out.length)return null;
 if(resolve){
  let end=out.at(-1),a=A.find(n=>n.t<=end.t&&n.t+n.d>end.t)??A.at(-1);
  let opts=[0,1,-1,2,-2,3,-3].map(k=>convert(end.p,k,null)).filter(p=>p>=0&&p<=127&&[0,3,4,8,9].includes(mod(p-a.p,12)));
  if(opts.length)end.p=opts[0];
 }
 return out;
}
function overlayLocked(notes,locks,bar,L){
 if(!locks.size)return notes;
 let points=[0,L];
 for(let b of locks.keys())points.push(bar*b,bar*(b+1));
 let out=[];points=[...new Set(points)].sort((x,y)=>x-y);
 for(let i=1;i<points.length;i++){
  let x=points[i-1],b=x/bar;
  let seg=locks.has(b)?locks.get(b):slice(notes,x,points[i]-x);
  out.push(...seg.map(n=>({...n,t:n.t+x})));
 }
 return out;
}
// This is a heuristic screen on the sounding duet, not a harmony detector.
function analyze(line,A,src,bar,L,spec){
 let penalty=0,weight=0,overlap=0,area=0,jumps=0,cross=0,turns=0,spacing=0,attacks=0;
 let leadAt=0,match=0,srcAt=0,prevSide=0;
 const cost=[.16,1,.54,.04,.04,.19,.84,.09,.03,.03,.50,.93];
 for(let i=0;i<line.length;i++){
  let n=line[i],end=n.t+n.d;area+=n.d;
  if(i){
   let d=Math.abs(n.p-line[i-1].p);
   jumps+=Math.max(0,d-7)/8;
   turns+=Math.abs(d);
  }
  while(srcAt<src.length&&src[srcAt].t+src[srcAt].d<=n.t)srcAt++;
  for(let j=srcAt;j<src.length&&src[j].t<end;j++){
   let m=src[j],d=Math.min(end,m.t+m.d)-Math.max(n.t,m.t);
   if(d>0)match+=d*Math.exp(-Math.abs(n.p-m.p)/2);
  }
  while(leadAt<A.length&&A[leadAt].t+A[leadAt].d<=n.t)leadAt++;
  for(let j=leadAt;j<A.length&&A[j].t<end;j++){
   let m=A[j],x=Math.max(m.t,n.t),dur=Math.min(end,m.t+m.d)-x;
   if(dur<=0)continue;
   let d=Math.abs(m.p-n.p), w=dur*(x%bar===0?1.8:x%(bar/2)===0?1.35:1);
   let side=Math.sign(n.p-m.p);
   if(side&&prevSide&&side!==prevSide)cross++;
   if(side)prevSide=side;
   if(Math.abs(n.t-m.t)<Q/24)attacks++;
   penalty+=(cost[d%12]+(d<2?.24:0))*w;
   weight+=w;overlap+=dur;spacing+=dur*d;
  }
 }
 const count=line.length,dense=count/(L/bar),chafe=penalty/Math.max(weight,1),leap=jumps/Math.max(1,count-1);
 const change=bound(1-match/Math.max(area,src.reduce((s,n)=>s+n.d,0)),0,1);
 const sep=spacing/Math.max(overlap,1);
 const quality=1-1.08*chafe-.33*leap-.28*cross/count-.15*Math.abs(area/L-.84)-.24*Math.max(0,.48-overlap/L)-.015*Math.max(0,sep-23)-.14*Math.max(0,change-.72);
 const row=dense<2.9?0:dense<=4.9?1:2,col=change<.35?0:change<.73?1:2;
 const x=[change,dense/(dense+4),area/L,attacks/count,Math.min(1,sep/24),chafe,Math.min(1,turns/(5*count)),spec.entry*2,Math.log2(spec.speed),spec.shift/4,...[0,1,2].map(i=>+(spec.shape===i)),...[0,1,2].map(i=>+(spec.pulse===i))];
 return {quality,x,cell:3*row+col,change,dense};
}
function buildPool(A,B,bar,L,root,mode,locks){
 let convert=makeScale(root,mode),used=new Set(),all=[],tested=0;
 for(let entry of [0,.125,.25,.5,1])for(let speed of [1,.5,2])for(let shift of [0,-2,2,-4,4])for(let shape=0;shape<3;shape++)for(let pulse=0;pulse<3;pulse++)for(let resolve of [false,true]){
  if(entry*bar>=L)continue;
  let spec={entry,speed,shift,shape,pulse,resolve},notes=pattern(B,A,spec,bar,L,convert);tested++;
  if(!notes)continue;
  notes=overlayLocked(notes,locks,bar,L);
  if(notes.length===0)continue;
  let id=noteKey(notes);
  if(used.has(id))continue;
  used.add(id);
  all.push({spec,notes,id,...analyze(notes,A,B,bar,L,spec)});
 }
 return {tested,all};
}
function fitPreferences(history,n){
 // L2-regularized Bradley–Terry model. Refit after each comparison for exact undo.
 const w=new Array(n).fill(0);
 if(!history.length)return w;
 for(let k=0;k<32;k++){
  let g=w.map(v=>-v*.85);
  for(const {delta} of history){let e=sig(-dot(w,delta));for(let i=0;i<n;i++)g[i]+=e*delta[i]}
  const step=1/(1+.25*history.reduce((z,h)=>z+dot(h.delta,h.delta),0));
  for(let i=0;i<n;i++)w[i]+=step*g[i];
 }
 return w;
}
