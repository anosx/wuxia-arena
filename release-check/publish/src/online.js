// Every browser runs the same host-first simulation. Only quantized controls
// cross the wire. Camera choice, sound and the player's save stay local.
const duelProtocol=1, tickRate=60, introTicks=108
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
  this.view={camera,level:0,reverse:!host,p:host?sim.p:sim.e,e:host?sim.e:sim.p,
   get time(){return sim.time},
   get over(){return !sim.over||host||sim.over==='draw'?sim.over:sim.over==='win'?'lose':'win'}}
  this.view.e.foe=true
  this.pending=[null,null]
  this.local=[];this.remote=[];this.tick=0;this.fraction=0;this.stalled=0
 }
 receive(first,values){
  if(first!==this.tick+this.remote.length||!Array.isArray(values)||!values.length||
    values.length>8||!values.every(validPad)||this.remote.length+values.length>52)return false
  this.remote.push(...values)
  return true
 }
 controls(n,f,o,index){
  const input=decodePad(n,f,o)
  if(input.button)this.pending[index]={button:input.button,until:this.tick+13}
  if(this.pending[index]?.until<this.tick)this.pending[index]=null
  input.button=this.pending[index]?.button
  return input
 }
 advance(mine,theirs){
  const d=this.sim
  if(this.tick++<introTicks)return
  const a=this.controls(this.host?mine:theirs,d.p,d.e,0)
  const b=this.controls(this.host?theirs:mine,d.e,d.p,1)
  const used=d.step(1/tickRate,a,b)
  if(used?.[0])this.pending[0]=null
  if(used?.[1])this.pending[1]=null
  // Normalize minute floating point differences between browser math engines.
  for(const f of [d.p,d.e]){
   for(const k of ['x','z','vx','vz','angle','dx','dz','hp','qi','guard'])f[k]=Math.round(f[k]*1e8)/1e8
  }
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
  for(let j=0;j<n&&!this.sim.over;j++)this.advance(this.local.shift(),this.remote.shift())
 }
}
