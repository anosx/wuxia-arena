const samples=/*FOLEY*/null
let sound,soundtrack,mixBus,direct,reflections,windBus,clips={}
function listenLevel(){
 if(!sound)return
 const at=sound.currentTime,playing=mode==='fight'&&!overlay
 mixBus.gain.setTargetAtTime(save.muted||document.hidden?0:(save.volume??.85),at,.02)
 const music=save.muted||document.hidden?0:(save.music??.65)*(overlay==='pause'?.54:playing?.94:1)
 soundtrack?.levels(music,playing,playing&&duel?.level===9)
 windBus.gain.setTargetAtTime(playing?.075:0,at,.31)
}
function audioSpace(){
 const ctx=sound,rate=ctx.sampleRate
 mixBus=ctx.createGain();direct=ctx.createGain();reflections=ctx.createGain();windBus=ctx.createGain()
 windBus.gain.value=0
 const limiter=ctx.createDynamicsCompressor()
 limiter.threshold.value=-12;limiter.knee.value=9;limiter.ratio.value=6;limiter.attack.value=.002;limiter.release.value=.117
 direct.gain.value=1.36;direct.connect(limiter);limiter.connect(mixBus);mixBus.connect(ctx.destination)
 const impulse=ctx.createBuffer(2,Math.ceil(rate*1.61),rate)
 const air=ctx.createBuffer(2,rate*7,rate)
 for(let s=0;s<2;s++){
  const pcm=impulse.getChannelData(s),wind=air.getChannelData(s)
  let h=0,lo=0,slow=0
  for(let i=0;i<pcm.length;i++){
   const sec=i/rate;h+=.37*(Math.random()*2-1-h)
   pcm[i]=sec<.021?0:h*.067*Math.exp(-sec*4.8)
  }
  for(const [offset,gain] of [[.028,.55],[.061,.4],[.108,.22],[.186,.12]])pcm[Math.round((offset+Math.random()*.018)*rate)]+=gain
  for(let i=0;i<wind.length;i++){
   const x=Math.random()*2-1
   lo+=.061*(x-lo);slow+=.014*(x-slow)
   wind[i]=((lo-slow)*.702+slow*1.57)*(.71+.2*sin(TAU*i/wind.length+s)+.09*sin(TAU*3*i/wind.length))
  }
  const n=Math.floor(rate*.039)
  for(let i=0;i<n;i++)wind[i]=mix(wind[wind.length-n+i],wind[i],i/n)
 }
 const echo=ctx.createConvolver();echo.normalize=false;echo.buffer=impulse
 reflections.gain.value=.29;reflections.connect(echo).connect(limiter)
 const breeze=ctx.createBufferSource();breeze.buffer=air;breeze.loop=true;breeze.loopEnd=air.duration-.039
 breeze.connect(windBus).connect(limiter);breeze.start()
 const hall=ctx.createConvolver();hall.normalize=false;hall.buffer=impulse
 soundtrack=mountainScore(ctx,hall)
 listenLevel()
}
function unlock(){
 if(save.muted)return
 try{
  if(!sound){
   sound=new AudioContext({latencyHint:'interactive'})
   audioSpace()
  }
  if(sound.state==='suspended')sound.resume().catch(()=>{})
 }catch{sound=null}
}
function clipBuffer(id,source=samples){
 if(!clips[id]){
  const raw=atob(source.bank[id]),buffer=sound.createBuffer(1,raw.length/2,source.rate),ch=buffer.getChannelData(0)
  for(let i=0;i<ch.length;i++)ch[i]=((raw.charCodeAt(i*2)+raw.charCodeAt(i*2+1)*256)<<16>>16)/32768
  clips[id]=buffer
 }
 return clips[id]
}
function fx(type,f,a){
 if(!sound||save.muted||document.hidden)return
 const actor=a?.source||f
 const kind=actor?.weapon?.kind,form=a?.form
 const metal=['sword','dual','dao','claw'].includes(kind),heavy=['glaive','axe'].includes(kind)
 const pole=['staff','spear','tonfa'].includes(kind)
 const armed=bladeForms.has(form)&&kind!=='fist'||form==='hammer'&&kind==='tonfa'
 const big=a?.ki||a?.breaks
 const boot=kicks.has(form)
 let pan=0,volume=1
 if(stage&&f&&duel){
  const p=V(f.x,1.14,f.z).project(stage.camera)
  pan=clamp(p.x*.81,-.81,.81)
  if(!Number.isFinite(pan))pan=0
  volume=f.cpu?clamp(1.13-distance(duel.p,duel.e)*.068,.33,1):1
 }
 const start=sound.currentTime+.002
 function play(id,gain,speed=1,delay=0,wet=.58,travel=0){
  const node=sound.createBufferSource(),level=sound.createGain(),send=sound.createGain()
  const track=sound.createStereoPanner(),time=start+delay
  node.buffer=clipBuffer(id)
  node.playbackRate.value=speed*(.946+Math.random()*.107)
  level.gain.value=volume*gain*(.932+.124*Math.random())
  track.pan.setValueAtTime(clamp(pan-travel,-1,1),time)
  if(travel)track.pan.linearRampToValueAtTime(clamp(pan+travel,-1,1),time+.195)
  send.gain.value=wet
  node.connect(level).connect(track);track.connect(direct);track.connect(send).connect(reflections)
  node.onended=()=>{node.disconnect();level.disconnect();track.disconnect();send.disconnect()}
  node.start(time)
 }
 if(type==='ui')play('toggle',.134,1.07)
 if(type==='equip'){play('steel',.19,1.23);play('cloth',.096,1.29)}
 if(type==='start'){play('gong',.411,.96,0,1);play('blade',.234,.92,.87)}
 if(type==='step'){
  play('step',.177*a.strength,f.foot%2?.932:1.084,0,.29)
  if(a.strength>.92||Math.random()<.3)play('grit',.069,1,.013,.16)
  if(f.foot%2===1)play('cloth',.057,.83)
 }
 if(type==='dodge'){play('dash',.48,1.04,0,.63,f.dz*.24);play('grit',.211,.84,.16);play('cloth',.17,1.24)}
 if(type==='windup'){
  play('cloth',big?.095:.048,boot?.82:1.14)
  if(a.ki)play('focus',a.fin?.483:.36,clamp(.795/a.wind,.7,2.6),0,1.06)
  if(a.fin)play('gong',.28,.84,0,1.185)
 }
 if(type==='swing'){
  const edge=armed?(form==='stab'||form==='lunge'?'pierce':heavy?'axe':pole?'staff':'blade'):boot?'leg':'glove'
  const speed=clamp(({glove:.065,blade:.094,leg:.11,staff:.123,axe:.148,pierce:.083})[edge]/Math.min(.14,a.wind*.54),.79,1.35)
  play(edge,armed?.43:boot?.377:.298,speed,0,.62,(form==='reverse'||form==='punch'?1:-1)*.179)
  if(big||a.landed===1&&Math.random()<.43)play('breath',big?.239:.164,actor.cpu?1.12-actor.school.id*.037:1.05,.009,.34)
  if(a.ki&&a.landed===a.hits)play('wave',a.fin?.21:.30,.97,.098,.99)
 }
 if(type==='impact'){
  const final=a.landed===a.hits
  play(boot||big?'thump':form==='punch'||form==='thrust'?'palm':'knuckle',final?.72:.51,boot?.916:1,0,.41)
  if(armed&&(metal||heavy))play('slice',.48,heavy?.782:1.06,.006)
  if(armed&&metal)play('edge',.294,kind==='dao'?.844:1.013,.016,.813)
  if(armed&&pole)play('wood',.537,kind==='staff'?.96:1.13)
  if(armed&&heavy)play('steel',.269,.686,.013)
  if(a.fin&&final)play('wave',.33,.76,.038,1.03)
  if(final&&Math.random()<.5)play('breath',.145,.82,.042)
 }
 if(type==='land'){play('step',.266,.75);play('grit',.143,.92,.038);play('cloth',.093,1.07)}
 if(type==='block'){
  play(armed?(pole?'wood':'steel'):'palm',.539,big?.84:1,0,.881)
  play('thump',.279,.91)
 }
 if(type==='parry'){
  if(a.source?.weapon.kind==='staff'||a.source?.weapon.kind==='tonfa')play('wood',.392,1.17)
  play('deflect',.679,1,0,1.22);play('glove',.31,1.11)
 }
 if(type==='broken')play('shatter',.543,.91,0,1)
 if(type==='rage'){play('gong',.42,.74,0,1.54);play('wave',.431,.82)}
 if(type==='ko'){
  play('wave',.405,.74,0,1.2);play('fall',.62,.92,.548,1.031)
  if(f.weapon.kind!=='fist')play(f.weapon.kind==='staff'?'wood':'steel',.264,.79,.616,.83)
 }
}
