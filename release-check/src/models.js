const T=THREE,V=(...v)=>new T.Vector3(...v), up=V(0,1,0)
const geo=new Map(),mats=new Map()
function geometry(type,k=1){
 let key=type+'_'+k
 if(!geo.has(key))geo.set(key,type==='ball'?new T.SphereGeometry(1,12,9):type==='box'?new T.BoxGeometry(1,1,1):type==='ring'?new T.TorusGeometry(1,k,6,32):new T.CylinderGeometry(k,1,1,type==='sharp'?5:12))
 return geo.get(key)
}
function mat(c){
 if(c.isMaterial)return c
 if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.77,metalness:.07,flatShading:true}))
 return mats.get(c)
}
function add(p,m,x=0,y=0,z=0){p.add(m);m.position.set(x,y,z);return m}
const group=(p,...xyz)=>add(p,new T.Group(),...xyz)
function shape(p,g,c,x,y,z,w,h,d){
 const m=add(p,new T.Mesh(g,mat(c)),x,y,z)
 m.scale.set(w,h,d);m.castShadow=true;m.receiveShadow=true
 return m
}
const box=(p,c,x,y,z,w,h,d)=>shape(p,geometry('box'),c,x,y,z,w,h,d)
const ball=(p,c,x,y,z,w,h=w,d=w)=>shape(p,geometry('ball'),c,x,y,z,w,h,d)
const tube=(p,c,x,y,z,r,h,k=1,d=r)=>shape(p,geometry('tube',k),c,x,y,z,r,h,d)
function align(m,a,b){
 const axis=b.clone().sub(a)
 m.position.copy(a).lerp(b,.5);m.scale.y=axis.length()
 m.quaternion.setFromUnitVectors(up,axis.normalize());return m
}
const stick=(p,c,a,b,r,k=1,d=r)=>align(tube(p,c,0,0,0,r,1,k,d),V(...a),V(...b))
const bronze=0xc79342,gold=0xffd682,ink=0x151726,black=0x0e1119,leather=0x422c2a,red=0xbb2417,steel=0xccedee
function forge(p,w,off=false){
 const kind=w.kind,twin=['dual','tonfa','claw','fist'].includes(kind)
 if(off&&!twin)return
 const g=group(p),shaft=['staff','spear','glaive'].includes(kind)
 if(kind==='fist'||kind==='claw'){
  ball(g,kind==='claw'?bronze:0x454658,0,0,0,.1,.115,.105)
  for(let i=-1;i<2;i++){
   tube(g,kind==='claw'?steel:gold,0,kind==='claw'?.177:.092,i*.052,.024,kind==='claw'?.29:.052,.27)
  }
  return g
 }
 if(shaft||kind==='axe'||kind==='tonfa'){
  let end=shaft?1.2:kind==='axe'?.91:.42, start=shaft?-.77:-.27
  tube(g,leather,0,(end+start)/2,0,.027,end-start)
  for(const y of [start,start+.07,end-.095,end-.16,end])tube(g,bronze,0,y,0,.033,.033)
  tube(g,bronze,0,start,0,.037,.13)
  if(kind==='staff'){tube(g,bronze,0,end+.015,0,.034,.23);return g}
  if(kind==='tonfa'){stick(g,bronze,[0,.12,0],[-.2,.12,0],.034);return g}
  if(kind==='axe'){
   tube(g,0x465563,0,end-.05,0,.12,.31,1.7,.045)
   for(let i of [-1,1]){
    box(g,steel,i*.17,end-.05,0,.087,.34,.07).rotation.z=i*-.19
    box(g,0x424957,i*.13,end-.05,0,.065,.33,.08).rotation.z=i*-.19
   }
   tube(g,bronze,0,end+.13,0,.04,.29,.03)
  }else{
   ball(g,red,0,end-.035,0,.077,.095,.077)
   tube(g,red,0,end-.185,0,.094,.25,.5)
   if(kind==='spear'){
    tube(g,steel,0,end+.17,0,.079,.34,.015,.038)
   }else{
    tube(g,0x28717a,0,end+.18,0,.091,.54,1.37,.034)
    box(g,gold,-.111,end+.18,0,.04,.55,.034).rotation.z=.055
    tube(g,steel,-.04,end+.54,0,.116,.24,.01,.033).rotation.z=.32
    ball(g,bronze,0,end+.02,0,.086)
   }
  }
  return g
 }
 const dao=kind==='dao',len=twin?.59:1.07
 tube(g,leather,0,0,0,.027,.39)
 for(let i=-3;i<4;i++)tube(g,bronze,0,i*.049,0,.031,.012)
 ball(g,bronze,0,-.194,0,.046,.06,.046)
 tube(g,gold,0,.158,0,.122,.047,.85,.06)
 tube(g,bronze,0,.195,0,.067,.068,.81,.043)
 const blade=group(g,0,.213,0);blade.rotation.z=dao?.09:0
 tube(blade,steel,0,len*.455,0,dao?.066:.045,len*.91,dao?1.41:.78,.018)
 box(blade,0x6290a1,.002,len*.44,0,.018,len*.884,.039)
 tube(blade,steel,0,len*.985,0,dao?.091:.035,len*.17,.01,.018).rotation.z=dao?.46:0
 return g
}
function buildFighter(root,f){
 const id=f.cpu?f.school.id:-1, boss=id===9, pale=id===8||id===2||id===6
 const coat=f.foe?0x8b2926:id<0?0x174450:f.school.color, lining=f.foe?0x321824:id<0?0x132532:f.school.dark
 const trim=id===2||id===7?0xb2e3df:bronze, belt=id<0||id===8||id===4||boss?red:lining
 const skin=pale?0xffd6b0:[0,4,1,5].includes(id)?0xb87349:0xe9aa79
 const hair=id===8||boss?0xd5d6db:0x15131d, bald=id===0||id===5, bare=id===4||id===1
 const figure=group(root),rig=group(figure),chest=group(rig),head=group(chest,0,.71,0)
 const size=boss?1.19:id===5?1.11:pale?.96:1
 rig.scale.setScalar(size)
 const body=bare?skin:coat, width=boss||id===5||bare?.259:.219
 // Tapered jacket and crossed lapels
 tube(chest,body,0,.283,0,.132,.46,1.28,width*.8)
 ball(chest,body,0,.445,0,.173,.163,width*1.18)
 tube(chest,skin,0,.58,0,.084,.165,1.02,.092)
 if(!bare){
  for(let sign of [-1,1]){
   const a=[.112,.557,sign*.105],b=[.129,.149,sign*-.146]
   stick(chest,lining,a,b,.042,1,.043)
   stick(chest,trim,[.151,.56,sign*.095],[.158,.15,-sign*.145],.009)
  }
  for(let i=0;i<3;i++)ball(chest,trim,.166,.26+i*.07,.101-i*.045,.014)
 }else{
  for(let i of [-1,1])ball(chest,skin,.119,.418,i*.103,.075,.081,.116)
 }
 tube(chest,lining,0,.069,0,.162,.152,.96,.208)
 tube(chest,belt,0,.076,0,.166,.093,.96,.214)
 tube(chest,trim,0,.129,0,.165,.014,1,.211)
 ball(chest,trim,.166,.076,0,.032,.054,.063)
 ball(chest,0x235855,.192,.076,0,.015,.03,.031)
 // Raised seams and an enamel inset on the back, visible from the pursuit camera.
 if(!bare){
  for(let s of [-1,1]){
   stick(chest,lining,[-.092,.54,s*.116],[-.123,.16,s*.097],.031,.51)
   stick(chest,trim,[-.109,.548,s*.115],[-.145,.16,s*.097],.008,.62)
   stick(chest,trim,[-.094,.52,s*.139],[-.046,.435,s*(width+.022)],.009)
  }
  const badge=group(chest,-.174,.381,0)
  badge.rotation.y=PI*.5
  tube(badge,lining,0,0,0,.086,.015).rotation.x=PI*.5
  shape(badge,geometry('ring',.081),trim,0,0,-.01,.081,.081,.081)
  for(let k=0;k<6;k++){
   const petal=group(badge,0,0,-.014)
   petal.rotation.z=k*PI/3;ball(petal,trim,0,.039,0,.012,.029,.006)
  }
  ball(badge,gold,0,0,-.017,.012)
 }
 const gown=group(chest,0,.023,0)
 tube(gown,coat,0,-.093,0,.227,.224,.69,.277)
 tube(gown,trim,0,-.201,0,.229,.022,.96,.279)
 if(!bare)for(let side of [-1,1]){
  let flap=group(gown,-.11,-.04,.144*side)
  flap.rotation.z=-.42;flap.rotation.x=side*-.22
  const len=[8,6,-1,9].includes(id)?.72:.44
  box(flap,lining,-.028,-len/2,0,.123,len,.11)
  box(flap,trim,-.029,-len+.026,0,.128,.02,.115)
  box(flap,coat,.019,-len*.49,side*.065,.044,len,.022)
 }
 // Head, angular jaw, brow, swept bangs and hair tie
 ball(head,skin,0,.012,0,.148,.187,.14)
 tube(head,skin,.037,-.067,0,.085,.151,1.4,.089)
 ball(head,skin,.146,-.023,0,.033,.04,.026)
 for(const side of [-1,1]){
  ball(head,skin,-.017,-.008,.137*side,.034,.052,.024)
  const eye=group(head,.135,.003,.062*side)
  eye.rotation.y=-side*.47
  ball(eye,0x211a1c,0,0,0,.01,.011,.033)
  box(eye,hair,.003,.026,0,.016,.016,.081).rotation.x=-side*.17
  if(!bald)ball(head,hair,-.015,.06,.12*side,.078,.099,.035)
 }
 box(head,0x894c42,.133,-.084,0,.009,.009,.057)
 if(!bald){
  ball(head,hair,-.035,.091,0,.174,.151,.164)
  ball(head,hair,-.123,0,0,.076,.159,.151)
  if(!bare){
   ball(head,hair,-.09,.241,0,.096,.092,.095)
   tube(head,trim,-.089,.203,0,.089,.042)
   stick(head,trim,[-.094,.223,-.16],[-.094,.246,.18],.012)
   for(let s of [-1,1]){
    stick(head,hair,[.105,.14,s*.084],[.068,-.089,s*.139],.039,.12)
    stick(head,hair,[.089,.138,.119*s],[-.096,-.197,.161*s],.023,.1)
   }
  }else tube(head,coat,0,.095,0,.183,.047,.97,.162)
 }
 if(id===8||id===6){
  tube(head,0x825535,-.026,.239,0,.37,.178,.2)
  tube(head,trim,-.026,.156,0,.377,.022,.96)
 }
 if(boss){
  tube(head,bronze,-.022,.203,0,.146,.208,1.07)
  for(let j=-2;j<=2;j++)tube(head,gold,.074,.295,.061*j,.035,.23-.04*Math.abs(j),.03)
  ball(head,0xad2722,.139,.228,0,.031,.052,.028)
 }
 if([9,8,5].includes(id))tube(head,hair,.081,-.212,0,.017,.225,4.3)
 const tail=group(head,-.13,.21,0),scarf=group(chest,-.1,.561,-.046)
 if(!bare&&!bald&&id!==8&&id!==6){
  stick(tail,hair,[0,0,0],[-.228,-.11,.005],.06,1.18)
  stick(tail,hair,[-.22,-.1,.005],[-.43,-.59,.016],.074,.14)
 }
 if(id<0||boss||id===6||id===7){
  tube(chest,belt,0,.541,0,.185,.11,.78,.194)
  for(let k=0;k<2;k++){
   let m=group(scarf,0,-.027*k,.078*k)
   m.rotation.z=.12+k*.2
   stick(m,belt,[0,0,0],[-.41,-.045,0],.058,.8,.024)
   stick(m,belt,[-.4,-.045,0],[-.84+k*.14,.045,0],.047,.08,.02)
  }
 }
 const limbs=[-1,1].map(side=>{
  const upper=tube(rig,lining,0,0,0,.146,1,.75,.121),lower=tube(rig,lining,0,0,0,.097,1,.81,.087)
  const boot=tube(rig,black,0,0,0,.097,1,.86,.089),legband=tube(rig,trim,0,0,0,.1,1,.96,.092)
  const foot=group(rig)
  ball(foot,black,.046,0,0,.174,.085,.096);box(foot,leather,.046,-.053,0,.284,.041,.168)
  const shoulder=ball(rig,body,0,0,0,.119,.131,.123)
  const sleeve=tube(rig,body,0,0,0,.104,1,bare?.84:1.16)
  const cuff=tube(rig,bare?coat:trim,0,0,0,.124,1,.99)
  const elbow=ball(rig,bare?skin:body,0,0,0,.092)
  const fore=tube(rig,bare?skin:lining,0,0,0,.089,1,.78)
  const band=tube(rig,bare?0xeee4ce:leather,0,0,0,.087,1,.86)
  const edge=tube(rig,trim,0,0,0,.081,1,.96)
  const hand=group(rig);ball(hand,skin,0,0,0,.071,.082,.073)
  for(let finger=0;finger<4;finger++)ball(hand,skin,.037,.044-finger*.028,.031*side,.041,.019,.037)
  ball(hand,skin,.028,.036,-.049*side,.041,.024,.035)
  for(let k=0;k<3;k++)tube(band,k===1?lining:trim,0,k*.26,0,.99,.069,1)
  const bareHand=!f.cpu&&f.weapon.kind==='fist'
  const weapon=bareHand?null:forge(hand,f.weapon,side<0)
  if(bareHand){
   for(let i=0;i<5;i++)tube(band,i===4?red:0xe6d5b3,0,-.364+i*.178,0,1.04,.152,1)
  }
  if(boss||id===5||id===7){
   ball(shoulder,lining,0,.29,0,1.35,.86,1.16)
   tube(shoulder,trim,0,.1,0,1.4,.2,.95,1.24)
  }
  return {side,upper,lower,boot,legband,foot,shoulder,sleeve,cuff,elbow,fore,band,edge,hand,weapon}
 })
 return combatRig(f,{figure,rig,chest,head,limbs,tail,scarf,gown,width,size})
}
