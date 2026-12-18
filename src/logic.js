const $=s=>document.getElementById(s),labels=['A','B'];
const setText=(id,text)=>{$(id).textContent=text};
function msg(t){setText('status',t)}
function warn(t=''){$('notice').hidden=!t;setText('notice',t)}
function button(t,fn,c='small'){let e=document.createElement('button');e.className=c;e.textContent=t;e.onclick=fn;return e}
function option(p,t,v){let e=document.createElement('option');e.textContent=t;e.value=v;p.append(e)}
let sources=[],A,B,bar,L,key,mode,meter,bars,original,pair,locks=new Map(),pool=[],tested=0,seen,choices,stash,undo,round=0,heads=[],loaded=[],aud,partInfo;
function markPending(){$('pending').classList.remove('away');$('apply').disabled=false}
function sourceUI(i,data){
 const where=$('info'+i);where.replaceChildren();
 let name=document.createElement('div');name.className='name';name.textContent=data.title;where.append(name);
 const select=document.createElement('select');select.id='ch'+i;select.setAttribute('aria-label','MIDI track '+(i+1));
 data.tracks.forEach((t,k)=>option(select,t.name,k));where.append(select);
 select.style.display=data.tracks.length===1?'none':'block';select.style.marginTop='6px';
 let info=document.createElement('div');info.className='helptext slim';where.append(info);
 function sync(){
  let t=data.tracks[+select.value];
  info.textContent=[t.notes.length+' notes',data.meter,data.bpm&&data.bpm+' BPM',t.poly?'Polyphonic input reduced to one line':'',data.meterChange?'Multiple meters detected':''].filter(Boolean).join(' · ');
 }
 select.onchange=()=>{markPending();sync()};sync();
}
async function loadFile(i,f){
 if(!f)return;
 try{
  if(f.size>12e6)throw Error('Please export a shorter MIDI excerpt under 12 MB.');
  const data=readMIDI(await f.arrayBuffer());data.title=f.name;
  sources[i]=data;sourceUI(i,data);$('start'+i).value=1;$('shift'+i).value=0;
  warn();markPending();
 }catch(e){warn('MIDI import failed. '+e.message)}
}
function buildUI(){
 names.forEach((n,k)=>option($('tonic'),n,k));
 for(let i=0;i<2;i++){
  let box=document.createElement('div');box.className='source';
  box.innerHTML='<div class="spread"><h3><i class="dot '+(i?'alt':'')+'"></i>'+(i?'Second line':'Fixed lead')+'</h3><label class="btn small">Load MIDI<input id="file'+i+'" type="file" accept=".mid,.midi,audio/midi,audio/x-midi" aria-label="Choose MIDI for '+(i?'second line':'fixed lead')+'"></label></div><div id="info'+i+'"></div><div class="settings"><label>Start bar<input type="number" min="1" max="99999" id="start'+i+'" value="1"></label><label>Semitones<input type="number" min="-48" max="48" value="0" id="shift'+i+'"></label></div>';
  $('sources').append(box);
  $('file'+i).onchange=e=>{loadFile(i,e.target.files[0]);e.target.value=''};
  box.ondragover=e=>{e.preventDefault();box.classList.add('drag')};box.ondragleave=()=>box.classList.remove('drag');
  box.ondrop=e=>{e.preventDefault();box.classList.remove('drag');loadFile(i,e.dataTransfer.files[0])};
  let card=document.createElement('article');card.className='trial';card.id='take'+i;
  card.innerHTML='<div class="spread"><b class="letter">'+labels[i]+'</b><div class="recipe" id="recipe'+i+'"></div><button class="strong tbtn" id="play'+i+'">▶ Play '+labels[i]+'</button></div><div class="piano" id="roll'+i+'" title="Play this take"></div><div class="spread"><div class="barctrl" id="pins'+i+'"></div><div class="row"><button class="small keep" id="star'+i+'">☆ Save</button><button id="duet'+i+'" class="small">Duet MIDI</button><button id="line'+i+'" class="small">Line MIDI</button></div></div>';
  $('cards').append(card);
  $('play'+i).onclick=$('roll'+i).onclick=()=>listenTo([i]);
  $('star'+i).onclick=()=>saveTake(i);$('duet'+i).onclick=()=>exportMidi(i,true);$('line'+i).onclick=()=>exportMidi(i,false);
 }
 for(let id of ['start0','start1','shift0','shift1','bars','tonic','mode','meter'])$(id).oninput=markPending;
 $('compare').onclick=()=>listenTo([0,1]);$('stop').onclick=silence;
 $('listen').onchange=silence;$('tempo').onchange=()=>{silence();$('tempo').value=tempo();summary()};
 $('strategy').onchange=()=>msg('The next suggestion will use '+$('strategy').selectedOptions[0].text.toLowerCase()+'.');
 $('apply').onclick=()=>start();$('reset').onclick=$('reset2').onclick=demo;
 $('voteA').onclick=()=>vote(0);$('voteB').onclick=()=>vote(1);$('pass').onclick=()=>vote(-1);$('undo').onclick=back;
 $('guide').onclick=()=>$('how').showModal();$('closeGuide').onclick=()=>$('how').close();
 $('session').onclick=$('session2').onclick=exportStudy;
 $('clearPins').onclick=()=>{remember();locks=new Map();rebuild(pair[0]);render('All bars are free.')};
 $('orig').onclick=()=>recall(original);
 window.addEventListener('keydown',ev=>{
  if($('how').open||ev.ctrlKey||ev.metaKey||ev.altKey||ev.repeat||['INPUT','SELECT','TEXTAREA'].includes(ev.target.tagName))return;
  if(ev.code==='Space'&&(!ev.target.matches('button')||aud)){ev.preventDefault();silence()}
  if(ev.key==='1'||ev.key==='2')listenTo([+ev.key-1]);
 });
 const mobile=matchMedia('(max-width:750px)');
 const layout=()=>{$('mobileActions').classList.toggle('away',!mobile.matches);$('settings').open=!mobile.matches};
 mobile.addEventListener('change',layout);layout();
}
function demo(){
 sources=demos.map(d=>({title:d.title,tracks:[{name:d.title,notes:d.notes}],meter:'4/4',bpm:104}));
 for(let i=0;i<2;i++){sourceUI(i,sources[i]);$('start'+i).value=1;$('shift'+i).value=0}
 $('meter').value='4/4';$('bars').value=4;$('tempo').value=104;$('tonic').value=2;$('mode').value='major';$('strategy').value=1;$('listen').value='duet';start();
}
function tempo(){return bound(Math.round(+$('tempo').value||104),35,240)}
function start(){
 try{
  const m=$('meter').value,[num,den]=m.split('/').map(Number),b=Q*4*num/den,l=b*+$('bars').value;
  let info=[];
  const parts=sources.map((s,i)=>{
   let st=+$('start'+i).value,off=+$('shift'+i).value,part=s.tracks[+$('ch'+i).value];
   if(!Number.isInteger(st)||st<1||!Number.isInteger(off)||Math.abs(off)>48)throw Error('Check the starting bar and semitone fields.');
   const notes=slice(part.notes,b*(st-1),l).map(n=>({...n,p:n.p+off}));
   const title=i?'second line':'lead';
   if(!notes.length)throw Error('The '+title+' is silent here. Choose another start bar or track.');
   if(notes.length>180)throw Error('Too many attacks in the '+title+'. Choose a shorter excerpt.');
   if(notes.some(n=>n.p>127||n.p<0))throw Error('Transposition puts some notes outside MIDI range.');
   info.push({file:s.title,track:part.name,startBar:st,semitones:off});
   return notes;
  });
  silence();[A,B]=parts;bar=b;L=l;meter=m;bars=l/b;key=+$('tonic').value;mode=$('mode').value;partInfo=info;
  locks=new Map();choices=[];stash=[];undo=[];seen=new Set();round=0;loaded=[];
  const set=buildPool(A,B,bar,L,key,mode,locks);
  pool=set.all;tested=set.tested;original=pool[0];
  pair=[original,null];seen.add(original.id);pair[1]=next(original)||original;
  $('pending').classList.add('away');$('apply').disabled=true;warn();
  if(matchMedia('(max-width:750px)').matches)$('settings').open=false;
  render('Prefer a take to guide the next comparison, or lock a bar below either line.');
 }catch(e){warn(e.message)}
}
function describe(take){
 if(take.id===original.id)return 'Original pairing';
 const s=take.spec;
 let a=[];
 if(s.entry)a.push('Delay '+({'.125':'⅛','0.125':'⅛','0.25':'¼','0.5':'½','1':'1'}[s.entry])+' bar');
 if(s.speed!==1)a.push(s.speed===.5?'Double time':'Half time');
 if(s.shape)a.push(s.shape===1?'Inverted':'Borrow alternate bars');
 if(s.pulse)a.push(s.pulse===1?'Long tones':'Lead rhythm');
 if(s.shift)a.push((s.shift>0?'+':'−')+Math.abs(s.shift)+' scale steps');
 if(s.resolve)a.push('Settle ending');
 if(take.locked?.length)a.push('Fixed '+take.locked.map(x=>x+1).join(', '));
 return a.join(' · ')||'Original with edits';
}
function ranking(base){
 let w=fitPreferences(choices,pool[0].x.length),strat=+$('strategy').value;
 const fresh=new Set(loaded);
 const scored=pool.map(c=>{
  const d=base?Math.sqrt(dot(diff(c.x,base.x),diff(c.x,base.x))):0;
  const mode=[-.34*d,.032*Math.min(3,d),.21*d][strat];
  const score=3*c.quality+dot(w,c.x)*.83+mode+(!fresh.has(c.cell)?[0,.28,.59][strat]:0);
  return {c,score};
 });
 return scored.sort((a,b)=>b.score-a.score).map(e=>e.c);
}
function next(base,cell=-1,except=null){
 const seq=ranking(base).filter(c=>(cell<0||c.cell===cell)&&c.id!==base?.id&&c.id!==except?.id);
 return seq.find(c=>!seen.has(c.id))||seq[0]||null;
}
function remember(){
 undo.push({pair:pair.slice(),locks:new Map(locks),num:choices.length,round,loaded:loaded.slice(),seen:new Set(seen)});
 if(undo.length>80)undo.shift();
}
function newPool(){
 let set=buildPool(A,B,bar,L,key,mode,locks);
 pool=set.all;tested=set.tested;
 for(let u of pool)u.locked=[...locks.keys()];
}
function rebuild(base){
 newPool();
 if(!pool.length){back();msg('These locks leave no notes in the search. Release a bar.');return}
 let fixed=overlayLocked(base.notes,locks,bar,L),id=noteKey(fixed);
 pair[0]=pool.find(x=>x.id===id)||{spec:base.spec,notes:fixed,id,...analyze(fixed,A,B,bar,L,base.spec),locked:[...locks.keys()]};
 pair[1]=next(pair[0])||pair[0];
}
function back(){
 let s=undo.pop();if(!s)return;
 pair=s.pair;locks=s.locks;choices.length=s.num;round=s.round;loaded=s.loaded;seen=s.seen;newPool();render('Previous comparison restored.');
}
function vote(i){
 remember();
 if(i===-1){
  let ns=next(null,-1,pair[0])||pair[0];
  if(ns.id===pair[1].id&&pool.length>2)ns=next(pair[0],-1,pair[1])||ns;
  pair=[ns,next(ns)||ns];
 }else{
  let win=pair[i],other=pair[1-i];
  choices.push({winner:win.id,other:other.id,delta:diff(win.x,other.x)});
  pair=[win,next(win,-1,other)||other];
 }
 round++;render(i<0?'Skipped without scoring.':'Your pick is now A. Compare it with the new B.');
}
function pin(i,b){
 if(!locks.has(b)&&locks.size>=bars-1){msg('Leave one bar open for variation.');return}
 remember();
 let take=pair[i],slug=noteKey(slice(take.notes,b*bar,bar));
 if(locks.has(b)&&noteKey(locks.get(b))===slug)locks.delete(b);
 else locks.set(b,slice(take.notes,b*bar,bar));
 rebuild(take);
 render('Bar '+(b+1)+(locks.has(b)?' locked in both takes.':' released.'));
}
function recall(take){
 if(!locks.size&&take.id===pair[1].id){msg('That take is already B.');return}
 remember();
 if(locks.size){locks=new Map();newPool()}
 let a=pair[0].id===take.id?pair[1]:pair[0];
 pair=[a.id===take.id?next(take)||take:a,take];render('Loaded in B. All bars are free.');
}
function saveTake(i){
 let t=pair[i],j=stash.findIndex(x=>x.id===t.id);
 if(j<0)stash.push(t);else stash.splice(j,1);
 updateSaved();msg(j<0?'Take saved in this tab. Export MIDI or the study to keep it.':'Removed from saved takes.');
}
function updateSaved(){
 let wrap=$('saved');wrap.replaceChildren();
 if(!stash.length)wrap.innerHTML='<p class="hint">Save an entrance, a countermelody or an ending before trying a new direction.</p>';
 stash.forEach((t,k)=>{
  let row=document.createElement('div');row.className='row';let b=button((k+1)+'  '+describe(t),()=>recall(t),'cut small');b.title=describe(t);
  row.append(b,button('MIDI',()=>exportTake(t,true,'take-'+(k+1))),button('×',()=>{stash.splice(k,1);updateSaved()},'small plain'));wrap.append(row)
 });
 pair.forEach((t,i)=>{let flag=stash.some(u=>u.id===t.id);$('star'+i).classList.toggle('picked',flag);setText('star'+i,flag?'★ Saved':'☆ Save')});
}
function drawRoll(i,min,max){
 let w=860,h=100,dh=Math.min(8,87/Math.max(max-min+1,1)),base=(h-dh*(max-min+1))/2;
 let text='<svg viewBox="0 0 860 100" preserveAspectRatio="none" role="img" aria-label="Piano roll of take '+labels[i]+'">';
 for(let b=0;b<bars;b++){
  let x=b*w/bars;
  if(locks.has(b))text+='<rect x="'+x+'" width="'+w/bars+'" height="100" fill="#eee8d9"/>';
  for(let j=0;j<bar;j+=Q){
   let z=x+w*j/L;
   text+='<path d="M'+z+' 0v100" stroke="'+(j?'#ecece6':'#cad5d0')+'" stroke-width="'+(j?1:1.7)+'"/>';
  }
 }
 for(let c of [0,1])for(let n of (c?pair[i].notes:A)){
  let y=base+dh*(max-n.p), x=w*n.t/L, len=Math.max(1,w*n.d/L-1.4);
  text+='<rect x="'+x+'" y="'+y+'" width="'+len+'" height="'+Math.max(2,dh*.88)+'" fill="'+(c?'#cd5b29':'#137975')+'" rx="1.3"><title>'+names[n.p%12]+(Math.floor(n.p/12)-1)+'</title></rect>';
 }
 $('roll'+i).innerHTML=text+'</svg><i></i>';
}
function summary(){setText('activeSummary',names[key]+' '+mode+' · '+meter+' · ♩ '+tempo()+' · '+(60*L/Q/tempo()).toFixed(1)+' s')}
function render(note){
 silence();summary();
 const ns=[...A,...pair[0].notes,...pair[1].notes].map(n=>n.p);
 pair.forEach((t,i)=>{
  seen.add(t.id);if(!loaded.includes(t.cell))loaded.push(t.cell);
  setText('recipe'+i,describe(t));drawRoll(i,Math.min(...ns),Math.max(...ns));
  const box=$('pins'+i);box.innerHTML='<span class="helptext">Lock bar</span>';
  for(let j=0;j<bars;j++){
   let btn=button(j+1,()=>pin(i,j));if(locks.has(j))btn.className='on';
   btn.title=(locks.has(j)?'Unlock bar ':'Keep bar ')+(j+1)+' from '+labels[i];btn.setAttribute('aria-pressed',String(locks.has(j)));box.append(btn)
  }
 });
 setText('counter','Comparison '+String(1+round).padStart(2,'0')+'   /   '+choices.length+' picks');
 $('undo').disabled=!undo.length;
 $('voteA').disabled=$('voteB').disabled=$('pass').disabled=pair[0].id===pair[1].id;
 $('clearPins').hidden=!locks.size;
 msg(pair[0].id===pair[1].id?'Only one take remains. Unlock a bar or change the source.':note);
 updateSaved();
 let map=$('map');map.innerHTML='<span></span><span class="axis">Close</span><span class="axis">Mixed</span><span class="axis">Far</span>';
 for(let z=0;z<9;z++){
  if(z%3===0){let a=document.createElement('span');a.className='axis';a.textContent=['Sparse','Steady','Busy'][z/3];map.append(a)}
  const set=pool.filter(t=>t.cell===z),unseen=set.filter(t=>!seen.has(t.id)).length;
  let k=button(set.length||'–',()=>{
   let pick=next(pair[0],z,pair[1]);if(!pick){msg('This group is already on the screen.');return}
   remember();pair[1]=pick;round++;render('B loaded from the grid. No preference recorded.');
  });
  k.title=unseen+' unseen of '+set.length;k.disabled=!set.some(e=>pair.every(v=>e.id!==v.id));
  k.className=z===pair[1].cell?'here':unseen?'unheard':'';map.append(k);
 }
 setText('pool',pool.length.toLocaleString('en-US')+' patterns');
 setText('footer',partInfo.map(p=>p.file).join('  /  ')+'  ·  '+tested.toLocaleString('en-US')+' combinations tested');
}
function download(data,type,name){
 let a=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type}));
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function exportTake(t,duet,suffix){
 let parts=duet?[{title:'Fixed lead',notes:A}]:[];parts.push({title:'Second line',notes:t.notes});
 download(midiBytes(parts,tempo(),meter,L),'audio/midi','Counterline_'+suffix+(duet?'_duet':'_line')+'.mid');
}
function exportMidi(i,duet){exportTake(pair[i],duet,'round'+(round+1)+'_'+labels[i])}
function exportStudy(){
 const describeTake=t=>({label:describe(t),transformation:t.spec,lockedBars:t.locked?.map(b=>b+1)||[],notes:t.notes});
 let log={version:1,ppq:Q,meter,bars,bpm:tempo(),tonic:names[key],mode,sourceInfo:partInfo,lead:A,source:B,current:pair.map(describeTake),saved:stash.map(describeTake),comparisonEncoding:'Each note is start tick, duration in ticks, MIDI pitch. Separate notes with a pipe. Source and take notes use t, d, p and v for start, duration, pitch and velocity.',comparisons:choices.map(({winner,other})=>({winner,other}))};
 download(JSON.stringify(log,null,2),'application/json','Counterline_study.json');
}
