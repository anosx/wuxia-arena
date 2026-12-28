// Fixed-length, pole-vector IK. The joint stays on the bend plane even at full reach.
function jointBetween(base,end,pole,a,b){
 const v=end.clone().sub(base),n=v.length()
 const d=clamp(n,Math.abs(a-b)+.001,a+b-.003)
 if(n<1e-6)v.set(1,0,0);else v.multiplyScalar(1/n)
 end.copy(base).addScaledVector(v,d)
 const projection=(a*a-b*b+d*d)/(2*d)
 pole.addScaledVector(v,-v.dot(pole))
 if(pole.lengthSq()<.00001)pole.set(0,1,0).cross(v)
 return base.clone().addScaledVector(v,projection).addScaledVector(pole.normalize(),Math.sqrt(Math.max(0,a*a-projection*projection)))
}
// Travel between successive contacts has its own anticipation and follow-through.
// Long tells spend the extra time gathering weight instead of slowing the blow.
function sampleBeat(a){
 if(!a)return {form:'',load:0,extend:0,sweep:0,follow:0,power:0,raise:0,spin:0,active:0,leap:0,cycle:0}
 const t=a.t,beats=a.beats
 let i=0
 while(i+1<beats.length&&t>mix(beats[i].at,beats[i+1].at,.45))i++
 const {form,at}=beats[i],first=i===0,last=i===beats.length-1
 const start=first?0:mix(beats[i-1].at,at,.45),end=last?a.total:mix(at,beats[i+1].at,.45)
 const time=at-start,duration=end-at
 const quick=['punch','cross','hook','body','elbow','thrust','upper'].includes(form)
 const swing=Math.min(time*.75,quick?.128:.224)
 const charge=smooth((t-start)/(time*.57)),fire=smooth((t-at+swing)/swing)
 const retract=smooth(((t-at)/duration-.18)/.82)
 const settle=smooth((t-at)/(duration*.47))
 const load=charge*(1-fire),extend=fire*(1-retract),follow=settle*(1-retract)
 const active=charge*(1-retract),power=smooth((t-start)/(.29*time))*smooth((end-t)/(.28*duration))
 const cycle=unit((t-start)/(end-start))
 const spin=['spin','wheel','coil','nova'].includes(form)?TAU*smooth((t-start)/(time*1.08)):0
 const sweep=smooth((t-at+swing*1.09)/(swing*1.55))
 const raise=smooth((t-start)/(time*.76))*smooth((end-t)/(duration*.57))
 let leap=0
 if(['knee','wheel','flying','vault','slam','crane'].includes(form)){
  const u=unit((t-at+Math.min(.417,time*.84))/(Math.min(.417,time*.84)+duration*.53))
  leap=4*u*(1-u)*({crane:.255,wheel:.264,knee:.218,flying:.429,vault:.55,slam:.427})[form]
 }
 return {form,load,extend,sweep,follow,power,raise,spin,active,leap,cycle,at,i}
}
function combatRig(f,model){
 const {figure,rig,chest,head,limbs,tail,scarf,gown,width,size}=model
 const school=f.school.id,kind=f.weapon.kind
 const long=['glaive','spear','staff'].includes(kind)
 const fightingGlove=['claw','fist'].includes(kind)
 const drunken=!f.cpu&&f.school.style==='Drunken Fist',wing=!f.cpu&&f.school.style==='Wing Chun'
 const guardHigh=[1,2,4,7].includes(school)
 const stance=[.354,.292,.221,.421,.282,.434,.354,.343,.389,.393][school]
 const feet=[null,null],lastSole=[null,null],pelvis=V(),lastHand=[null,null],axes=[null,null]
 let guard=0,tilt=0,lean=0,twist=-.31,lastTime,hit=0,aimAngle=f.angle
 let cloth=0,clothSpeed=0,previous=0
 const trace={tip:V(),base:V(),strength:0,form:''}
 const pivot=V(0,1,0)
 function pose(t,delta){
  const dt=clamp(delta??(lastTime===undefined?.016:t-lastTime),0,.08)
  const damp=rate=>lastTime===undefined?1:1-Math.exp(-dt*rate)
  const a=f.action,b=sampleBeat(a),{form,load,extend,follow,active,raise,spin,leap,power}=b
  const kick=kicks.has(form),weapon=bladeForms.has(form),high=['slam','chop','hammer','quake','vault'].includes(form)
  const low=['lowkick','body','sweep','shoulder','quake'].includes(form)
  const cut=['slash','reverse','draw','coil','sweep','spin','twin','nova'].includes(form)
  const stab=['stab','lunge'].includes(form)
  const side=['punch','hook','body','reverse'].includes(form)?-1:1
  const light=['punch','cross','hook','upper','chain','elbow'].includes(form)
  const gait=f.walk,walk=f.stride*(a?.12:1),jog=unit((hypot(f.vx,f.vz)-2)/2)
  const breath=sin(t*3.52+school*.71),bob=sin(t*(school===1?8.63:school===4?6.38:4.27)+school)
  const dead=f.hp<=0?smooth(f.down/.79):0,ground=f.hp<=0?smooth((f.down-.15)/.51):0
  const dodge=f.dash?Math.pow(Math.max(0,sin(PI*f.dash/.245)),.54):0
  const dodgeZ=f.dx*sin(f.angle)+f.dz*cos(f.angle),dodgeX=f.dx*cos(f.angle)-f.dz*sin(f.angle)
  const rebound=f.hp<=0?sin(PI*unit((f.down-.64)/.18))*.047:0
  const rate=light?61:49
  guard=mix(guard,f.block?1:0,damp(29))
  hit=mix(hit,Math.max(unit(f.flash/.20),unit(f.stun*1.8)*.7),damp(f.flash>.13?53:18))
  const stun=hit*(f.action?.32:1)
  const weight=load*.8+extend,drive=(stab?.22:high?.15:.109)*extend-load*.088
  const swayCycle=drunken?(sin(t*3.92)+.36*sin(t*6.35))*(1-active*.64)*(1-guard):0
  const sway=swayCycle*.097+(.027+.02*(school===1))*bob+.045*walk*sin(gait)
  const cycle=cos(gait)
  const crouch=.065*guard+.23*dodge+stun*.12+load*(high?.197:.086)+(low?.181:.064)*extend
  const forward=f.vx*cos(f.angle)-f.vz*sin(f.angle),lateral=f.vx*sin(f.angle)+f.vz*cos(f.angle)
  const hipY=.912-(drunken?.075+.068*sin(t*4.28):0)+breath*.012+bob*(school===1?.036:.009)+.038*walk*Math.abs(sin(gait))-.063*walk-crouch+leap
  const focus=kick?-.121*raise:0
  const hip=V(drive-stun*.10+.037*walk*cycle,hipY,focus+sway+dodgeZ*dodge*.095)
  aimAngle+=angleDelta(f.angle,aimAngle)*damp(38)
  figure.position.set(f.x,0,f.z);figure.rotation.y=aimAngle
  rig.position.set(-.242*dead,.225*ground+rebound,0)
  const collapse=f.hp<=0?smooth(f.down/.34)*(1-ground):0
  hip.y=mix(hip.y,.428,collapse);hip.y=mix(hip.y,.002,ground)
  hip.copy(pelvis.lerp(hip,damp(a?68:31)))
  rig.rotation.order='YXZ';rig.rotation.set(-.10*ground,spin,ground*1.568)
  const turnSign=cut&&form==='reverse'?-1:side
  const prep=kick?-.47:cut?-1.04*turnSign:high?-.35:-.45*turnSign
  const strike=kick?.48:cut?1.06*turnSign:high?.53:turnSign*.74
  const turn=mix((wing?-.11:-.31)+swayCycle*.35+.053*breath+.25*walk*cycle+stun*f.hitDir*.43,prep,load)
  const desired=mix(turn,strike,extend)+follow*(cut?.45*turnSign:.12*side)
  twist+=angleDelta(desired,twist)*damp(rate)
  lean=mix(lean,swayCycle*.24-.104-.049*forward+.048*breath-.26*guard-.46*dodge*dodgeX+
    (kick?.39:high?-.51:form==='shoulder'?-.71:form==='upper'?.1:-.24)*extend+
    (high?.22:form==='upper'?-.41:-.12)*load+(f.hitHeight<1.23?-.43:.416)*stun-.57*collapse,damp(rate))
  tilt=mix(tilt,-.3*swayCycle+.033*bob+.052*lateral+.45*dodge*dodgeZ+.12*load*side-.17*extend*side+.25*stun*f.hitDir,damp(37))
  chest.position.copy(hip);chest.rotation.order='YXZ';chest.rotation.set(tilt,twist,lean)
  head.rotation.order='YXZ';head.rotation.set(-.66*tilt,-.81*twist-.075*breath,-lean*.54-.078+.27*stun-.33*ground)
  gown.rotation.set(-.7*tilt,-twist*.68+walk*.17*sin(gait),-lean*.8-.126-.18*walk)
  const turnVelocity=clamp((twist-previous)/Math.max(dt,.01),-7,7)
  previous=twist
  const goal=.11*sin(t*4.1)+.042*turnVelocity+.117*lateral
  clothSpeed+=(goal-cloth)*dt*121;clothSpeed*=Math.exp(-dt*8);cloth+=clothSpeed*dt
  tail.rotation.set(.13*breath,-.33*twist-cloth,.06-.28*jog-.22*extend+.118*sin(t*6)-.23*dodge)
  scarf.rotation.set(.16*sin(t*6),-twist*.44+cloth,.48-.36*jog-.28*weight+.1*cos(5*t))
  for(let i=0;i<scarf.children.length;i++){
   const r=scarf.children[i]
   r.rotation.y=.19*sin(t*5.33-i*1.2)+cloth*(i+1)*.32
   r.rotation.z=.105+i*.17+.096*cos(t*5.26-i*.84)
   for(let k=0;k<r.children.length;k++){
    const piece=r.children[k]
    piece.rotation.x=.16*sin(t*6-k*.83+i)
    piece.rotation.y=.18*cos(t*5-k*.64)+cloth*.39
   }
  }
  trace.strength=0
  const wrist=[null,null],weaponAxis=V()
  for(let j=1;j>=0;j--){
   const m=limbs[j],s=m.side,front=s<0
   const base=V(.04*s*sin(twist),0,s*.111).add(hip)
   const legKick=kick&&!front,plant=kick&&front
   const spread=stance*(1-walk*.47)
   const rest=V(-s*spread,.088,s*.192)
   const phase=(gait/PI+(front?0:1))%2,progress=phase-1
   const swing=phase>1?sin(PI*progress):0
   // Hold the sole at its world contact during stance. Lift, pass, plant.
   const dir=V(forward,0,lateral).multiplyScalar(.103)
   const center=V(f.x,0,f.z)
   const strideGoal=rest.clone().addScaledVector(dir,phase<1?.84-phase*1.68:mix(-.84,.84,smooth(progress)))
   const planted=strideGoal.clone().multiplyScalar(size).applyAxisAngle(pivot,aimAngle).add(center)
   if(!feet[j])feet[j]=planted.clone()
   if(phase>=1||f.stride<.16||a||dodge||dead||feet[j].distanceTo(planted)>.365)
    feet[j].lerp(planted,damp(f.stride<.16?14:54))
   const ankle=feet[j].clone().sub(center).applyAxisAngle(pivot,-aimAngle).multiplyScalar(1/size)
   ankle.y=.086+walk*swing*(.13+.134*jog)+leap
   ankle.x+=extend*(front?.128:-.057)+dodge*dodgeX*s*.149
   ankle.z+=dodge*dodgeZ*s*.16
   let toe=front?.105:-.63,pitch=-.43*swing*walk,roll=0
   if(plant){
    ankle.lerp(V(.023,.086+leap,-.183),raise)
    toe-=raise*(['wheel','sidekick','round','lowkick'].includes(form)?1.84:.68)
   }
   if(legKick){
    const turning=['wheel','sidekick','round','lowkick'].includes(form)
    const height=({heel:1.61,lowkick:.46,round:1.389,knee:.722,wheel:1.51,sidekick:1.2,flying:1.41,kick:1.241,crane:1.513})[form]
    const chamber=V(.043,hip.y-.091,.205+(turning?.213:.017))
    if(form==='heel')chamber.set(.376,hip.y+.561,.18)
    if(form==='knee')chamber.set(-.19,hip.y-.206,.145)
    ankle.lerp(chamber,raise)
    const end=V(form==='knee'?.36:1.092,height+(form==='flying'?leap*.5:0),turning?.12-.45*follow:.102)
    if(form==='heel')end.y-=.71*follow
    ankle.lerp(end,extend)
    pitch+=raise*(form==='sidekick'?1.15:-.73);toe+=raise*.67;roll=turning?-1.38*extend:0
   }else if(!front&&extend){
    ankle.y+=.109*extend;pitch-=.46*extend;toe+=.82*extend
   }
   if(form==='crane'&&front)ankle.lerp(V(-.17,.488,-.18),raise)
   if(!lastSole[j])lastSole[j]=ankle.clone()
   // Keep the supporting foot planted. Ease a lifted foot home after an interruption.
   if(ankle.y>.092||lastSole[j].y>.112){
    lastSole[j].lerp(ankle,damp(a||walk>.2?78:28))
    ankle.copy(lastSole[j])
   }else lastSole[j].copy(ankle)
   if(dead)ankle.lerp(V(-.114,-.824+.106*s,.24*s),ground)
   const knee=jointBetween(base,ankle,V(1,legKick?.87*raise:.06,s*(legKick?.42:.25)),.481,.491)
   align(m.upper,base,knee);align(m.lower,knee,ankle)
   align(m.boot,knee.clone().lerp(ankle,.3),ankle)
   align(m.legband,knee.clone().lerp(ankle,.28),knee.clone().lerp(ankle,.35))
   m.foot.position.copy(ankle);m.foot.rotation.set(roll,toe,pitch-.71*ground)
   const shoulder=V(0,.444,s*width).applyEuler(chest.rotation).add(hip)
   const main=weapon?(!front||form==='twin'):s===side
   const hand=V(front?.428:.173,hip.y+(front?.529:.321)+.036*breath,s*(front?.199:.341))
   if(guardHigh)hand.set(front?.356:.237,hip.y+.634+.048*bob,s*.213)
   if(school===2)hand.set(front?.502:.286,hip.y+.555-.056*s,s*.105)
   if(school===3||school===5)hand.set(front?.533:.081,hip.y+(front?.412:.174),s*.205)
   if(drunken){
    const reach=sin(t*3.92+s*1.52)
    hand.set(.265+.138*reach,hip.y+.48+.224*reach,s*(.226+.108*reach))
   }
   if(wing){hand.z=s*.068;hand.y+=.035*sin(t*5+s)}
   if(school===6){hand.x+=.102*sin(t*3+s);hand.y+=.16*cos(t*3+s)}
   if(school===9)hand.set(front?.528:.272,hip.y+.398-s*.159,s*.244)
   hand.x+=.15*s*walk*cycle-.19*dodge;hand.y-=.136*walk+.31*dodge
   let az=front?-.96:.70,el=front?1.05:.29+.055*breath
   if(long){az=f.cpu?-.66:.49;el=f.cpu?.43:.28;if(!front){hand.x=.158;hand.z=.245}}
   if(form&&main&&!kick){
    const wind=V(-.08,hip.y+.37,.39*s),contact=V(1.11,1.46,.058*s),post=V(.911,1.37,-.128*s)
    if(weapon||high){
     if(cut){
      const sign=form==='reverse'?-1:form==='twin'?s:1
      const highY=form==='sweep'?.59:form==='draw'?.96:1.325
      wind.set(.036,form==='draw'?.92:hip.y+.656,.59*sign)
      contact.set(.891,highY,.036*sign)
      post.set(.389,highY-.167,-.53*sign)
      az=mix(az,sign*2.04,load);az=mix(az,-.075*sign,extend);az-=1.49*sign*follow
      el=mix(el,form==='draw'?-.47:.31,load);el=mix(el,form==='sweep'?-.149:.06,extend);el-=.238*follow
     }else if(stab){
      wind.set(-.227,hip.y+.263,.322);contact.set(1.17,1.255,.095);post.set(.992,1.311,.061)
      az=mix(az,-.074,active);el=mix(el,.023,active)
     }else{
      wind.set(.024,hip.y+1.024,.286);contact.set(.933,form==='quake'?.624:1.266,.061);post.set(.52,.522,.062)
      az=mix(az,.031,active);el=mix(el,2.46,load);el=mix(el,-.234,extend);el-=.436*follow
     }
    }else if(form==='hook'||form==='elbow'){
     wind.set(.09,hip.y+.481,.658*s);contact.set(form==='elbow'?.401:.71,1.492,.021*s)
     post.set(.323,1.494,-.492*s)
    }else if(form==='upper'){
     wind.set(.12,hip.y+.12,.27);contact.set(.744,1.639,.11);post.set(.534,1.812,.17)
    }else if(form==='body'){contact.y=1.021;post.y=.955}
    else if(form==='shoulder'){contact.set(.273,1.009,.128);wind.set(.187,1.38,.27)}
    else if(form==='thrust'){wind.set(.031,hip.y+.153,.267);contact.y=1.225}
    hand.lerp(wind,load);hand.lerp(contact,extend);hand.lerp(post,follow)
   }else if(a){
    hand.lerp(kick?V(-.109*s+.185,hip.y+.361,.61*s):V(.158,hip.y+.535,.246*s),active)
    if(form==='crane')hand.lerp(V(.06,hip.y+.954-.19*s,.56*s),raise)
    if(!front){az+=.69*active;el+=.37*active}
   }
   hand.lerp(V(.34+.062*s,hip.y+.617+s*.047,.103*s),guard)
   el=mix(el,1.316,guard);az=mix(az,-.59*s,guard)
   hand.lerp(V(-.16,hip.y+.176,.413*s),stun*.75)
   hand.lerp(V(.057,hip.y-.126,.561*s),ground)
   if(fightingGlove){az=-.147*s;el=.021}
   if(long&&front&&wrist[1])hand.lerp(wrist[1].clone().addScaledVector(weaponAxis,.369),unit(.94-.54*guard-(kick?.82*active:0)))
   if(!lastHand[j])lastHand[j]=hand.clone()
   lastHand[j].lerp(hand,damp(rate+16))
   hand.copy(lastHand[j])
   const pole=V(-.56,-.97+(form==='elbow'||form==='hook'?1.11*extend:0),s*(.5+.32*active))
   if(form==='elbow'&&main)pole.x+=1.98*extend
   const elbow=jointBetween(shoulder,hand,pole,.363,.362)
   wrist[j]=hand
   m.shoulder.position.copy(shoulder);m.elbow.position.copy(elbow)
   align(m.sleeve,shoulder,elbow);align(m.cuff,shoulder.clone().lerp(elbow,.77),shoulder.clone().lerp(elbow,.86))
   align(m.fore,elbow,hand);align(m.band,elbow.clone().lerp(hand,.32),hand.clone().lerp(elbow,.11))
   align(m.edge,elbow.clone().lerp(hand,.79),elbow.clone().lerp(hand,.855))
   m.hand.position.copy(hand)
   const axis=V(cos(az)*cos(el),sin(el),sin(az)*cos(el))
   if(!axes[j])axes[j]=axis.clone()
   axes[j].lerp(axis,damp(74)).normalize()
   if(!front)weaponAxis.copy(axes[j])
   m.hand.quaternion.setFromUnitVectors(up,axes[j])
   m.hand.rotateY((cut?-.7*side:0)*power+.17*s*breath)
   if(((weapon&&!front)||(!weapon&&!kick&&main)||legKick)&&a){
    trace.form=form;trace.strength=power*unit(extend+follow+load*.23)
    trace.base.copy(legKick?knee:weapon?hand:elbow)
    trace.tip.copy(legKick?ankle:hand)
    if(weapon)trace.tip.addScaledVector(axes[j],Math.max(.16,f.weapon.range-.98))
   }
  }
  if(trace.strength>0){
   rig.updateWorldMatrix(true,false)
   trace.tip.applyMatrix4(rig.matrixWorld);trace.base.applyMatrix4(rig.matrixWorld)
  }
  lastTime=t
 }
 return {figure,pose,trace,limbs,rig,chest}
}
