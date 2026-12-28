// Deterministic timing test for the bundled PvP client. No wall-clock sleeps.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const src=fs.readFileSync(__dirname+'/dist/index.html','utf8').split('<script>')[1]
const head=src.slice(0,src.indexOf('const $=id'))
const {OnlineRound,encodePad,introTicks,FastInputs,roomMessage,Duel}=new Function(head+
 ';return {OnlineRound,encodePad,introTicks,FastInputs,roomMessage,Duel}')()
const hero={name:'Jade Crane',weapon:0,fist:0},rival={name:'Red Lotus',weapon:0,fist:0}
const idle=encodePad(),frame=1/60
function fight(host=true,emit=()=>{}){
 return new OnlineRound(host?hero:rival,host?rival:hero,host,'steady',emit)
}
for(const side of [false,true]){
 let sounds=0
 const g=fight(side,()=>sounds++),me=side?g.sim.p:g.sim.e
 g.tick=introTicks
 const actor=g.view.p
 g.update(frame,()=>({button:'jab'}),()=>{})
 assert.equal(g.view.p.action.kind,'jab')
 assert.equal(me.action,null)
 assert.equal(sounds,0)
 assert.equal(g.tick,introTicks)
 // A predicted jab cannot register damage or an authoritative KO.
 for(let i=0;i<10;i++)g.update(frame,()=>({}),()=>{})
 assert.equal(g.view.e.hp,273)
 assert.equal(g.view.over,null)
 assert.equal(g.receive(g.tick,[idle]),true)
 g.update(0,()=>({}),()=>{})
 assert.equal(sounds,1)
 assert.equal(actor,g.view.p)
 assert.equal(me.action.t,frame)
 assert(g.view.p.action.t>me.action.t)
 assert.notEqual(g.view.p.action,me.action)
}
const combat=new Duel(0,hero,()=>{},()=>.5,rival)
combat.p.x=-.6;combat.e.x=.6;combat.e.hp=8+1e-12
for(let i=0;i<15;i++)combat.step(frame,{button:'jab'},{})
assert.equal(combat.over,'win')
const start=fight()
start.tick=introTicks
for(let t=0;t<120;t++){
 if(t>=4)assert(start.receive(start.tick,[idle]))
 start.update(frame,()=>({z:t===20?-1:0}),()=>{})
 if(t===20){
  assert(start.view.p.x> -2.55)
  assert.equal(start.sim.p.x,-2.55)
 }
 if(t===24)assert(start.sim.p.x> -2.55)
}

// In-order relay, independent direct route with loss/duplicates/reordering.
// Inject two 150 ms relay stalls. Only first arrivals can advance a tick.
function simulate(direct){
 const games=[fight(true),fight(false)]
 const peers=games.map(game=>({game,phase:'playing',serial:2,relayTick:0}))
 const packets=[[],[]],due=[0,0]
 let visibleStalls=0,confirmedStalls=0,early=0
 for(const s of peers){
  if(!direct)continue
  s.fast=Object.assign(Object.create(FastInputs.prototype),{
   room:s,previous:[],sample:performance.now(),dc:{readyState:'open'},rtt:16
  })
  s.delay=121
 }
 for(let t=0;t<2200&&games.some(g=>!g.sim.over);t++){
  for(let i=0;i<2;i++){
   const g=games[i],s=peers[i]
   if(g.sim.over)continue
   for(const p of packets[i].filter(p=>p.at<=t)){
    if(p.fast){
     s.fast.receive(JSON.stringify(p.msg))
     if(g.tick+g.remote.length>s.relayTick)early++
    }else roomMessage(s,p.msg)
   }
   packets[i]=packets[i].filter(p=>p.at>t)
   const tick=g.tick,shown=g.displayTick
   if(direct)s.fast.send=msg=>{
    if(t%7===1)return
    const copy={at:t+(t%9===2?4:1),msg,fast:true}
    packets[1-i].push(copy)
    if(t%11===4)packets[1-i].push(copy)
   }
   g.update(frame,()=>i?{}:{z:-1,button:'jab'},(first,batch)=>{
    s.fast?.pad(first,batch)
    const delay=(t===142||t===207)?10:t%11===0?7:4
    due[i]=Math.max(due[i],t+delay)
    packets[1-i].push({at:due[i],msg:['pad',2,first,batch]})
   })
   if(t>120&&!g.sim.over){
    if(g.tick===tick)confirmedStalls++
    if(g.displayTick===shown)visibleStalls++
   }
  }
 }
 const [a,b]=games
 assert.equal(a.sim.over,'win')
 assert.equal(b.view.over,'lose')
 assert.equal(a.tick,b.tick)
 assert.equal(a.view.p.hp,b.view.e.hp)
 assert.equal(a.view.e.hp,0)
 assert.equal(visibleStalls,0)
 if(direct)assert(early>0)
 else assert(confirmedStalls>0)
 for(let i=0;i<60;i++){a.finish(frame);b.finish(frame)}
 assert(a.view.e.down>.9&&b.view.p.down>.9)
 assert.equal(a.view.e.x,b.view.p.x)
 return {tick:a.tick,visibleStalls,confirmedStalls}
}
const relay=simulate(false),both=simulate(true)
assert.equal(relay.tick,both.tick)
console.log('Local input visible on first tick. No false damage or duplicated effects. Same KO with relay and lossy direct copies.',{relay,both})
