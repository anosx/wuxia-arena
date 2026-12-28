function texture(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h
 draw(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
function floorTexture(marked=true){
 return texture(1536,1536,(c,w,h)=>{
  let seed=82;const r=()=>((seed=seed*16807%2147483647)/2147483647)
  c.fillStyle='#76796e';c.fillRect(0,0,w,h)
  for(let j=0;j<16;j++)for(let i=-1;i<12;i++){
   const x=i*144+(j%2)*72,y=j*96
   c.fillStyle=['#c6c0a8','#bcb6a2','#b4b29e','#bfbba4','#cbc4b0'][Math.floor(r()*5)]
   c.fillRect(x+1,y+1,142,94)
   c.fillStyle='#f7edd38a';c.fillRect(x+2,y+1,141,2)
   if(r()<.34){
    c.strokeStyle='#5149374a';c.lineWidth=1;c.beginPath();let q=x+r()*120;c.moveTo(q,y)
    for(let k=0;k<9;k++)c.lineTo(q+=r()*16-6,y+k*6)
    c.stroke()
   }
  }
  c.translate(768,768)
  if(marked){
  const ring=(radius,width,color,fill=false)=>{
   c.beginPath();c.arc(0,0,radius,0,TAU);c.fillStyle=c.strokeStyle=color;c.lineWidth=width
   fill?c.fill():c.stroke()
  }
  const green='#314e4d',gold='#d8b376',muted='#38514c99'
  ring(739,76,green);ring(762,7,gold);ring(710,5,gold);ring(682,7,green);ring(664,3,muted)
  for(let i=0;i<96;i++){
   c.rotate(TAU/96);c.strokeStyle=gold;c.lineWidth=4
   c.beginPath();c.moveTo(-23,735);c.lineTo(0,719);c.lineTo(23,735);c.lineTo(0,751);c.closePath();c.stroke()
  }
  ring(404,3,muted);ring(392,8,muted);ring(374,3,muted)
  ring(266,8,muted);ring(254,3,muted);ring(205,6,muted)
  for(let j=0;j<8;j++){
   c.rotate(TAU/8)
   c.fillStyle=muted
   for(let i=0;i<3;i++){
    let y=285+i*27
    c.fillRect(-63,y,55,15);c.fillRect(8,y,55,15)
    if(j&(1<<i))c.fillRect(-8,y,16,15)
   }
   c.save();c.rotate(PI/8);c.translate(0,318);c.rotate(PI/4)
   c.strokeStyle=muted;c.lineWidth=4;c.strokeRect(-16,-16,32,32);c.restore()
  }
  ring(179,3,'#dbc69dba',true)
  c.beginPath();c.arc(0,0,179,-PI/2,PI/2);c.arc(0,89.5,89.5,PI/2,-PI/2);c.arc(0,-89.5,89.5,PI/2,-PI/2,true);c.fillStyle=muted;c.fill()
  c.translate(0,-89);ring(24,1,'#dac69d',true);c.translate(0,178);ring(24,1,green,true);c.translate(0,-89)
  ring(179,4,muted)
  }
  for(let i=0;i<6000;i++){
   c.fillStyle=r()>.5?'#50452b0a':'#fffaed0f'
   c.beginPath();c.ellipse(r()*w-768,r()*h-768,r()*44,r()*22,r()*PI,0,TAU);c.fill()
  }
  // Petals caught in the paving, anchored in the same map as the stones.
  for(let i=0;i<220;i++){
   const angle=r()*TAU,radius=45+Math.sqrt(r())*965
   const dx=cos(angle)*radius,dy=sin(angle)*radius
   for(let k=0,count=1+r()*3;k<count;k++){
    const x=dx+(r()-.5)*78,y=dy+(r()-.5)*78,spin=r()*TAU
    c.fillStyle='#68173666';c.beginPath();c.ellipse(x+.5,y+1,2.4,1.44,spin,0,TAU);c.fill()
    c.fillStyle=['#d35668','#f28992','#ffadbb','#fff0dc'][Math.floor(r()*4)]
    c.beginPath();c.ellipse(x,y,1.8+r()*1.75,1.21+r()*.79,spin,0,TAU);c.fill()
   }
  }
  let im=c.getImageData(0,0,w,h),data=im.data
  for(let i=0;i<data.length;i+=4){const noise=(r()-.5)*24;data[i]+=noise;data[i+1]+=noise;data[i+2]+=noise}
  c.putImageData(im,0,0)
 })
}
const palettes=[
 ['none',0xffdfaa,0x972919],['saturate(.94) sepia(.23)',0xffc48b,0xb93b16],
 ['hue-rotate(24deg) saturate(.8)',0xcfefec,0x15655e],['saturate(.55) brightness(1.1)',0xffedd0,0x415875],
 ['sepia(.37) saturate(1.56)',0xffbd87,0xb72723],['hue-rotate(170deg) saturate(.6) brightness(.68)',0xaddcf8,0x243963],
 ['hue-rotate(310deg) saturate(1.1)',0xffbda1,0x722648],['saturate(.5) hue-rotate(170deg)',0xc6e7fb,0x46778b],
 ['hue-rotate(185deg) saturate(.55) brightness(.6)',0xc1dafa,0x414461],['sepia(.6) saturate(3.2) hue-rotate(322deg) brightness(.62)',0xff9664,0x8a0c17]]
// The ribbon follows the real striking limb or blade, in world space.
class StrikeTrail{
 constructor(world,cpu){
  this.points=[];this.position=new T.BufferAttribute(new Float32Array(16*2*3),3)
  const g=new T.BufferGeometry();g.setAttribute('position',this.position)
  const ix=[],colors=[],tone=new T.Color(cpu?0xff6323:0x47fffa)
  for(let i=0;i<16;i++){
   const j=i*2
   if(i<15)ix.push(j,j+1,j+2,j+2,j+1,j+3)
   colors.push(tone.r,tone.g,tone.b,1,.95,.81)
  }
  g.setIndex(ix);g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  this.mesh=new T.Mesh(g,new T.MeshBasicMaterial({color:tone,transparent:true,side:T.DoubleSide,depthWrite:false,vertexColors:true,blending:T.AdditiveBlending}))
  this.mesh.frustumCulled=false;this.mesh.visible=false;world.add(this.mesh)
 }
 update(r,t,f){
  if(t<(this.last||-10))this.points=[]
  this.last=t
  const list=this.points,a=f.action,duration=a?.ki?.18:.125
  if(r.strength>.05&&a){
   const move=a.startTick??a
   if(this.move!==move||this.form!==r.form){list.length=0;this.move=move;this.form=r.form}
   if(!list.length||list[0].t!==t)list.unshift({base:r.base.clone(),tip:r.tip.clone(),t})
  }
  while(list.length&&(list.length>16||t-list.at(-1).t>duration))list.pop()
  const m=this.mesh
  m.visible=list.length>1
  if(!m.visible)return
  m.material.opacity=(a?.ki?.71:.449)*unit(1-(t-list[0].t)/duration)
  for(let i=0;i<list.length;i++){
   const {tip,base,t:time}=list[i]
   const edge=tip.clone().lerp(base,(a?.ki?.9:.62)*unit(1-(t-time)/duration))
   this.position.setXYZ(2*i,edge.x,edge.y,edge.z)
   this.position.setXYZ(2*i+1,tip.x,tip.y,tip.z)
  }
  this.position.needsUpdate=true;m.geometry.setDrawRange(0,6*(list.length-1))
 }
}
// The engraved square and its surround share exact edges at ±14. No second
// surface can win a depth test under the engraving, even on 16-bit buffers.
function courtyardSurround(){
 const n=33,mid=(n-1)/2
 const g=new T.PlaneGeometry(28*n,28*n,n,n),v=g.attributes.position,uv=g.attributes.uv
 const hole=(mid*n+mid)*6,indices=g.index.array
 g.setIndex([...indices.subarray(0,hole),...indices.subarray(hole+6)])
 // Keep triangles small near play. Extend only the last row into the fog.
 const extent=x=>Math.abs(x)===n*14?Math.sign(x)*14014:x
 for(let i=0;i<v.count;i++){
  const x=extent(v.getX(i)),y=extent(v.getY(i))
  v.setXY(i,x,y);uv.setXY(i,x/28+.5,y/28+.5)
 }
 return g
}
class Stage{
 constructor(canvas){
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})
  const renderer=this.renderer=context?new T.WebGLRenderer({canvas,context,alpha:true,antialias:true}):new CanvasRenderer(canvas)
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  this.scene=new T.Scene()
  const world=this.scene
  this.camera=new T.PerspectiveCamera(48,1,.065,98)
  this.sun=add(world,new T.DirectionalLight(0xffdfaa,2.25),-4,9,-4)
  world.add(this.sun.target)
  this.sun.castShadow=true;this.sun.shadow.mapSize.set(1536,1536)
  Object.assign(this.sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.1,far:36})
  this.sun.shadow.camera.updateProjectionMatrix()
  this.sun.shadow.bias=-.0005;this.sun.shadow.normalBias=.022
  this.hem=add(world,new T.HemisphereLight(0xfff6de,0xc6c7d4,1.65))
  add(world,new T.DirectionalLight(0xe2f7ff,1.22),4,4,5)
  const map=floorTexture(),plain=floorTexture(false)
  plain.wrapS=plain.wrapT=T.RepeatWrapping
  map.userData.outer=plain
  this.floor=add(world,new T.Mesh(new T.PlaneGeometry(28,28),new T.MeshStandardMaterial({map,roughness:.78})))
  this.floor.rotation.x=-PI/2;this.floor.receiveShadow=true;this.floor.userData.ground=true
  // Fade the far floor into the painted sea of clouds. The canvas uses
  // premultiplied alpha, so fade RGB alongside coverage after tone mapping.
  this.floor.material.onBeforeCompile=shader=>{
   const end='#include <dithering_fragment>'
   shader.fragmentShader=shader.fragmentShader.replace(end,end+'\n gl_FragColor *= 1.0 - smoothstep(9.5, 28.0, vViewPosition.z);')
  }
  // One immovable inlaid courtyard. The paving outside it has no repeating emblems.
  this.outer=add(world,new T.Mesh(courtyardSurround(),new T.MeshStandardMaterial({map:plain,roughness:.78})))
  this.outer.material.onBeforeCompile=this.floor.material.onBeforeCompile
  this.outer.rotation.x=-PI/2;this.outer.receiveShadow=true;this.outer.userData.surround=true
  this.scene.fog=new T.Fog(0xe9d9bd,6,32)
  this.trails=[new StrikeTrail(world,false),new StrikeTrail(world,true)]
  const rim=add(world,new T.DirectionalLight(0xffd19a,1.27),6,3,-2)
  const blur=texture(128,128,c=>{
   let grad=c.createRadialGradient(64,64,2,64,64,64)
   grad.addColorStop(0,'#161819a8');grad.addColorStop(.49,'#1b191847');grad.addColorStop(1,'#130f1200')
   c.fillStyle=grad;c.fillRect(0,0,128,128)
  })
  this.contact=[0,1].map(()=>{
   const m=add(world,new T.Mesh(new T.PlaneGeometry(1.65,1.08),new T.MeshBasicMaterial({map:blur,transparent:true,depthWrite:false})))
   m.rotation.x=-PI/2;return m
  })
  this.ring=add(world,new T.Mesh(new T.RingGeometry(.957,1,80),new T.MeshBasicMaterial({color:0xff3917,transparent:true,opacity:.7,depthWrite:false})))
  this.ring.rotation.x=-PI/2
  this.particles=[];this.fxs=group(world)
  this.sparkGeo=new T.OctahedronGeometry(1)
  this.fxMats=[0xffe47d,0xfff6d3,0xff6732,0x75fff8,0xffefd3].map(color=>new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,depthWrite:false}))
  this.arcs=[new T.RingGeometry(.918,1,38,1,-1.31,2.62),new T.RingGeometry(.954,1,64)]
  this.flare=add(world,new T.PointLight(0xffac55,0,3.7))
  this.resize()
 }
 resize(){
  plumTrees(document.getElementById('plum'))
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(2150000/(innerWidth*innerHeight))))
  this.renderer.setSize(innerWidth,innerHeight,false)
  this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix()
 }
 load(duel){
  this.duel=duel;this.relight=true;this.resetView()
  for(let trail of this.trails)trail.points=[]
  if(this.cast)for(let m of this.cast)m.figure.removeFromParent()
  this.cast=[duel.p,duel.e].map(f=>buildFighter(this.scene,f))
  this.fxs.clear();this.particles.forEach(m=>{if(m.userData.arc)m.material.dispose()});this.particles=[]
  this.flare.intensity=0
  const l=duel.level,[filter,sun,banner]=palettes[l]
  document.getElementById('sky').style.filter=filter
  document.getElementById('plum').style.filter=filter
  this.sun.color.setHex(sun);this.hem.intensity=[5,8,9].includes(l)?1.06:1.53
  this.hem.color.setHex(l===9?0xffb0a8:l===8?0x8ec0ff:0xfff7ed)
  this.scene.fog.color.setHex(l===9?0xbd684c:l===8||l===5?0x8e99ac:0xe1d3b1)
  this.draw(0,-1.58)
 }
 effect(event,f,a){
  const C=cos(f.angle),S=-sin(f.angle),r=Math.random
  if(event==='rage'||event==='swing'&&a?.ki&&a.landed===a.hits){
   const circle=a?.ki||event==='rage',m=add(this.fxs,new T.Mesh(this.arcs[circle?1:0],this.fxMats[f.cpu||f.foe?2:3].clone()),f.x,.97,f.z)
   m.rotation.order='YXZ';m.rotation.y=f.angle
   m.rotation.x=circle?-PI/2:a.form==='chop'?.1:-1.01
   m.userData={arc:true,life:circle?.42:.215,t:0,size:a?.range||3.7,circle};this.particles.push(m)
   return
  }
  if(!['block','impact','parry','dodge','broken'].includes(event))return
  const dodge=event==='dodge',big=event==='parry'||a?.ki
  if(!dodge){
   this.flare.position.set(f.x+C*.4,1.324,f.z+S*.4);this.flare.intensity=big?15:6
  }
  for(let i=0;i<(big?38:dodge?9:19);i++){
   const m=add(this.fxs,new T.Mesh(this.sparkGeo,this.fxMats[dodge?4:event==='parry'?3:Math.floor(r()*3)]),f.x+C*.23,dodge?.09:f.hitHeight,f.z+S*.23)
   const vel=V((r()-.5)*8,(r()-.38)*7,(r()-.5)*7)
   m.userData={vel,t:0,life:.16+r()*.34}
   m.quaternion.setFromUnitVectors(up,vel.clone().normalize())
   this.particles.push(m)
  }
 }
 draw(dt,t){
  const {p,e}=this.duel
  this.cast.forEach((m,i)=>{
   const f=i?e:p;m.pose(t,dt);this.trails[i].update(m.trace,t,f)
   this.contact[i].position.set(f.x,.01,f.z)
  })
  const a=e.action
  this.ring.visible=!!a&&a.t<(a.beats[a.landed]?.at||0)&&a.ki
  if(this.ring.visible){
   this.ring.position.set(e.x,.024,e.z);this.ring.scale.setScalar(a.range)
   this.ring.material.opacity=.23+unit(a.t/a.wind)*.62
  }
  for(let i=this.particles.length-1;i>=0;i--){
   const m=this.particles[i],v=m.userData;v.t+=dt
   const k=v.t/v.life
   if(k>=1){
    m.removeFromParent();if(v.arc)m.material.dispose()
    this.particles.splice(i,1);continue
   }
   if(v.arc){
    m.scale.setScalar((v.circle?.15+.93*k:.56+.5*k)*v.size);m.material.opacity=(1-k)*.84
    if(!v.circle)m.rotation.z=.37-k
    else m.position.y=1-k*.94
   }else{
    m.position.addScaledVector(v.vel,dt);v.vel.y-=11*dt
    m.scale.set(.021*(1-k),.16*(1-k),.021*(1-k))
   }
  }
  this.flare.intensity*=Math.exp(-dt*20)
  this.positionCamera(dt)
  // Move the shadow map only when the fight leaves its central region.
  // Quantize in light space to avoid crawling shadow edges.
  const target=this.sun.target.position
  if(Math.hypot(p.x-target.x,p.z-target.z)>6||this.relight){
   const az=atan2(-5,-4),co=cos(az),si=sin(az),tilt=9/Math.sqrt(122)
   const u=Math.round((co*p.x-si*p.z)*64)/64
   const v=Math.round((si*p.x+co*p.z)*tilt*64)/(64*tilt)
   target.set(co*u+si*v,0,co*v-si*u)
   this.sun.position.set(target.x-7.5,13.5,target.z-6)
   this.relight=false
  }
  this.renderer.render(this.scene,this.camera)
 }
 resetView(){
  this.focus=V();this.screenX=0;this.screenZ=0;this.yaw=0;this.newView=true;this.pan=null
 }
 positionCamera(dt){
  const {p,e,camera}=this.duel,cam=this.camera
  const narrow=unit((1.3-cam.aspect)/.85)
  const snap=this.newView||this.viewAspect!==cam.aspect||this.viewMode!==camera
  this.viewMode=camera;this.viewAspect=cam.aspect
  const blend=k=>snap?1:1-Math.exp(-dt*k)
  this.newView=false
  if(camera==='shoulder'){
   const desired=atan2(p.z-e.z,e.x-p.x),bearing=angleDelta(desired,this.yaw)
   this.yaw=desired-clamp(bearing*(1-blend(12)),-.26,.26)
   const front=V(cos(this.yaw),0,-sin(this.yaw)),right=V(sin(this.yaw),0,cos(this.yaw))
   const hero=V(p.x,0,p.z),target=V(e.x,0,e.z)
   this.focus.lerp(hero,blend(19))
   if(this.focus.distanceTo(hero)>.29)this.focus.sub(hero).setLength(.29).add(hero)
   cam.position.copy(this.focus).addScaledVector(front,-2.55-1.79*narrow).addScaledVector(right,1.96-.94*narrow)
   cam.position.y=2.045
   // A fixed pitch keeps the horizon level even during a close pass.
   const distance=hero.distanceTo(target)
   const offset=Math.atan2(1.814-.8*narrow,2.55+1.79*narrow+distance*mix(.67,.53,narrow))
   this.shoulder=mix(this.shoulder??offset,offset,blend(6))
   const aim=cam.position.clone().addScaledVector(front,cos(this.shoulder)).addScaledVector(right,-sin(this.shoulder))
   aim.y-=.185-.042*narrow;cam.fov=49+8*narrow;cam.lookAt(aim)
  }else{
   // Steady is a world-space tripod. Test the fighters against the frame,
   // never their velocity, animation or hit state. Only recompose at an edge.
   const yaw=this.duel.reverse?.88+PI:.88,c=cos(yaw),s=sin(yaw)
   const x1=p.x*s+p.z*c,x2=e.x*s+e.z*c,z1=p.x*c-p.z*s,z2=e.x*c-e.z*s
   const depth=7.45+3.85*narrow,eye=3.38+1.34*narrow
   const pitch=Math.atan2(eye-1,depth)
   cam.fov=48+8*narrow
   const scale=Math.tan(cam.fov*PI/360)*cam.aspect*cos(pitch)
   const centerX=(x1+x2)/2,centerZ=(z1+z2)/2,near=Math.min(z1,z2)
   const frame=(margin,pad,limit)=>{
    const k=scale*margin
    const fit=centerZ+depth-(Math.abs(x1-x2)+2*pad)/(2*k)
    const z=Math.min(limit,near+depth*.385,fit)
    const a=(depth+z1-z)*k-pad,b=(depth+z2-z)*k-pad
    return {z,left:Math.max(x1-a,x2-b),right:Math.min(x1+a,x2+b)}
   }
   const field=frame(.89,.48,Infinity)
   const outside=this.screenX<field.left||this.screenX>field.right||
     this.screenZ>field.z||this.screenZ<Math.min(centerZ,field.z)-4.6
   if(snap||outside||this.pan){
    const view=frame(.79,.66,centerZ)
    const x=clamp(centerX,view.left,view.right),z=view.z
    if(snap){this.screenX=x;this.screenZ=z;this.pan=null}
    else{
     // One critically damped pan through sustained travel. Hysteresis
     // prevents restarting the pan for small steps near the old boundary.
     const a=this.pan??={vx:0,vz:0}
     const k=9+5*narrow,decay=Math.exp(-k*dt)
     if(outside)a.ending=false
     if(a.ending){
      this.screenX+=a.vx*(1-decay)/k;this.screenZ+=a.vz*(1-decay)/k
      a.vx*=decay;a.vz*=decay
      if(hypot(a.vx,a.vz)<.01)this.pan=null
     }else{
      const dx=this.screenX-x,dz=this.screenZ-z
      const du=(a.vx+k*dx)*dt,dv=(a.vz+k*dz)*dt
      this.screenX=x+(dx+du)*decay;this.screenZ=z+(dz+dv)*decay
      a.vx=(a.vx-k*du)*decay;a.vz=(a.vz-k*dv)*decay
      if(!outside&&hypot(dx,dz)<.38&&hypot(a.vx,a.vz)<1.65)a.ending=true
     }
    }
   }
   const x=this.screenX,z=this.screenZ-depth
   cam.position.set(x*s+z*c,eye,x*c-z*s)
   cam.lookAt(cam.position.x+c,eye-Math.tan(pitch),cam.position.z-s)
  }
  cam.updateProjectionMatrix()
 }
}
