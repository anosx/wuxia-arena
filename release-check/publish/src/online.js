// Every browser runs the same host-first simulation. Only quantized controls
// cross the wire. Camera choice, sound and the player's save stay local.
const duelProtocol=1, tickRate=60, introTicks=108, maxPreview=14
const onlineButtons=[null,'jab','cut','skill','dash']
function encodePad({x=0,z=0,guard=false,button}={}){
 const axis=n=>Math.round(clamp(n,-1,1)*100)+100
 return ((axis(x)*201+axis(z))*2+(guard?1:0))*5+Math.max(0,onlineButtons.indexOf(button))
}
function validPad(n){return Number.isInteger(n)&&n>=0&&n<404010}
function decodePad(n,f,o){
 const button=onlineButtons[n%5]
 n=Math.floor(n/5)
 const guard=!!(n%2)
 n=Math.floor(n/2)
 const x=(Math.floor(n/201)-100)/100,z=(n%201-100)/100
 const theta=atan2(f.z-o.z,o.x-f.x)-PI/2,c=cos(theta),s=sin(theta)
 return {x:x*c+z*s,z:z*c-x*s,button,guard}
}
function validPlayer(p){
 return !!p&&typeof p.name==='string'&&/^[\p{L}\p{M}\p{N} _-]{1,16}$/u.test(p.name)&&p.name.trim()&&
  Number.isInteger(p.weapon)&&p.weapon>=0&&p.weapon<arms.length&&(p.fist===0||p.fist===1)
}
class OnlineRound{
 constructor(mine,theirs,host,camera,emit){
  this.host=host
  const sim=this.sim=new Duel(0,host?mine:theirs,emit,()=>.5,host?theirs:mine)
  // The renderer keeps references to these two fighters. Rebuild their
  // unconfirmed movement from the last shared tick, never from a prior guess.
  const preview=this.preview=new Duel(0,host?mine:theirs,()=>{},()=>.5,host?theirs:mine)
  preview.hit=()=>{} // Contacts, hit stop, effects and KO require real input.
  this.view={camera,level:0,reverse:!host,p:host?preview.p:preview.e,e:host?preview.e:preview.p,
   get time(){return preview.time},
   get over(){return !sim.over||host||sim.over==='draw'?sim.over:sim.over==='win'?'lose':'win'}}
  this.view.e.foe=true
  ;(host?sim.e:sim.p).foe=true
  this.lastRemote=encodePad()
  this.displayTick=0
  this.pending=[null,null]
  this.local=[];this.remote=[];this.tick=0;this.fraction=0;this.stalled=0
 }
 // Either channel can win the race. Accept only the contiguous, unseen
 // suffix and let the ordered relay repair any gap on the direct path.
 receiveCopy(first,values){
  if(!Number.isSafeInteger(first)||first<0||!Array.isArray(values)||!values.length||
     values.length>8||!values.every(validPad))return false
  const next=this.tick+this.remote.length,skip=next-first
  return skip>=0&&skip<values.length&&this.receive(next,values.slice(skip))
 }
 receive(first,values){
  if(first!==this.tick+this.remote.length||!Array.isArray(values)||!values.length||
    values.length>8||!values.every(validPad)||this.remote.length+values.length>52)return false
  this.remote.push(...values)
  return true
 }
 controls(n,f,o,index,pending,tick){
  const input=decodePad(n,f,o)
  if(input.button)pending[index]={button:input.button,until:tick+13}
  if(pending[index]?.until<tick)pending[index]=null
  input.button=pending[index]?.button
  return input
 }
 advance(d,mine,theirs,pending,tick){
  if(tick<introTicks)return
  const a=this.controls(this.host?mine:theirs,d.p,d.e,0,pending,tick)
  const b=this.controls(this.host?theirs:mine,d.e,d.p,1,pending,tick)
  const used=d.step(1/tickRate,a,b)
  if(used?.[0])pending[0]=null
  if(used?.[1])pending[1]=null
  for(const f of [d.p,d.e])if(f.action)f.action.startTick??=tick
  if(d!==this.sim)return
  // Normalize minute floating point differences between browser math engines.
  for(const f of [d.p,d.e]){
   for(const k of ['x','z','vx','vz','angle','dx','dz','hp','qi','guard'])f[k]=Math.round(f[k]*1e8)/1e8
  }
 }
 present(){
  const d=this.preview,s=this.sim
  const prev=this.displayTick,px=d.p.x,pz=d.p.z,ex=d.e.x,ez=d.e.z
  d.time=s.time;d.freeze=s.freeze;d.over=s.over
  for(const key of ['p','e']){
   const src=s[key],dst=d[key]
   Object.assign(dst,src)
   // Action clocks and hit counters are mutable. The beat definitions are not.
   if(src.action)dst.action={...src.action}
  }
  const count=s.over?0:Math.min(this.local.length,maxPreview)
  this.displayTick=this.tick+count
  if(s.over)return
  const pending=this.pending.slice()
  // Hold direction and guard. Never repeat a one-shot button on a lost frame.
  const held=this.lastRemote-this.lastRemote%5
  for(let i=0;i<count;i++)this.advance(d,this.local[i],held,pending,this.tick+i)
  // Ease a corrected position over a few renders. Keep the normal speed
  // of a dash intact, and never feed the display offset back into combat.
  const stride=.16*Math.max(1,this.displayTick-prev)
  for(const key of ['p','e']){
   const f=d[key],confirmed=s[key]
   const dx=f.x-(key==='p'?px:ex),dz=f.z-(key==='p'?pz:ez),dist=hypot(dx,dz)
   if(dist>stride&&prev>=introTicks){
    const extra=(dist-stride)*.72/dist
    f.x-=extra*dx;f.z-=extra*dz
   }
   f.qi=confirmed.qi;f.guard=confirmed.guard
  }
 }
 finish(dt){
  this.sim.step(dt)
  this.present()
 }
 update(dt,read,send){
  if(this.sim.over)return
  // Bound the input lead. Bursts during a slow render are batched into one
  // ordered packet, and a network stall never invents an opponent action.
  this.fraction=Math.min(8,this.fraction+dt*tickRate)
  const count=Math.min(Math.floor(this.fraction),22-this.local.length)
  if(count>0){
   const first=this.tick+this.local.length,batch=[]
   for(let j=0;j<count;j++)batch.push(encodePad(first+j<introTicks?{}:read()))
   this.fraction-=count
   this.local.push(...batch)
   send(first,batch)
  }
  const n=Math.min(this.local.length,this.remote.length,8)
  this.stalled=n?0:this.stalled+dt
  for(let j=0;j<n&&!this.sim.over;j++){
   this.lastRemote=this.remote.shift()
   this.advance(this.sim,this.local.shift(),this.lastRemote,this.pending,this.tick++)
  }
  if(n||count)this.present()
 }
}
