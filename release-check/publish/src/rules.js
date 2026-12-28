// A weapon owns its entire player move list. Enemy schools are independent.
const fistArts=['Wing Chun','Drunken Fist']
const art=(id,style,light,heavy,skill,technique,drive,interval,description)=>({
 id,style,light:light.split(' '),heavy:heavy.split(' '),skill,technique,drive,interval,description
})
const fightingArts=[
 art(8,'Wuxia Sword Art','stab reverse lunge','slash draw','Falling Stars','draw stab vault',1.37,.27,'Step through a cut, a thrust and a descending strike.'),
 art(0,'Shaolin Staff','sweep reverse spin','chop sweep','Temple Storm','sweep coil slam',1.05,.34,'Sweep low, spin the staff and slam it down.'),
 art(2,'Wing Chun','punch cross elbow','thrust upper','Swallow Chain','punch cross punch cross thrust',1.21,.143,'Close the gap with five fast centerline strikes.'),
 art(2,'Butterfly Knives','slash reverse twin','twin stab','Crosswind','twin draw twin',1.27,.206,'Cut across the guard with both blades.'),
 art(3,'Tonfa','hammer reverse thrust','chop hammer','Stone Breaker','elbow hammer chop',1.12,.27,'Drive an elbow into a pair of downward blows.'),
 art(4,'Tiger Style','twin body upper','reverse twin','Tiger Pounce','lunge twin upper',1.68,.238,'Pounce into a double rake and rising claw.'),
 art(5,'Mountain Axe','sweep slash chop','chop slam','Earth Splitter','vault quake',1.18,.435,'Leap into a heavy cleave and a ground shockwave.'),
 art(6,'Cloud Spear','stab sweep lunge','lunge coil','Silver Rain','stab stab lunge',1.76,.23,'Pierce three times, finishing with a long thrust.'),
 art(7,'Crescent Saber','draw slash spin','reverse vault','Autumn Moon','reverse spin vault',1.4,.342,'Turn a rising cut into a spinning aerial cleave.'),
 art(9,'Dragon Glaive','sweep chop coil','slam reverse','Dragon Tide','coil slash nova',1.06,.374,'Circle the glaive, then release a wave of Qi.'),
 art(0,'Drunken Fist','body hook upper','elbow wheel','Tipsy Immortal','body elbow wheel upper',1.43,.285,'Sway low, lead with the elbow and finish on a rising fist.')
]
function playerArt(weapon,fist){
 return fightingArts[weapon===2&&fist===1?10:weapon]
}
const motionNames={punch:'Jab',cross:'Cross',hook:'Hook',body:'Body blow',upper:'Uppercut',elbow:'Elbow',thrust:'Palm',hammer:'Hammer',wheel:'Wheel kick',slash:'Slash',stab:'Thrust',draw:'Draw cut',reverse:'Backcut',chop:'Chop',lunge:'Lunge',sweep:'Sweep',coil:'Spiral',twin:'Twin cut',spin:'Spin',slam:'Slam',vault:'Vault'}
function moveName(motion,w){
 if(w.kind==='claw')return ({twin:'Rake',upper:'Rising claw',body:'Low rake',reverse:'Back rake'})[motion]||motionNames[motion]
 if(w.kind==='tonfa'&&motion==='thrust')return 'Jab'
 return motionNames[motion]||motion
}
function playerMove(f,kind){
 const w=f.weapon,s=f.school,light=kind==='jab',heavy=kind==='cut',ki=kind==='skill'
 const step=light?f.chain:0,last=step===2
 const form=ki?s.technique:heavy?s.heavy[+f.cutSide]:s.light[step]
 // Each button has one damage budget and one recovery cycle across all
 // loadouts. Multi-hit arts can vary the rhythm inside the same cycle.
 const artTime=1.395,wind=ki?.355:heavy?.281:last?.23:.139
 const tail=ki?(s.technique.split(' ').length-1)*s.interval:0
 const wide=['sweep','coil','wheel','spin','nova','quake'].includes(form)
 const reach=w.range+(['lunge','vault'].includes(form)?.24:form==='wheel'?.32:0)
 const drive=ki?s.drive:(form==='lunge'||form==='vault'?1.12:heavy?.63:last?.65:.34)+(w.kind==='fist'?.145:0)
 return {
  form,range:ki?Math.max(2.52,w.range+.57):reach,
  wind,end:ki?artTime-wind-tail:heavy?.37:last?.313:.205,
  dmg:ki?40:heavy?19:[8,9,14][step],
  breaks:ki||heavy,armor:ki,wide,ki,drive,interval:s.interval,
  label:ki?s.skill:moveName(form,w)
 }
}
function restoreSave(data){
 const s=defaults()
 if(!data||typeof data!=='object')return s
 const owned=new Set(s.weapons)
 for(const id of Array.isArray(data.weapons)?data.weapons:[])if(Number.isInteger(id)&&arms[id])owned.add(id)
 s.weapons=[...owned];s.weapon=owned.has(data.weapon)?data.weapon:0
 // Preserve earlier style purchases for old builds. Only the current weapon
 // and the selected fist technique determine attacks in this build.
 if(Array.isArray(data.styles)){
  s.styles=data.styles.filter(i=>Number.isInteger(i)&&masters[i])
  s.style=s.styles.includes(data.style)?data.style:0
 }
 s.fist=data.fist===1?1:0
 for(const k of ['cleared','best'])if(Number.isInteger(data[k]))s[k]=clamp(data[k],0,10)
 if(Number.isSafeInteger(data.jade))s.jade=Math.max(0,data.jade)
 s.camera=data.camera==='shoulder'?'shoulder':'steady'
 s.muted=data.muted===true
 for(const key of ['volume','music'])if(Number.isFinite(data[key]))s[key]=clamp(data[key],0,1)
 return s
}
const firstClear=l=>40+l*5,replayJade=10
function reward(state,level){
 const fresh=level===state.cleared,jade=fresh?firstClear(level):replayJade
 state.cleared=Math.max(level+1,state.cleared)
 state.jade+=jade
 return {fresh,jade}
}
function equip(s,id,fist=s.fist){
 if(!Number.isInteger(id)||!arms[id]||(id===2&&fist!==0&&fist!==1))return false
 if(!s.weapons.includes(id)){
  if(s.jade<arms[id].cost)return false
  s.jade-=arms[id].cost;s.weapons.push(id)
 }
 s.weapon=id
 if(id===2)s.fist=fist
 return true
}
// Each contest is independent. Only the best Survival streak is saved, never its position.
class Contest{
 constructor(survival=false,level=0){
  this.survival=survival;this.level=survival?0:level;this.wins=0;this.losses=0
  this.round=1;this.last=null;this.streak=0
 }
 conclude(result,s){
  if(this.last)return this.last
  if(result!=='win'&&result!=='lose')throw Error('Round is still live')
  const won=result==='win'
  if(won)this.wins++;else this.losses++
  const complete=this.survival||this.wins===2||this.losses===2
  const cleared=complete&&won
  let jade=0
  if(this.survival){
   if(cleared){
    this.streak++
    s.best=Math.max(s.best,this.streak)
    jade=this.level===9?40:10;s.jade+=jade
   }
  }else if(cleared)jade=reward(s,this.level).jade
  this.last={complete,won,cleared,jade,final:cleared&&this.level===9}
  return this.last
 }
 advance(){
  if(!this.last||this.last.final)return false
  if(!this.last.complete)this.round++
  else if(this.last.cleared){this.level++;this.round=1;this.wins=0;this.losses=0}
  else return false
  this.last=null;return true
 }
}
