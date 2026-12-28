const fs=require('node:fs'),assert=require('node:assert/strict')
const html=fs.readFileSync(__dirname+'/dist/index.html','utf8')
const code=html.split('<script>')[1].split('</script>')[0]
new Function(code)
const moduleCode=code.slice(0,code.indexOf('const $=id'))
const {Duel,masters,arms,defaults,distance,reward,equip,buildFighter,T,techniques}=new Function(moduleCode+';return {Duel,masters,arms,defaults,distance,reward,equip,buildFighter,T,techniques}')()
assert.equal(new Set(masters.map(m=>m.style)).size,10)
assert.equal(new Set(masters.map(m=>m.weapon)).size,10)
const s=defaults()
assert.equal(s.jade,0);assert(!equip(s,1))
assert(equip(s,2,0));assert(equip(s,2,1));assert.equal(s.fist,1)
assert(!equip(s,2,2));assert(equip(s,0))
for(let l=0;l<10;l++){
 const {jade,fresh}=reward(s,l)
 assert(fresh);assert.equal(s.cleared,l+1);assert.equal(jade,40+l*5)
 if(l===1){
  assert(equip(s,1));assert.equal(s.jade,20)
  assert(equip(s,0));assert(equip(s,1));assert.equal(s.jade,20)
 }
}
assert.equal(reward(s,0).jade,10);assert.equal(s.cleared,10)
assert(equip(s,9));assert.equal(s.weapon,9)
for(let l=0;l<10;l++){
 const d=new Duel(l,{...s,weapon:l})
 const scene=new T.Scene()
 for(let f of [d.p,d.e]){
  const actor=buildFighter(scene,f)
  for(let move of f.cpu?[...techniques,'skill']:['jab','jab','jab','cut','cut','skill']){
   f.qi=100;f.action=null;d.start(f,move)
   for(let k=0;k<=6;k++){f.action.t=f.action.total*k/6;actor.pose(k/4);scene.updateMatrixWorld(true)
    actor.figure.traverse(node=>{assert(node.matrixWorld.elements.every(Number.isFinite))})}
  }
 }
}
let duel=new Duel(0,defaults())
duel.p.x=-.6;duel.e.x=.6
duel.start(duel.e,'cut')
duel.e.action.t=duel.e.action.wind-.01
duel.step(.01,{guard:true})
assert(duel.e.stun>0);assert.equal(duel.p.hp,duel.p.max)
duel=new Duel(0,defaults());duel.p.x=-.6;duel.e.x=.6
duel.start(duel.e,'cut');duel.e.action.t=duel.e.action.wind-.01;duel.step(.01,{button:'dash'})
assert.equal(duel.p.hp,duel.p.max);assert(duel.p.inv>0)
let enraged=0
function run(l,control,seed,fist=0,weapon=0){
 const d=new Duel(l,{fist,weapon},type=>{if(type==='rage')enraged++},()=>((seed=seed*16807%2147483647)/2147483647))
 let t=0,waiting=0,guardTime=0
 for(;t<9000&&!d.over;t++){
  let {p,e}=d,dist=distance(p,e),dx=(e.x-p.x)/dist,dz=(e.z-p.z)/dist
  let i={},remaining=e.action?e.action.wind-e.action.t:1
  if(control){
   if(dist>p.weapon.range){i.x=dx;i.z=dz}
   if(control==='jab'){i.x=dx;i.z=dz;i.button='jab'}
   if(control==='heavy'||control==='mash')i.button=control==='mash'?(Math.floor(t/40)%3?'jab':'cut'):'cut'
   if(control==='play'&&!p.action&&p.stun<=0&&!p.dash){
    if(e.action&&remaining>.01&&remaining<.11){
     if(e.action.ki)i.button='dash'
     else i.guard=true
    }else if(dist<=p.weapon.range+.38&&remaining>.46){
     i.button=p.qi>=100?'skill':dist>1.6?'cut':'jab'
    }else if(remaining<0&&dist<2.4)i.button='cut'
   }
  }
  d.step(.01,i)
  assert(Number.isFinite(p.x+e.z+p.hp+e.hp))
 }
 return [d.over,Math.round(d.p.hp),Math.round(d.e.hp),t/100]
}
for(let l=0;l<10;l++){
 let results=[l+1]
 for(let strategy of [null,'jab','heavy','mash','play']){
  const resultsFor=[]
  for(let k=1;k<=28;k++)resultsFor.push(run(l,strategy,k*345))
  if(!strategy)assert(resultsFor.every(r=>r[0]==='lose'))
  if(strategy==='play')assert(resultsFor.some(r=>r[0]==='win'))
  results.push((strategy||'idle')+': '+resultsFor.filter(r=>r[0]==='win').length+'W '+ Math.floor(resultsFor.reduce((s,r)=>s+r[1],0)/28)+'hp '+(resultsFor.reduce((s,r)=>s+r[3],0)/28).toFixed(1)+'s')
 }
 console.log(results.join(' | '))
}
assert(enraged>0)
console.log('Passed 1,400 simulated duels, 20 character rigs, chapter rewards, equipment, dodge, parry and boss phase change.')
