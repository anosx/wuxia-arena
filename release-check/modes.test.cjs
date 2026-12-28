const assert=require('node:assert/strict'),fs=require('node:fs')
const code=fs.readFileSync(__dirname+'/dist/index.html','utf8').split('<script>')[1].split('</script>')[0]
const {Contest,defaults,restoreSave,equip,Duel,arms,makeMove,buildFighter,T}=new Function(code.slice(0,code.indexOf('const $=id'))+';return {Contest,defaults,restoreSave,equip,Duel,arms,makeMove,buildFighter,T}')()
const old=restoreSave({style:9,styles:[0,2,9],weapon:5,weapons:[0,5],cleared:5,jade:188,muted:true})
assert.deepEqual([old.weapon,old.cleared,old.jade,old.muted],[5,5,188,true])
assert.deepEqual(old.weapons,[0,2,5])
const profiles=new Set(),skills=new Set(),lights=new Set(),heavies=new Set()
const damage=[8,9,14,19,19,40],cycles=[.344,.344,.543,.651,.651,1.395]
assert.equal(old.music,.65)
assert.equal(restoreSave({music:0}).music,0)
assert.equal(restoreSave({music:3}).music,1)
for(let id=0;id<=10;id++){
 const weapon=id===10?2:id,fist=Number(id===10),s=defaults()
 assert.equal(s.jade,0)
 const price=arms[weapon].cost
 if(price)assert(!equip(s,weapon))
 s.jade=price
 assert(equip(s,weapon,fist)&&equip(s,weapon,fist))
 assert.equal(s.jade,0)
 const d=new Duel(0,restoreSave(JSON.parse(JSON.stringify(s))))
 const p=d.p
 assert.equal(p.weapon.id,weapon)
 if(weapon===2)assert.equal(p.school.style,fist?'Drunken Fist':'Wing Chun')
 assert(!d.start(p,'signature'))
 const actor=buildFighter(new T.Scene(),p)
 const attacks=[]
 for(let kind of ['jab','jab','jab','cut','cut','skill']){
  p.action=null;p.qi=100;assert(d.start(p,kind))
  const a=p.action
  const n=attacks.length
  assert.equal(a.dmg,damage[n])
  assert.equal(a.beats.reduce((sum,beat)=>sum+beat.dmg,0),damage[n])
  assert(Math.abs(a.total-cycles[n])<1e-8)
  // Apply the real collision routine at contact distance, in isolation.
  const test=new Duel(0,s)
  test.p.x=0;test.e.x=1
  let freeze=0
  a.beats.forEach((b,i)=>{
   test.hit(test.p,test.e,{...a,...b,landed:i+1})
   freeze+=test.freeze
  })
  assert.equal(test.e.max-test.e.hp,damage[n])
  if(kind==='skill')assert(Math.abs(freeze-.092)<1e-8)
  assert(Number.isFinite(a.total+a.range+a.dmg)&&a.range>0)
  attacks.push(a.beats.map(b=>b.form).join(' '))
  if(kind==='skill'){assert.equal(p.qi,0);assert.equal(a.label,p.school.skill);skills.add(a.label)}
  for(const beat of a.beats){
   a.t=beat.at
   actor.pose(a.t,1/60)
   actor.figure.updateMatrixWorld(true)
   actor.figure.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
  }
 }
 profiles.add(attacks.join('/'));lights.add(attacks.slice(0,3).join('/'));heavies.add(attacks.slice(3,5).join('/'))
}
for(const set of [profiles,skills,lights,heavies])assert.equal(set.size,11)
console.log('Equal damage, recovery and full Qi burst checks passed across 66 attacks.')
for(const ending of ['ww','ll','wlw','lww','wll','lwl']){
 const m=new Contest(),s=defaults()
 for(let i=0;i<ending.length;i++){
  const result=ending[i]==='w'?'win':'lose'
  const r=m.conclude(result,s)
  assert.equal(m.conclude(result,s),r)
  assert.equal(m.round,i+1)
  assert.equal(r.complete,i===ending.length-1)
  if(!r.complete){
   assert.equal(s.jade+s.cleared,0)
   assert(m.advance())
  }
 }
 const won=ending.endsWith('w')
 assert.equal(s.cleared,won?1:0);assert.equal(s.jade,won?40:0)
 assert.equal(m.advance(),won)
}
const c=new Contest(),save=defaults()
for(let l=0;l<10;l++){
 assert.equal(c.level,l)
 assert(!c.conclude('win',save).complete);assert(c.advance())
 const r=c.conclude('win',save)
 assert.equal(r.jade,40+l*5);assert.equal(r.final,l===9)
 assert.equal(c.advance(),l<9)
}
assert.equal(save.jade,625)
const replay=new Contest()
replay.conclude('win',save);replay.advance();assert.equal(replay.conclude('win',save).jade,10)
assert.equal(save.cleared,10)
for(let lostAt=0;lostAt<=10;lostAt++){
 const run=new Contest(true),s=defaults()
 for(let i=0;i<lostAt;i++){
  assert.equal(run.level,i)
  const r=run.conclude('win',s)
  assert(r.cleared&&r.complete);assert.equal(r.final,i===9)
  assert.equal(run.advance(),i<9)
 }
 if(lostAt<10){
  assert.equal(run.conclude('lose',s).jade,0)
  assert(!run.advance())
 }
 assert.equal(s.best,lostAt);assert.equal(s.cleared,0)
 assert.equal(s.jade,lostAt*10+(lostAt===10?30:0))
 const again=new Contest(true)
 assert.equal(again.level,0);assert.equal(again.streak,0)
 assert.equal(restoreSave(s).best,lostAt)
}
console.log('Passed 11 movesets, save migration, 6 match outcomes, all 10 chapters, every Survival loss point, full clear and payouts.')
