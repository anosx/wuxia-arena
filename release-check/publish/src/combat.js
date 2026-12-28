const clamp=(v,l,h)=>Math.max(l,Math.min(h,v))
const {PI,sin,cos,atan2,hypot}=Math, TAU=PI*2
const mix=(a,b,t)=>a+(b-a)*t
const num=n=>String(n).padStart(2,'0')
// Reach applies to the wielded weapon. Power and tempo only tune CPU attacks.
const arms=[
 ['Jian','sword',2.13,1,1,'A balanced straight sword'],
 ['Oak Staff','staff',2.41,.94,1.06,'Long sweeping strikes'],
 ['Fists','fist',1.36,1,.79,'Wing Chun or Drunken Fist'],
 ['Butterfly Blades','dual',1.73,.92,.82,'Twin short blades'],
 ['Tonfa','tonfa',1.58,1.12,.94,'Heavy forearm batons'],
 ['Tiger Claws','claw',1.55,1.03,.79,'Quick piercing strikes'],
 ['War Axe','axe',1.96,1.37,1.27,'Devastating overhead chops'],
 ['Red Tassel Spear','spear',2.76,1.01,1.12,'The longest thrust'],
 ['Crescent Dao','dao',2.18,1.16,1.07,'Heavy curved saber'],
 ['Dragon Glaive','glaive',2.54,1.31,1.22,'Powerful wide arcs']
].map(([name,kind,range,power,time,desc],id)=>({id,name,kind,range,cpuPower:power,cpuTime:time,desc,cost:[0,65,0,90,95,110,130,140,155,220][id]}))
// The third strike and the spirit technique share the school's signature form.
const masters=[
 ['Bo Ren','Kung Fu',1,'Crane Flight','crane',1,1,1,0,'Pine Gate',0xc4802e,0x562c22,'Balanced footwork','松'],
 ['Jin Hu','Boxing',2,'Iron Barrage','flurry',1.08,.84,.99,65,'Iron Stair',0x813f32,0x211f29,'Rapid punches','拳'],
 ['Lin Yue','Wing Chun',3,'Swallow Chain','chain',.96,.76,1.05,85,'Swallow Pass',0x277d73,0x122d38,'Fast chain strikes','燕'],
 ['Ryo Ken','Karate',4,'Breaking Fist','thrust',1.27,1.12,.96,95,'White Cliff',0xe3ded2,0x3d5061,'Powerful straight blows','空'],
 ['Arun','Muay Thai',5,'Falling Knee','knee',1.24,1.02,1.04,110,'Tiger Terrace',0x9d2120,0x342524,'Leaping knee strikes','虎'],
 ['Shen Wu','Bajiquan',6,'Mountain Crush','slam',1.44,1.22,.91,120,'Thunder Ridge',0x395778,0x1a1c32,'Heavy guard pressure','山'],
 ['Mei Lan','Baguazhang',7,'Lotus Spiral','spin',1.08,.93,1.22,135,'Lotus Spire',0x663876,0x321d35,'Fast circling steps','蓮'],
 ['Han Su','Taekwondo',8,'Sky Scythe','wheel',1.21,.94,1.14,150,'Cloud Summit',0x91b0c6,0x1a3440,'Long spinning kicks','雲'],
 ['Bai Feng','Wuxia Sword Art',0,'Flying Blade','lunge',1.27,1,1.12,175,'Sword Shrine',0xd7d8cc,0x677889,'Extended sword lunges','劍'],
 ['Yan Luo','Dragon Fist',9,'Dragon Eclipse','nova',1.49,1.04,1.08,220,'Heaven’s End',0x4a1823,0x1d1421,'Explosive area strikes','龍']
].map(([name,style,weapon,skill,form,power,time,speed,cost,place,color,dark,desc,seal],id)=>({id,name,style,weapon,skill,form,power,time,speed,cost,place,color,dark,desc,seal}))
const defaults=()=>({cleared:0,best:0,jade:0,weapon:0,fist:0,weapons:[0,2],muted:false,volume:.85,music:.65,camera:'steady'})
const distance=(a,b)=>hypot(b.x-a.x,b.z-a.z)
const reachForm=f=>['wheel','kick','crane','lunge','thrust'].includes(f)?1.77:1.41
function fighter(cpu,l,save){
 const school=cpu?masters[l]:playerArt(save.weapon,save.fist),weapon=arms[cpu?school.weapon:save.weapon]
 const max=cpu?185+16*l+(l===9?65:0):273
 return {cpu,school,weapon,hp:max,max,qi:cpu?0:35,guard:100,block:false,blockTime:0,lock:0,
  x:cpu?2.55:-2.55,z:0,angle:cpu?PI:0,walk:0,stride:0,stun:0,flash:0,action:null,chain:0,
  vx:0,vz:0,travel:0,foot:0,moveX:0,moveZ:0,cutSide:false,hitDir:1,hitHeight:1.4,finalUsed:false,finalPending:false,dash:0,cool:0,inv:0,dx:0,dz:0,knock:0,timer:0,down:0,rage:false,combo:0,comboTime:0}
}
// A technique is a timeline of contacts. The pose, weapon trail, sound and
// damage systems all take their timing from the same beat.
const finishers=[
 ['Crane at Dawn','sweep kick vault',.34],
 ['Last Bell','body hook upper',.24],
 ['Thousand Swallows','punch cross punch twin',.19],
 ['Heaven Splitter','sidekick thrust hammer',.31],
 ['Tiger Descends','elbow round knee',.32],
 ['Earthshaker','shoulder chop quake',.41],
 ['Eight Petals','stab coil slash lunge',.29],
 ['Nine Skies','lowkick wheel flying',.38],
 ['Moonlit River','draw reverse stab vault',.265],
 ['Heaven Devourer','coil slam nova',.46]
]
const specialSets=[
 ['rake','stepkick','overhead','whirl'],
 ['hook','upper','body','oneTwo'],
 ['chain','palm','twin','returnCut'],
 ['heel','hammer','sidekick','palm'],
 ['elbow','round','lowkick','clinch'],
 ['shoulder','overhead','rake','body'],
 ['coil','palm','returnCut','pierce'],
 ['heel','round','sidekick','flying'],
 ['draw','returnCut','pierce','whirl'],
 ['quake','coil','shoulder','vault']
]
// Label, motion, base damage, preparation, recovery, advance, reach, traits.
const library={
 hook:['Blind hook','hook',12,.235,.32,.5,1.35,'w'],
 upper:['Rising fist','upper',16,.31,.37,.52,1.29,'b'],
 body:['Liver shot','body',11,.22,.29,.46,1.28,''],
 oneTwo:['Double cross','punch cross',16,.22,.32,.7,1.42,''],
 chain:['Chain punches','punch cross punch',19,.28,.3,.95,1.43,''],
 palm:['Iron palm','thrust',13,.245,.3,.73,1.44,''],
 hammer:['Hammer fist','hammer',21,.43,.44,.69,1.52,'b'],
 elbow:['Cutting elbow','elbow',14,.19,.32,.51,1.13,''],
 clinch:['Clinch knee','elbow knee',21,.32,.39,.85,1.36,'b'],
 shoulder:['Shoulder ram','shoulder',18,.33,.41,1.3,1.15,'ba'],
 lowkick:['Calf kick','lowkick',12,.22,.31,.32,1.67,'w'],
 stepkick:['Step kick','kick',13,.24,.33,.66,1.61,''],
 heel:['Axe kick','heel',18,.4,.43,.67,1.62,'b'],
 round:['Roundhouse','round',17,.31,.39,.59,1.72,'w'],
 sidekick:['Side kick','sidekick',16,.29,.36,.78,1.79,''],
 flying:['Flying kick','flying',22,.44,.54,1.8,1.84,'a'],
 rake:['Low arc','sweep',14,.34,.39,.54,0,'w'],
 overhead:['Splitting blow','chop',22,.47,.48,.57,0,'b'],
 whirl:['Whirlwind','spin',17,.36,.4,.69,0,'w'],
 twin:['Crossed blades','twin',17,.29,.35,.63,0,'b'],
 returnCut:['Return cut','reverse',16,.27,.33,.67,0,''],
 draw:['Quickdraw','draw',17,.32,.36,1.08,0,''],
 pierce:['Piercing point','stab',15,.29,.37,1.09,0,''],
 coil:['Coiling dragon','coil',21,.41,.43,.96,0,'w'],
 quake:['Fault line','quake',21,.56,.54,.9,2.53,'baw'],
 vault:['Cloud cleaver','vault',23,.48,.51,1.47,0,'ba']
}
const techniques=['jab','cut','signature','sweep','rush','breaker','double','leap','counter','burst','eclipse']
const forms={flurry:'punch cross hook',chain:'punch cross punch',spin:'slash spin'}
const angleDelta=(a,b)=>atan2(sin(a-b),cos(a-b))
const unit=v=>clamp(v,0,1)
const smooth=v=>(v=unit(v),v*v*(3-2*v))
function roster(l,rage=false){
 const set=[...specialSets[l],'jab','cut','signature']
 for(const [i,k] of ['sweep','rush','breaker','double','leap','counter','burst'].entries())if(l>i)set.push(k)
 if(rage)set.push('eclipse')
 return set
}
const bladeForms=new Set('slash chop sweep reverse lunge stab spin draw coil vault twin quake slam nova'.split(' '))
const kicks=new Set('kick crane knee round wheel sidekick lowkick heel flying'.split(' '))
function makeMove(f,kind,l){
 const w=f.weapon,s=f.school,cpu=f.cpu
 const fin=kind==='finisher'
 let form='punch',range=1.34,dmg=8,wind=.135,end=.21,drive=.36,label='Palm strike',breaks=false,wide=false,ki=false,armor=false,interval=.183
 const custom=!cpu&&['jab','cut','skill'].includes(kind)
 const preset=library[kind]
 if(custom){
  ;({form,range,dmg,wind,end,drive,label,breaks,wide,ki,armor,interval}=playerMove(f,kind))
 }else if(preset){
  let traits
  ;[label,form,dmg,wind,end,drive,range,traits]=preset
  range=range||w.range;breaks=traits.includes('b');wide=traits.includes('w');armor=traits.includes('a')
  if(kind==='clinch')interval=.32
 }else switch(kind){
 case 'jab':
  if(f.chain===1){form='cross';dmg=9;drive=.41;label='Cross'}
  if(f.chain===2){form=s.form;range=reachForm(form);dmg=15;wind=.235;end=.31;label=s.skill;drive=.63}
  wind*=s.time;end*=s.time;dmg*=s.power
  if(['spin','wheel','nova'].includes(form))wide=true
  if(form==='lunge'){drive=1.05;range=w.range}
  break
 case 'cut':
  form=({spear:'stab',fist:'hook',claw:'twin',dual:'twin',axe:'chop',tonfa:'hammer'})[w.kind]||(f.cutSide?'reverse':'slash')
  range=w.range;dmg=19*w.cpuPower;wind=.276*w.cpuTime;end=.365*w.cpuTime;drive=.56;label=w.name;breaks=true
  break
 case 'signature':
  form=s.form;range=reachForm(form);dmg=15;wind=.32;end=.38;drive=.68;label=s.skill
  wide=['spin','wheel','nova'].includes(form)
  if(form==='lunge')range=w.range
  break
 case 'sweep':form='lowkick';range=1.71;wind=.29;dmg=14;end=.38;wide=true;label='Low sweep';break
 case 'breaker':form=['fist','claw'].includes(w.kind)?'upper':'chop';range=w.range;wind=.48;dmg=24;end=.54;breaks=armor=true;label='Guard crush';break
 case 'rush':form='lunge';drive=2.32;range=w.range;wind=.38;dmg=16;end=.43;label='Rush';break
 case 'double':form='slash reverse';range=w.range;wide=true;wind=.38;dmg=23;end=.36;interval=.28;label='Twin arcs';break
 case 'leap':form='slam';range=1.95;wind=.47;drive=1.45;dmg=21;end=.46;wide=armor=true;label='Skyfall';break
 case 'counter':form='stab';range=w.range;wind=.18;drive=.8;dmg=15;end=.32;label='Riposte';break
 case 'finisher':
  ;[label,form,interval]=finishers[l]
  ki=armor=breaks=true;range=2.2;drive=1.72;wind=.95;end=.8;dmg=32+l*1.32
  break
 case 'burst':case 'eclipse':case 'skill':
  ki=armor=wide=breaks=true;form=kind==='eclipse'?'nova':s.form;range=form==='nova'?3.75:2.96
  wind=cpu?.62:.33;drive=form==='nova'?0:1.1;end=.49;dmg=27
  label=kind==='eclipse'?'Black Sun':s.skill
  if(kind==='eclipse'){range=4.1;wind=.85;dmg=36;end=.74}
  else if(cpu&&form==='nova'){range=2.68;wind=.57;drive=.52}
 }
 if(cpu&&!fin){
  wind=wind*(1.12-l*.026)+.137-l*.006
  dmg*=.70+l*.043
  if(f.rage){wind*=.87;dmg*=1.1}
 }
 if(form==='spin')interval=.33
 if(form==='crane'&&kind==='jab'){wind+=.054;drive+=.129}
 const sequence=(custom?form:forms[form]||form).split(' '),hits=sequence.length
 const beats=sequence.map((motion,i)=>{
  const last=i===hits-1
  const arc=['round','lowkick','sweep','wheel','spin','coil','nova','quake'].includes(motion)
  const reach=fin?(motion==='nova'?4.25:motion==='quake'?3.38:bladeForms.has(motion)?w.range+.44:kicks.has(motion)?2.12:1.71):custom&&ki&&last&&motion==='nova'?3.85:range
  return {form:motion,at:wind+i*interval,range:reach,wide:wide||arc,drive:i?(fin?.67:.23):drive,
   dmg:custom?Math.floor((i+1)*dmg/hits)-Math.floor(i*dmg/hits):fin?dmg*(last?.56:.44/(hits-1)):dmg/hits}
 })
 return {kind,form:beats[0].form,range:beats[0].range,dmg,wind,end,drive,label,hits,breaks,wide,ki,armor,fin,beats,total:beats[hits-1].at+end,t:0,landed:0}
}
class Duel{
 constructor(level,save,emit=()=>{},rng=Math.random,opponent=null){
  this.camera=save.camera||'steady';this.level=level;this.emit=emit;this.rng=rng;this.time=0;this.over=null;this.freeze=0
  this.p=fighter(false,level,save)
  if(opponent){
   this.pvp=true
   this.e=Object.assign(fighter(false,level,opponent),{x:2.55,angle:PI})
   return
  }
  this.e=fighter(true,level,save);this.e.wait=.8;this.e.side=rng()<.5?1:-1
  this.e.plan=null;this.e.defend=0;this.e.think=0;this.e.chainLeft=0;this.e.last='';this.e.bag=[];this.e.pressure=0
 }
 start(f,kind){
  if(!f.cpu&&!['jab','cut','skill'].includes(kind))return false
  if(f.action||f.stun>0||f.dash>0||f.hp<=0||this.over)return false
  if(kind==='skill'){if(f.qi<100)return false;f.qi=0}
  const a=makeMove(f,kind,this.level)
  f.action=a;f.block=false
  if(kind==='cut')f.cutSide=!f.cutSide
  if(a.fin){f.finalUsed=true;f.finalPending=false;f.plan=null;f.defend=0;f.inv=0}
  this.emit('windup',f,a)
  f.chain=kind==='jab'?(f.chain+1)%3:0;f.timer=a.total+.48
  if(a.ki||f.cpu&&kind!=='jab')this.emit('cue',f,a)
  return true
 }
 dodge(f,x,z){
  if(f.cool>0||f.action||f.stun>0||this.over)return false
  const m=hypot(x,z)
  f.dx=m?x/m:-cos(f.angle);f.dz=m?z/m:sin(f.angle)
  f.dash=.245;f.inv=.22;f.cool=.77;f.block=false;this.emit('dodge',f);return true
 }
 shift(f,x,z){
  f.x+=x;f.z+=z
 }
 walk(f,x,z,dt,rate){
  const mag=hypot(x,z),speed=rate*(f.cpu?f.school.speed:1.06)*(f.block?.47:1)/Math.max(1,mag)
  f.moveX=x*speed;f.moveZ=z*speed
 }
 integrate(f,dt){
  const locked=f.stun>0||f.action||f.dash>0,amount=1-Math.exp(-dt*(locked?28:f.moveX||f.moveZ?15:21))
  f.vx=mix(f.vx,locked?0:f.moveX,amount);f.vz=mix(f.vz,locked?0:f.moveZ,amount)
  if(!f.dash)this.shift(f,f.vx*dt,f.vz*dt)
  f.moveX=f.moveZ=0
 }
 player(dt,input,f=this.p){
  if(f.stun>0||f.action||f.dash>0)return
  const {x=0,z=0,button,guard}=input
  if(button==='dash'&&this.dodge(f,x,z))return true
  if(button&&button!=='dash'&&this.start(f,button))return true
  f.block=!!guard&&f.lock<=0
  this.walk(f,x,z,dt,3.7)
 }
 ai(dt){
  const f=this.e,o=this.p,l=this.level,r=this.rng,d=distance(f,o)
  if(f.finalPending){
   f.stun=f.dash=0;f.action=null;f.block=false;f.knock=0
   if(d<4.65){this.start(f,'finisher');f.wait=.72;return}
   f.angle=atan2(f.z-o.z,o.x-f.x)
   this.walk(f,cos(f.angle),-sin(f.angle),dt,6.65)
   return
  }
  if(f.stun>0||f.dash>0||f.action)return
  f.think-=dt;f.defend-=dt;f.wait-=dt
  const dx=cos(f.angle),dz=-sin(f.angle)
  // A master steps out of a string of blows, then comes back at a new angle.
  if(f.pressure>=3&&d<2.33&&f.cool<=0&&f.lock<=0){
   f.pressure=0;f.side*=-1;f.wait=.075;f.defend=0
   if(this.dodge(f,-dx*.45-dz*f.side,dx*f.side-dz*.45))return
  }
  if(f.think<=0){
   f.think=.28+r()*.23
   if(r()<.22)f.side*=-1
   if(o.action&&d<2.65&&r()<.09+l*.059&&f.lock<=0){
    if(l>=3&&r()<.42&&this.dodge(f,-dz*f.side,dx*f.side))return
    f.defend=.29+r()*.32
    if(l>=7){f.plan='counter';f.wait=.1}
   }
  }
  f.block=f.defend>0&&f.lock<=0
  if(f.block)return
  if(!f.plan){
   if(!f.bag.length)f.bag=roster(l,f.rage)
   const scores=f.bag.map(kind=>{
    const a=makeMove(f,kind,l),reach=a.range+a.drive*.76
    let n=r()*1.2-Math.abs(reach-d)*.34+(specialSets[l].includes(kind)?.27:0)
    if(kind===f.last)n-=2
    if(o.block&&a.breaks)n+=.55
    if(d>3&&['rush','leap','flying'].includes(kind))n+=.62
    return n
   })
   f.plan=f.bag.splice(scores.indexOf(Math.max(...scores)),1)[0]
  }
  const a=makeMove(f,f.plan,l)
  const close=d<a.range+a.drive*.78-.1
  if(f.wait<=0&&close){
   this.start(f,f.plan);f.last=f.plan;f.plan=null
   if(l>=2&&f.chainLeft<2&&r()<.16+l*.047){f.wait=.06;f.chainLeft++}
   else{f.wait=(.63-.043*l+r()*.374)*(f.rage?.55:1);f.chainLeft=0}
   return
  }
  const forward=close?(d<1.45&&f.wait>.26?-.53:0):1
  const side=(f.wait>0?.58:close?.12:.05)*f.side
  const pursuit=!close&&f.wait<=0&&o.vx*dx+o.vz*dz>1.42
  const pace=d>3.35||pursuit?5.46+l*.056:1.81+l*.132
  if(!close||f.wait>.09)this.walk(f,dx*forward-dz*side,dz*forward+dx*side,dt,pace*(close?.7:1))
 }
 hit(f,o,a){
  const d=distance(f,o),dot=((o.x-f.x)*cos(f.angle)-(o.z-f.z)*sin(f.angle))/Math.max(.01,d)
  if(o.hp<=0||o.inv>0||d>a.range+.08||(!a.wide&&dot<.4))return
  // A last stand can be evaded. Its guard falls on the last contact,
  // leaving a long opening for the player to counter.
  if(o.cpu&&(o.finalPending||o.action?.fin&&o.action.landed<o.action.hits)){
   this.emit('block',o,{...a,source:f,damage:0});this.freeze=.019;return
  }
  const blocked=o.block&&o.lock<=0
  if(blocked&&o.blockTime<.145&&!a.ki&&(!o.cpu||this.level>=4&&this.rng()<.38)){
   o.qi=Math.min(100,o.qi+22);f.stun=.59;f.action=null;f.knock=-2.6
   this.emit('parry',o,{...a,source:f});this.freeze=.058;return
  }
  let damage=a.dmg
  if(blocked){
   o.guard-=a.breaks?53/a.hits:damage*1.8
   if(o.guard<=0){o.guard=0;o.block=false;o.lock=1.55;o.stun=.75;this.emit('broken',o,a)}
   else{damage*=a.ki?.36:.1;o.qi=Math.min(100,o.qi+8)}
  }
  f.qi=Math.min(100,f.qi+(a.ki?0:blocked?4:12/a.hits))
  o.qi=Math.min(100,o.qi+damage*.74)
  o.hp=Math.max(0,o.hp-damage)
  // Resolve fractional chip damage before KO detection and tick rounding.
  if(this.pvp&&o.hp<5e-9)o.hp=0
  o.hitDir=['punch','reverse','hook','round','sweep'].includes(a.form)?-1:1
  o.hitHeight=['lowkick','sweep'].includes(a.form)?.53:['body','knee','shoulder','quake'].includes(a.form)?1.05:1.48
  o.flash=blocked?.09:.255
  if(o.cpu&&!o.finalUsed&&!o.finalPending&&o.hp<=o.max*.26){
   o.finalPending=true;o.hp=Math.max(1,o.hp);o.action=null
  }
  const last=a.landed>=a.hits
  if(!o.block){
   const armoured=o.action?.armor||o.cpu&&o.action&&o.action.t>o.action.wind*(.56-this.level*.024)
   if(!armoured){
    o.stun=Math.max(o.stun,a.ki?.47:a.breaks?.32:.195)
    o.action=null
    if(o.cpu)o.wait=Math.min(o.wait,.13)
   }
   if(last)o.knock=armoured?-1:a.ki?-9:a.breaks?-4.6:-2.3
   f.combo=f.comboTime>0?f.combo+1:1;f.comboTime=1.02
   if(o.cpu&&last&&!o.action?.armor)o.pressure++
   if(f.cpu)f.pressure=0
  }
  // Give player Qi arts the same total hit stop regardless of contact count.
  this.freeze=a.ki&&!f.cpu?(last?.056:.036/Math.max(1,a.hits-1)):last?(a.ki?.064:a.breaks?.042:.026):.014
  this.emit(o.block?'block':'impact',o,{...a,damage,source:f})
  if(o.hp<=0){
   o.action=null;o.block=false;this.over=f===this.e?'lose':'win';this.emit('ko',o,a)
  }else if(o.cpu&&this.level===9&&!o.rage&&o.hp<=o.max*.5){
   o.rage=true;o.bag=[];o.stun=0;o.block=false;o.defend=0;o.guard=100;o.action=null;o.wait=.25;o.plan='eclipse';o.inv=.45
   this.emit('rage',o)
  }
 }
 tick(f,o,dt){
  for(const k of ['timer','lock','comboTime','inv','cool','stun','flash','dash'])f[k]=Math.max(0,f[k]-dt)
  if(!f.timer)f.chain=0
  if(!f.comboTime)f.combo=0
  if(!f.block)f.guard=Math.min(100,f.guard+dt*19)
  if(!f.cpu)f.qi=Math.min(100,f.qi+dt*1.95)

  if(f.dash)this.shift(f,f.dx*dt*8.8,f.dz*dt*8.8)
  if(Math.abs(f.knock)>.01){this.shift(f,cos(f.angle)*dt*f.knock,-sin(f.angle)*dt*f.knock);f.knock*=Math.exp(-8*dt)}
  if(!f.action||f.action.t<f.action.wind*(f.action.fin?.73:.48))f.angle=atan2(f.z-o.z,o.x-f.x)
 }
 advance(f,o,dt){
  f.blockTime=f.block?f.blockTime+dt:0
  const a=f.action
  if(!a)return
  const t0=a.t;a.t+=dt
  const beat=a.beats[a.landed]
  if(beat){
   const span=Math.min(a.landed?beat.at-a.beats[a.landed-1].at:a.wind,.4)
   const progress=t=>smooth(1+(t-beat.at)/(span*.86))
   const delta=Math.min(Math.max(0,distance(f,o)-.93),beat.drive*(progress(a.t)-progress(t0)))
   if(delta)this.shift(f,cos(f.angle)*delta,-sin(f.angle)*delta)
   const contact={...a,...beat,landed:a.landed+1}
   const soundAt=beat.at-Math.min(.14,span*.54)
   if(t0<soundAt&&a.t>=soundAt)this.emit('swing',f,contact)
   if(a.t>=beat.at){
    a.landed++
    if(this.contacts)this.contacts.push([f,o,contact])
    else this.hit(f,o,contact)
    if(f.action&&a.landed<a.hits){
     const next=a.beats[a.landed]
     a.range=next.range;a.form=next.form
    }
   }
  }
  const prior=a.beats[a.landed-1]
  if(prior&&['knee','wheel','flying','vault','slam','crane'].includes(prior.form)){
   const next=a.beats[a.landed],land=prior.at+(next?(next.at-prior.at)*.45:a.end)*.53
   if(t0<land&&a.t>=land)this.emit('land',f,prior)
  }
  if(a.t>=a.total)f.action=null
 }
 step(dt,input={},other={}){
  if(this.over){
   // Follow through into the knockdown, then let the winner settle.
   for(const f of [this.p,this.e]){
    f.down+=dt;f.flash=Math.max(0,f.flash-dt);f.stun=Math.max(0,f.stun-dt)
    f.stride*=Math.exp(-dt*12);f.vx*=Math.exp(-dt*12);f.vz*=Math.exp(-dt*12)
    f.dash=0;f.block=false
    if(f.action&&(f.action.t+=dt*(.42+.58*smooth(f.down/.37)))>=f.action.total)f.action=null
    if(f.hp<=0){const v=-dt*3.8*Math.exp(-f.down*5);this.shift(f,v*cos(f.angle),-v*sin(f.angle))}
   }
   return
  }
  if(this.freeze>0){
   const held=Math.min(dt,this.freeze)
   this.freeze-=held;dt-=held
   if(dt<=0)return
  }
  const p=this.p,e=this.e;this.time+=dt
  const px=p.x,pz=p.z,ex=e.x,ez=e.z
  this.tick(p,e,dt);this.tick(e,p,dt)
  const used=this.player(dt,input)
  let usedOther
  if(this.pvp){
   usedOther=this.player(dt,other,e)
   this.contacts=[]
  }else this.ai(dt)
  this.integrate(p,dt);this.integrate(e,dt)
  this.advance(p,e,dt)
  if(!this.over)this.advance(e,p,dt)
  if(this.pvp){
   // Commit both contacts after both wind-ups. A simultaneous strike can
   // trade or double KO without giving priority to the room creator.
   for(const contact of this.contacts)this.hit(...contact)
   this.contacts=null
   if(p.hp<=0&&e.hp<=0)this.over='draw'
  }
  const d=distance(p,e)
  if(d<.99){
   const dx=d?(p.x-e.x)/d:-1,dz=d?(p.z-e.z)/d:0,k=(.99-d)*.52
   this.shift(p,dx*k,dz*k);this.shift(e,-dx*k,-dz*k)
  }
  for(const [f,x,z] of [[p,px,pz],[e,ex,ez]]){
   const ds=hypot(f.x-x,f.z-z)
   f.stride=mix(f.stride,unit(ds/(dt*2.4)),1-Math.exp(-dt*14))
   f.travel+=ds
   if(!f.action&&!f.dash&&!f.stun){
    f.walk+=ds*PI/(.59+Math.min(.3,ds/dt*.054))
    if(f.walk>=(f.foot+1)*PI){
     f.foot++;this.emit('step',f,{strength:clamp(ds/dt/3,.45,1.3)})
    }
   }
  }
  return this.pvp?[used,usedOther]:used
 }
}
