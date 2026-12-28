// Verify the built offline artifact. Use real matrices and poses, no external dependencies.
const fs=require('node:fs'),assert=require('node:assert/strict')
const script=fs.readFileSync(__dirname+'/dist/index.html','utf8').split('<script>')[1].split('</script>')[0]
const head=script.slice(0,script.indexOf('const $=id'))
const {Duel,T,buildFighter,makeMove,defaults,roster,finishers,samples,Stage,V,distance,courtyardSurround,instruments}=
 new Function('document',head+';return {Duel,T,buildFighter,makeMove,defaults,roster,finishers,samples,Stage,V,distance,courtyardSurround,instruments}')({getElementById:()=>({style:{}})})
assert.equal(new Set(finishers.map(f=>f[0])).size,10)
const bank=Object.values(samples.bank)
assert.equal(bank.length,25)
assert.equal(new Set(bank).size,bank.length)
for(const raw of bank){
 const bytes=Buffer.from(raw,'base64')
 let peak=0
 for(let j=0;j<bytes.length;j+=2)peak=Math.max(peak,Math.abs(bytes.readInt16LE(j)))
 assert(peak>30000&&peak<32000)
}
let count=0,frames=0
for(let i=0;i<10;i++){
 const scene=new T.Scene(),d=new Duel(i,defaults()),e=d.e,actor=buildFighter(scene,e)
 const set=roster(i,i===9)
 assert.equal(new Set(set).size,7+Math.min(7,i)+(i===9?1:0))
 for(const kind of [...set,'finisher']){
  const a=makeMove(e,kind,i)
  assert(a.beats.every((b,k)=>b.at>0&&b.at<a.total&&(!k||b.at>a.beats[k-1].at)))
  assert(Math.abs(a.beats.reduce((v,b)=>v+b.dmg,0)-a.dmg)<1e-5)
  e.action=a;count++
  for(a.t=0;a.t<a.total;a.t+=1/60){
   actor.pose(a.t,1/60);frames++
   for(let limb of actor.limbs){
    assert(Math.abs(limb.shoulder.position.distanceTo(limb.elbow.position)-.363)<.0001)
    assert(Math.abs(limb.hand.position.distanceTo(limb.elbow.position)-.362)<.0001)
    assert(Math.abs(limb.upper.scale.y-.481)<.0001)
    assert(Math.abs(limb.lower.scale.y-.491)<.0001)
   }
   assert(Number.isFinite(actor.trace.tip.length()+actor.trace.strength))
  }
 }
 // Trigger the last stand with an otherwise lethal hit, keep attacking during its
 // wind-up and ensure it plays exactly once, including its last contact.
 const trace=[],test=new Duel(i,defaults(),(evt,f,a)=>{if(f.cpu&&a?.fin)trace.push(evt)},()=>.25)
 const enemy=test.e,p=test.p
 enemy.hp=3;enemy.rage=i===9;enemy.x=1;p.x=0
 test.hit(p,enemy,{...makeMove(p,'cut',i),landed:1})
 assert(enemy.finalPending&&enemy.hp>0)
 let escape=false
 for(let k=0;k<800&&!test.over;k++){
  test.step(.01,{button:'jab'})
  if(enemy.action?.fin&&enemy.action.landed===enemy.action.hits)escape=true
 }
 assert(escape&&enemy.finalUsed&&test.over==='win','Finisher failed on chapter '+(i+1))
 assert.equal(trace.filter(e=>e==='windup').length,1)
 assert.equal(trace.filter(e=>e==='swing').length,finishers[i][1].split(' ').length)
 // Last stands can miss, including the boss shockwave.
 const avoid=new Duel(i,defaults())
 avoid.p.x=0;avoid.e.x=1.2;avoid.e.finalPending=true
 for(let k=0;k<295;k++)avoid.step(.01,{x:-1,button:k===83?'dash':null})
 assert(avoid.e.finalUsed&&avoid.p.hp===avoid.p.max,'Dodge on chapter '+(i+1))
}
const d=new Duel(0,defaults())
for(const f of [d.p,d.e])d.shift(f,98,-104)
assert(d.p.x>90&&d.e.z<-99)
const mock=()=>({position:V(),scale:V(),material:{},target:{position:V()}})
const stage=Object.assign(Object.create(Stage.prototype),{
 duel:d,cast:[],particles:[],focus:V(),camera:new T.PerspectiveCamera(48,1,.065,98),
 renderer:{render(scene,cam){cam.updateMatrixWorld(true)}},ring:mock(),flare:{intensity:0},sun:mock(),floor:mock(),
 yaw:0,zoom:2.9,side:1.6,punch:0,shake:0
})
stage.resetView()
d.camera='shoulder'
let views=0
for(const aspect of [.48,.68,1.33,1.78,2.3]){
 stage.camera.aspect=aspect
 for(const range of [1,1.4,2.6,5.2,12]){
  for(let j=0;j<8;j++){
   const x=Math.cos(j*.77),z=Math.sin(j*.77)
   d.e.x=d.p.x+x*range;d.e.z=d.p.z+z*range
   stage.resetView()
   stage.draw(0,0)
   const cam=stage.camera
   assert(x*(cam.position.x-d.p.x)+z*(cam.position.z-d.p.z)<-1.6)
   for(let f of [d.p,d.e]){
    let projected=V(f.x,1.52,f.z).project(cam)
    assert(Math.hypot(projected.x,projected.y)<1.05,[aspect,range,f.cpu,projected.x,projected.y].join(' '))
   }
   views++
  }
 }
}
console.log('Passed '+count+' attack timelines, '+frames+' rig poses, 10 finishers, 25 audio clips and '+views+' camera positions.')

