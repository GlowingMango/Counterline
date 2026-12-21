// Session boundary. File reads are user-initiated and never leave the tab.
const MODEL = "laplace-duet-2";
// Features are recomputed from notes on load, so v0.2 studies written under the 15-feature model still open.
const MODELS_READ = ["laplace-duet-1", MODEL];
let intent = "duet", events = [];
const lockNumbers = () => [...locks.keys()].map(i => i+1).sort((a,b)=>a-b);
const eventContext = () => ({
  round:round+1, pair:pair.map(t=>t.id), lockedBars:lockNumbers(),
  bpm:tempo(), listen:$('listen').value, strategy:+$('strategy').value
});
function record(action, extra={}) {
  // UI actions are not training labels. Only the active comparisons enter the likelihood.
  events.push({action, ...eventContext(), ...extra});
}
function studyObject() {
  const take = t => ({
    notes:t.notes, transformation:t.spec, lockedBars:(t.locked || []).map(i=>i+1),
    authored:!!t.authored
  });
  return {
    version:2, model:MODEL, ppq:Q, intent, bpm:tempo(), meter, bars,
    tonic:names[key], mode, strategy:+$('strategy').value, round,
    sourceInfo:partInfo, lead:A, source:B, current:pair.map(take), saved:stash.map(take),
    seen:[...seen], visited:loaded, lockedBars:lockNumbers(),
    comparisons:choices.map(({winner,other})=>({winner,other})), events
  };
}
function exportStudy() {
  const data=JSON.stringify(studyObject());
  download(data,'application/json','Counterline.study.json');
  msg('Study exported. Reopen the JSON to resume with the same pair and choices.');
}
function checkedNotes(list, span, limit=360) {
  if (!Array.isArray(list) || !list.length || list.length > limit) throw Error('Invalid note count.');
  let end=0;
  return list.map(({t,d,p,v})=>{
    if (![t,d,p,v].every(Number.isSafeInteger) || t<end || d<1 || t+d>span ||
        p<0 || p>127 || v<1 || v>127) throw Error('Invalid or overlapping MIDI notes.');
    end=t+d;
    return N(t,d,p,v);
  });
}
function readStudy(s) {
  const check=(value,message='Invalid study data.')=>{if(!value) throw Error(message)};
  check(s.version===2 && MODELS_READ.includes(s.model) && s.ppq===Q,
    'Open a Counterline v0.2 study. Earlier exports omit the search history.');
  check(['4/4','3/4','2/4','6/8','9/8','12/8','5/4','7/8'].includes(s.meter));
  check([2,4,8].includes(s.bars) && names.includes(s.tonic) && ['major','minor'].includes(s.mode));
  check(['duet','congregation','instrumental'].includes(s.intent) && [0,1,2].includes(s.strategy));
  check(Number.isInteger(s.bpm)&&s.bpm>=35&&s.bpm<=240&&Number.isInteger(s.round)&&s.round>=0);
  const [num,den]=s.meter.split('/').map(Number);
  const width=4*Q*num/den, span=width*s.bars;
  const lead=checkedNotes(s.lead,span,180), source=checkedNotes(s.source,span,180);
  function barIndices(ns) {
    check(Array.isArray(ns) && ns.length<s.bars && new Set(ns).size===ns.length);
    check(ns.every(x=>Number.isInteger(x)&&x>0&&x<=s.bars));
    return ns.map(x=>x-1);
  }
  function restore(t){
    const notes=checkedNotes(t.notes,span,720), spec=t.transformation;
    check([0,.125,.25,.5,1].includes(spec.entry) && [1,.5,2].includes(spec.speed));
    check([0,-2,2,-4,4].includes(spec.shift) && [0,1,2].includes(spec.shape) &&
          [0,1,2].includes(spec.pulse) && typeof spec.resolve==='boolean');
    return {notes,spec,id:noteKey(notes),locked:barIndices(t.lockedBars),
            authored:!!t.authored,...analyze(notes,lead,source,width,span,spec)};
  }
  check(s.current.length===2 && Array.isArray(s.saved));
  const current=s.current.map(restore),saved=s.saved.map(restore);
  const pins=new Map();
  for(const k of barIndices(s.lockedBars)) {
    const a=slice(current[0].notes,k*width,width), b=slice(current[1].notes,k*width,width);
    check(JSON.stringify(a)===JSON.stringify(b),'Takes disagree on a locked bar.');
    pins.set(k,a);
  }
  const cache=new Map();
  function features(id){
    check(typeof id==='string' && id.length<20000);
    if(cache.has(id)) return cache.get(id);
    const notes=checkedNotes(id.split('|').map(token=>{
      const [t,d,p]=token.split(',').map(Number);
      return N(t,d,p);
    }),span,720);
    check(id===noteKey(notes));
    const x=analyze(notes,lead,source,width,span,{}).x;
    cache.set(id,x);
    return x;
  }
  check(Array.isArray(s.comparisons) && Array.isArray(s.events));
  const history=s.comparisons.map(({winner,other})=>{
    check(winner!==other);
    return {winner,other,delta:diff(features(winner),features(other))};
  });
  check(s.seen.every(id=>typeof id==='string') && s.visited.every(c=>Number.isInteger(c)&&c>=0&&c<9));
  check(s.sourceInfo.length===2&&s.sourceInfo.every(p=>typeof p.file==='string'&&typeof p.track==='string'));
  const idx=names.indexOf(s.tonic);
  const set=buildPool(lead,source,width,span,idx,s.mode,pins);
  check(set.all.length>0);
  return {lead,source,width,span,current,saved,pins,history,idx,set};
}
function resumeStudy(data) {
  const r=readStudy(data); // Validate before touching an in-progress session.
  silence();
  meter=data.meter; bars=data.bars; bar=r.width; L=r.span; key=r.idx; mode=data.mode;
  A=r.lead; B=r.source; partInfo=data.sourceInfo; intent=data.intent;
  original=buildPool(A,B,bar,L,key,mode,new Map()).all[0];
  pair=r.current; stash=r.saved; locks=r.pins; choices=r.history; undo=[];
  events=data.events.slice(); round=data.round; loaded=data.visited.slice(); seen=new Set(data.seen);
  tested=r.set.tested; pool=r.set.all;
  for (const t of pool) t.locked=[...locks.keys()];
  const values={meter,bars,mode,tonic:key,tempo:data.bpm,strategy:data.strategy,intent,listen:'duet'};
  for (const [id,value] of Object.entries(values)) $(id).value=value;
  sources=[A,B].map((notes,i)=>({title:partInfo[i].file,tracks:[{name:partInfo[i].track,notes}],meter,bpm:data.bpm}));
  sources.forEach((s,i)=>{sourceUI(i,s);$('start'+i).value=1;$('shift'+i).value=0});
  $('pending').classList.add('away');$('apply').disabled=true;warn();
  if(matchMedia('(max-width:750px)').matches)$('settings').open=false;
  render('Study restored from excerpts. Undo starts here. Load the original MIDI to change the crop.');
}
function compareCorrection(buffer) {
  const input=readMIDI(buffer);
  if(input.meterChange || (input.meter && input.meter!==meter))throw Error('Use the same single meter as the current study.');
  if(input.tracks.length!==1||input.tracks[0].poly||input.tracks[0].ch===9)
    throw Error('Export just one monophonic, non-drum track from your DAW.');
  const edit=checkedNotes(slice(input.tracks[0].notes,0,L),L);
  const notes=overlayLocked(edit,locks,bar,L);
  if(!notes.length)throw Error('The edit is silent outside the locked bars.');
  const id=noteKey(notes);
  if(id===pair[0].id)throw Error('No new pitches or timing relative to A after applying locks.');
  const spec={entry:0,speed:1,shape:0,shift:0,pulse:0,resolve:false};
  remember();
  record('propose-edit',{parent:pair[0].id,edit:id});
  pair[1]={id,notes,spec,authored:true,locked:[...locks.keys()],...analyze(notes,A,B,bar,L,spec)};
  round++;
  render('Your edit is B. Compare it with A. Only an explicit pick trains the model.');
}
function attachFiles(){
  $('openStudy').onchange=async e=>{
    const f=e.target.files[0]; e.target.value='';if(!f)return;
    try{
      if(f.size>32e6)throw Error('Study exceeds 32 MB.');
      resumeStudy(JSON.parse(await f.text()));
    }catch(err){msg('Could not load study. '+err.message)}
  };
  $('correction').onchange=async e=>{
    const f=e.target.files[0]; e.target.value='';if(!f)return;
    try{
      if(f.size>12e6)throw Error('Export an excerpt under 12 MB.');
      compareCorrection(await f.arrayBuffer());
    }catch(err){msg('Could not compare this edit. '+err.message)}
  };
}
