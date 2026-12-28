// Plum on the Ridge. One continuous musical clock across menus, rounds
// and restarts. Percussion follows the match without restarting the melody.
const instruments=/*INSTRUMENTS*/null
function mountainScore(ctx,room){
 const out=ctx.createGain(),ensemble=ctx.createGain(),battle=ctx.createGain(),storm=ctx.createGain()
 const echo=ctx.createDelay(),reflect=ctx.createGain(),send=ctx.createGain(),soft=ctx.createBiquadFilter()
 echo.delayTime.value=.469;reflect.gain.value=.155;send.gain.value=.85
 soft.type='lowpass';soft.frequency.value=5500
 ensemble.connect(soft).connect(out)
 soft.connect(echo).connect(reflect).connect(out);soft.connect(send).connect(room).connect(out)
 battle.connect(ensemble);storm.connect(ensemble);out.connect(ctx.destination)
 out.gain.value=battle.gain.value=storm.gain.value=0
 const beat=60/88,roots=[45,50,69,50,36],names=['silk','lute','reed','bow','drum']
 const voices=names.map(id=>clipBuffer(id,instruments))
 // Four eight-bar phrases. Each tuple is the onset, pitch and held beats
 // of the bamboo flute. Gaps are answered by the two plucked voices.
 const lines=[
  [[.62,69,1.3],[2,72,.44],[2.5,74,2.48,-85]],[],
  [[0,72,1.4],[1.5,69,.45],[2,67,1.66]],[[.5,65,.63],[1.25,67,.58],[2,69,1.68,-105]],
  [[0,62,2.15]],[[2.5,65,.38],[3,67,.9]],
  [[0,69,1.7],[1.75,72,.7],[2.5,69,1.22]],[[0,67,1.78,-65]],
  [[0,62,1],[1,65,.4],[1.5,67,.48],[2,69,2.68,-145]],[[3,72,.62]],
  [[0,74,1.4],[1.5,77,.5],[2,74,1.85]],[[0,72,1.17],[1.25,69,1.68]],
  [[.5,67,1.41],[2,65,.5],[2.5,62,1.82]],[[1,60,.83],[2,62,2.8,-92]],
  [],[[1.5,65,.4],[2,67,1.3],[3.5,69,.42]],
  [[0,74,2.04,-120],[2.5,72,.68],[3.25,69,1.62]],[[2,67,.7],[3,69,.74]],
  [[0,72,1.33],[1.5,74,.82],[2.5,77,1.69,-84]],[[.5,74,.8],[1.5,72,.35],[2,69,1.36]],
  [[0,67,1.7],[2,62,1.24]],[[1,65,.45],[1.5,67,.38],[2,69,1.95]],
  [[0,72,.7],[.75,74,1.1],[2,72,.62],[3,69,.6]],[[0,67,2.84,-106]],
  [],[[.5,69,.62],[1.25,72,.7],[2,74,2.9,-148]],
  [[2,72,.72],[3,69,.86]],[[0,67,1.95],[2.25,65,.5],[3,62,2.12]],
  [],[[.5,60,1.16],[2,62,3,-100]],
  [[2,65,.75],[3,67,.43],[3.5,65,.5]],[[0,62,2.41,-46]]
 ]
 const chords=[
  [38,45,50,57,65,69],[34,41,46,53,62,65],[41,48,53,57,60,69],[36,43,48,55,62,67],
  [38,45,50,53,57,65],[31,38,43,50,58,62],[34,41,46,53,60,65],[36,43,48,55,60,67]
 ]
 let next=ctx.currentTime+.035,bar=0,timer=null
 function measure(t,b){
  function play(i,when,pitch,len,vol,pan,bus=ensemble,bend=0){
   const node=ctx.createBufferSource(),env=ctx.createGain(),stereo=ctx.createStereoPanner()
   const at=t+when*beat,d=len*beat,attack=Math.min(d*.34,[.004,.003,.099,.7,.003][i])
   const release=Math.min(d*.43,[.3,.21,.18,.79,.2][i])
   node.buffer=voices[i];node.playbackRate.value=2**((pitch-roots[i])/12)
   if(bend){
    node.detune.setValueAtTime(bend,at)
    node.detune.setTargetAtTime(0,at+.018,.045)
   }
   const gain=env.gain
   gain.setValueAtTime(0,at);gain.linearRampToValueAtTime(vol,at+attack)
   gain.linearRampToValueAtTime(vol*(i===2?.8:1),at+d-release)
   gain.linearRampToValueAtTime(0,at+d)
   stereo.pan.value=pan;node.connect(env).connect(stereo).connect(bus)
   node.start(at);node.stop(at+d+.015)
  }
  const h=chords[b%8],lift=b>=8&&b<24
  play(3,0,h[0],5.16,.162,-.24)
  play(3,.08,h[1],4.8,.092,.41)
  play(3,.19,h[2],4.64,.061,-.51)
  play(0,.005,h[2],4.1,.169,-.39)
  play(0,.077,h[3],3.45,.123,-.21)
  play(0,1.52,h[4],2.52,.09,.34)
  play(0,2.51,h[3],2.5,.091,-.19)
  if(b%2===1||!lines[b].length){
   play(0,2.98,h[5],2.28,.1,.36)
   play(0,3.52,h[4],1.82,.088,.22)
  }
  if([3,7,15,23,30].includes(b)){
   ;[50,53,57,60,62,65,69].forEach((n,i)=>play(0,3.45+i*.073,n,1.67,.062+i*.005,-.55+i*.16))
  }
  for(const [start,n,len,bend] of lines[b])play(2,start,n,len,n>74?.081:.094,.12,ensemble,bend??-22)
  const rhythm=lift?[0,.75,1.5,2,2.5,3.25,3.5]:[0,1.5,2.75]
  rhythm.forEach((w,i)=>play(1,w,h[2+[0,1,2,1,3,2,1][i]],1.92,i%2?.074:.102,.52,battle))
  play(4,0,35,2.6,.23,-.07,battle)
  play(4,2.51,40,1.65,.141,.19,battle)
  if(b%2===1)play(4,3.47,43,1.1,.096,-.24,battle)
  for(const w of [.76,1.51,2,3,3.74])play(4,w,w===2?33:45,1.6,w===2?.215:.116,w<2?.32:-.31,storm)
 }
 function schedule(until=ctx.currentTime+1.65){
  // Skip unheard bars after browser throttling instead of firing old notes.
  if(next<ctx.currentTime-.1)next=ctx.currentTime+.035
  while(next<until){measure(next,bar);bar=(bar+1)%lines.length;next+=beat*4}
 }
 function levels(volume,fighting,boss){
  out.gain.setTargetAtTime(volume,ctx.currentTime,volume===0?.018:.19)
  battle.gain.setTargetAtTime(fighting?1:0,ctx.currentTime,.35)
  storm.gain.setTargetAtTime(boss?1:0,ctx.currentTime,.56)
  if(volume>0&&timer===null){schedule();timer=setInterval(()=>schedule(),350)}
  if(volume===0&&timer!==null){clearInterval(timer);timer=null}
 }
 return {levels,schedule}
}
