// Both alternatives share the same timbres, velocity curve and signal chain.
let context,timer=0;
function mixGraph(ctx){
 let dry=ctx.createGain(),send=ctx.createGain(),echo=ctx.createDelay(.5),wet=ctx.createGain(),main=ctx.createGain();
 dry.gain.value=.91;dry.connect(main);dry.connect(send);send.gain.value=.19;echo.delayTime.value=.145;
 send.connect(echo);echo.connect(main);wet.gain.value=.19;echo.connect(wet);wet.connect(echo);
 let limit=ctx.createDynamicsCompressor();limit.threshold.value=-12;limit.knee.value=8;limit.ratio.value=3;limit.attack.value=.008;limit.release.value=.19;
 main.connect(limit);limit.connect(ctx.destination);
 let pipes=[false,true].map(c=>{
  let p=ctx.createStereoPanner(),lp=ctx.createBiquadFilter();
  lp.type='lowpass';lp.frequency.value=c?2350:3900;p.pan.value=c?.19:-.18;
  p.connect(lp);lp.connect(dry);return p;
 });
 const waves=[[0,1,.22,.09,.006,.025],[0,1,.37,.21,.12,.07,.04,.025,.019]].map(d=>ctx.createPeriodicWave(new Float32Array(d.length),Float32Array.from(d)));
 return {main,pipes,waves};
}
function playNotes(ctx,graph,part,k,t0,bpm){
 for(let n of part){
  const t=t0+n.t/Q*60/bpm,d=Math.max(.012,n.d/Q*60/bpm),att=Math.min(d*.24,k?.037:.013),end=t+d*.96;
  let gain=ctx.createGain(),vol=(n.v/127)**.62*(k?.29:.235),p=gain.gain;
  p.setValueAtTime(.00001,t);p.linearRampToValueAtTime(vol,t+att);
  p.exponentialRampToValueAtTime(vol*(k?.79:.46),end);p.exponentialRampToValueAtTime(.00001,end+Math.min(k?.24:.40,d*1.22));
  gain.connect(graph.pipes[k]);
  let osc=ctx.createOscillator();osc.setPeriodicWave(graph.waves[k]);osc.frequency.value=440*2**((n.p-69)/12);osc.connect(gain);osc.start(t);osc.stop(end+.44);
 }
}
function silence(){
 cancelAnimationFrame(timer);
 if(aud){
  let g=aud.main,now=context.currentTime;
  g.gain.cancelScheduledValues(now);g.gain.setValueAtTime(1,now);g.gain.linearRampToValueAtTime(0,now+.018);
  setTimeout(()=>{g.disconnect()},50);aud=null;
 }
 for(let i of [0,1])$('take'+i).classList.remove('live');
}
async function listenTo(which){
 silence();
 try{
  if(!context)context=new (window.AudioContext||window.webkitAudioContext)();
  if(context.state==='suspended')await context.resume();
  const ctx=context,bpm=tempo(),section=L/Q*60/bpm,listen=$('listen').value,g=mixGraph(ctx);
  aud=g;
  let start=ctx.currentTime+.05,gap=.47;
  which.forEach((i,k)=>{
   let t=start+k*(section+gap);
   if(listen!=='line')playNotes(ctx,g,A,0,t,bpm);
   if(listen!=='lead')playNotes(ctx,g,pair[i].notes,1,t,bpm);
  });
  function tick(){
   if(aud!==g)return;
   let t=ctx.currentTime-start;
   if(t>(section+gap)*which.length){silence();return}
   which.forEach((i,k)=>{
    let phase=(t-k*(section+gap))/section;
    $('take'+i).classList.toggle('live',phase>=0&&phase<1);
    $('roll'+i).querySelector('i').style.left=bound(phase*100,0,100)+'%';
   });
   timer=requestAnimationFrame(tick);
  }
  tick();
 }catch(e){msg('Audio unavailable. Open the downloaded file in Chrome, Edge or Safari. '+e.message)}
}
buildUI();demo();