d.camera='steady'
const resetAnchor=()=>{
 stage.resetView()
 d.p.x=-2.55;d.p.z=0;d.e.x=2.55;d.e.z=0;d.p.down=0
 stage.camera.aspect=1.78
 stage.draw(0,0)
}
resetAnchor()
const lock=stage.camera.matrixWorld.clone(),projection=stage.camera.projectionMatrix.clone()
d.e.action=makeMove(d.e,'finisher',0)
for(let k=0;k<=120;k++){
 const q=k/120
 d.p.x=-2.55+2*q;d.e.x=2.55-2*q;d.p.z=Math.sin(q*6.28)*.6;d.e.z=-d.p.z*.6
 d.e.action.t=q*d.e.action.total;d.p.walk=k;d.p.stride=1
 stage.draw(1/60,k/60)
 assert(stage.camera.matrixWorld.equals(lock)&&stage.camera.projectionMatrix.equals(projection),'Camera moved in center court')
 assert.equal(stage.floor.position.length(),0)
}
d.e.action=null
let steady=0
for(const aspect of [.48,.68,1.33,1.78,2.3]){
 for(const range of [1,1.4,2.6,5.2,12]){
  for(let j=0;j<12;j++){
   stage.resetView();stage.camera.aspect=aspect
   d.p.x=-62;d.p.z=41;d.e.x=d.p.x+Math.cos(j*.53)*range;d.e.z=d.p.z+Math.sin(j*.53)*range
   stage.draw(0,0)
   const cam=stage.camera
   for(let f of [d.p,d.e]){
    const screen=V(f.x,1.5,f.z).project(cam)
    assert(Math.abs(screen.x)<1&&Math.abs(screen.y)<1,JSON.stringify({aspect,range,j,screen}))
   }
   assert.equal(stage.floor.position.length(),0);steady++
  }
 }
}
console.log('Passed 121 locked frames and '+steady+' framing tests in Steady view.')

// Every triangle lies wholly outside the 28 x 28 inlay. Check exact coverage
// as well so that a missing row of paving can't masquerade as a fix.
const g=courtyardSurround(),pos=g.attributes.position
let area=0
for(let i=0;i<g.index.count;i+=3){
 const pts=[0,1,2].map(j=>V().fromBufferAttribute(pos,g.index.getX(i+j)))
 assert(['x','y'].some(axis=>[1,-1].some(sign=>pts.every(v=>sign*v[axis]>=14))))
 area+=new T.Triangle(...pts).getArea()
}
assert.equal(area,28028**2-28**2)
for(const aspect of [.48,.77,1.33,1.78,2.2]){
 for(let j=0;j<36;j++){
  stage.resetView();stage.camera.aspect=aspect
  let pans=0
  for(let i=0;i<440;i++){
   const travel=4.35*Math.min(i,300)/60,a=j*Math.PI/18
   d.p.x=travel*Math.cos(a)-1.13;d.e.x=d.p.x+2.26
   d.p.z=d.e.z=travel*Math.sin(a)
   const before=stage.pan
   stage.draw(1/60,i/60)
   if(!before&&stage.pan)pans++
   for(const f of [d.p,d.e]){
    const chest=V(f.x,1.2,f.z).project(stage.camera),feet=V(f.x,0,f.z).project(stage.camera)
    assert(Math.abs(chest.x)<1&&Math.abs(feet.y)<1)
   }
  }
  assert.equal(pans,1)
  assert.equal(stage.pan,null)
 }
}
for(const id of ['silk','lute','reed','bow','drum']){
 const pcm=Buffer.from(instruments.bank[id],'base64')
 assert(pcm.length>instruments.rate&&pcm.some(n=>n!==0)&&!samples.bank[id])
}
console.log('Passed floor coverage, 180 sustained camera paths and five music voices.')
