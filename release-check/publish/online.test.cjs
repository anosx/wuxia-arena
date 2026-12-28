// Run after build.cjs. Test the actual embedded game code in two separate VMs.
const assert=require('node:assert/strict'),fs=require('node:fs')
const script=fs.readFileSync(__dirname+'/dist/index.html','utf8').split('<script>')[1].split('</script>')[0]
const head=script.slice(0,script.indexOf('const $=id'))
const evaluate=()=>new Function(head+';return {OnlineRound,validPlayer,encodePad,decodePad,validPad,readInvite,cleanRoomCode,hasRoomCode,newRoomCode,introTicks,Duel}')()
const A=evaluate(),B=evaluate()
const player=(id,name='Crane')=>({weapon:id===10?2:id,fist:+(id===10),name})
for(let j=0;j<50;j++)assert(A.hasRoomCode(A.newRoomCode()))
assert(A.hasRoomCode(A.cleanRoomCode('k9x7- qr43')))
assert(!A.hasRoomCode('CODE1234'))
assert(!A.validPlayer(player(-1)))
assert(!A.validPlayer(player(4,'<svg>')))
assert(!A.validPlayer({...player(1),weapon:1.5}))
assert.throws(()=>A.readInvite('not a code','offer'))
assert.throws(()=>A.readInvite('WA1-I-'+btoa('v=0\nm=audio 1\na=fingerprint:x\n'),'offer'))
assert.throws(()=>A.readInvite('WA1-R-'+btoa('v=0\nm=application 1\na=fingerprint:x\n'),'offer'))
for(const n of [NaN,-1,404010,3.4,'2',null])assert(!A.validPad(n))
const base=new A.OnlineRound(player(0),player(2),true,'steady')
assert(!base.receive(1,[5]))
assert(!base.receive(0,[1,-1]))
assert(!base.receive(0,Array(9).fill(0)))
assert.equal(base.remote.length,0)
assert.equal(base.view.p.hp,base.view.e.hp)
assert.equal(base.view.p.qi,base.view.e.qi)
assert.equal(base.view.e.cpu,false)
base.update(.04,()=>({button:'cut'}),()=>{})
assert.equal(base.tick,0)
const trade=new A.Duel(0,player(0),()=>{},Math.random,player(0))
trade.p.x=-.6;trade.e.x=.6;trade.p.hp=trade.e.hp=8
for(let i=0;i<18;i++)trade.step(1/60,{button:'jab'},{button:'jab'})
assert.equal(trade.over,'draw')
assert.equal(trade.p.hp+trade.e.hp,0)
const simA=new A.Duel(0,player(0),()=>{},Math.random,player(1))
simA.p.x=-.6;simA.e.x=.6
for(let i=0;i<20;i++)simA.step(1/60,{guard:i>=4},{button:'jab'})
assert.equal(simA.p.hp,273)
assert(simA.e.stun>0)
for(let id=0;id<11;id++){
 const h=player(id),g=player((id+3)%11,'Lotus')
 const left=new A.OnlineRound(h,g,true,'steady'),right=new B.OnlineRound(g,h,false,'shoulder')
 const games=[left,right],outbound=[[],[]]
 let packet=0
 for(let t=0;t<8000&&games.some(r=>!r.sim.over);t++){
  for(let i=0;i<2;i++){
   const r=games[i],messages=outbound[1-i]
   while(messages.length&&messages[0].time<=t){
    const msg=messages.shift()
    if(!r.sim.over)assert(r.receive(msg.first,msg.batch))
   }
   const slow=i?4:2
   if(t%slow)continue
   r.update(slow/120,()=>{
    const n=r.tick+r.local.length
    if(i!==id%2)return n<190?{x:.3,z:-.4,guard:true}:{}
    return {z:-1,button:n%9===0?(r.view.p.qi>=100?'skill':n%2?'cut':'jab'):null}
   },(first,batch)=>outbound[i].push({first,batch,time:t+3+(packet++%8)}))
  }
 }
 assert.equal(left.sim.over,id%2?'lose':'win')
 assert.equal(right.sim.over,left.sim.over)
 assert.notEqual(right.view.over,left.view.over)
 assert.equal(left.tick,right.tick)
 assert.equal(left.view.e.hp,right.view.p.hp)
 assert.equal(right.view.e.hp,left.view.p.hp)
 assert.equal(left.view.e.x,right.view.p.x)
 assert.equal(left.view.p.z,right.view.e.z)
 assert.equal(left.view.p.qi,right.view.e.qi)
}
console.log('Passed 11 paired matches with latency, mixed frame rates, input validation, parry and double KO.')
