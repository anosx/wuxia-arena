// Low-resolution depth-buffered triangle renderer for browsers without WebGL 2.
class CanvasRenderer{
 constructor(canvas){
  this.canvas=canvas;this.ctx=canvas.getContext('2d');this.shadowMap={}
  this.cache=new WeakMap();this.temp=new Float32Array(16384)
  this.view=new T.Matrix4();this.mvp=new T.Matrix4();this.normal=new T.Matrix3()
  this.sun=V(-.37,.84,-.37);this.front=V(.53,.53,.65);this.color=new T.Color()
  this.n=V();this.u=V();this.v=V()
 }
 setPixelRatio(){}
 setSize(w,h){
  const s=Math.min(1,860/w,600/h)
  this.w=this.canvas.width=Math.round(w*s);this.h=this.canvas.height=Math.round(h*s)
  this.frame=this.ctx.createImageData(this.w,this.h)
  this.rgb=new Uint32Array(this.frame.data.buffer);this.depth=new Float32Array(this.rgb.length)
 }
 tex(map){
  if(!this.cache.has(map)){
   const {width:w,height:h}=map.image,c=map.image.getContext('2d')
   this.cache.set(map,{w,h,pix:new Uint32Array(c.getImageData(0,0,w,h).data.buffer)})
  }
  return this.cache.get(map)
 }
 floor(map,cam){
  const {pix,w,h}=this.tex(map),plain=this.tex(map.userData.outer).pix,m=cam.matrixWorld.elements,W=this.w,H=this.h
  const s=2*Math.tan(cam.fov*PI/360)/H,x0=m[12],y0=m[13],z0=m[14]
  for(let y=0;y<H;y++){
   const q=(H/2-y)*s,r=m[5]*q-m[9]
   if(r>=0)continue
   const d=-y0/r,dx=d*m[0]*s,dz=d*m[2]*s
   let u=x0+d*(m[4]*q-m[8])-W*.5*dx,v=z0+d*(m[6]*q-m[10])-W*.5*dz
   const dep=cam.projectionMatrix.elements[14]/d-cam.projectionMatrix.elements[10]
   if(d>=28)continue
   const alpha=Math.round(255*(1-smooth((d-9.5)/18.5)))<<24
   for(let x=0;x<W;x++,u+=dx,v+=dz){
    const tx=(w*((u/28+.5)-Math.floor(u/28+.5)))|0,ty=(h*((v/28+.5)-Math.floor(v/28+.5)))|0
    const fog=unit((d-6)/27),col=(Math.abs(u)<=14&&Math.abs(v)<=14?pix:plain)[ty*w+tx]
    this.rgb[y*W+x]=fog?alpha|(mix(col&255,225,fog))|(mix((col>>8)&255,211,fog)<<8)|(mix((col>>16)&255,178,fog)<<16):col;this.depth[y*W+x]=dep
   }
  }
 }
 mesh(m){
  const g=m.geometry,p=g.attributes.position,ix=g.index?.array,mat=m.material
  const tex=mat.map&&this.tex(mat.map),uv=g.attributes.uv?.array
  const M=this.mvp.multiplyMatrices(this.view,m.matrixWorld).elements
  const W=this.w,H=this.h,f=this.temp,data=p.array,zbuf=this.depth,rgb=this.rgb
  if(p.count*4>f.length)return
  let minx=W,miny=H,maxx=0,maxy=0
  for(let i=0;i<p.count;i++){
   const x=data[3*i],y=data[3*i+1],z=data[3*i+2],j=i*4
   const w=1/(M[3]*x+M[7]*y+M[11]*z+M[15])
   f[j]=W*.5*(1+(M[0]*x+M[4]*y+M[8]*z+M[12])*w)
   f[j+1]=H*.5*(1-(M[1]*x+M[5]*y+M[9]*z+M[13])*w)
   f[j+2]=(M[2]*x+M[6]*y+M[10]*z+M[14])*w;f[j+3]=w
   minx=Math.min(minx,f[j]);miny=Math.min(miny,f[j+1]);maxx=Math.max(maxx,f[j]);maxy=Math.max(maxy,f[j+1])
  }
  if(minx>=W||miny>=H||maxx<=0||maxy<=0)return
  const normal=this.normal.getNormalMatrix(m.matrixWorld)
  this.color.copy(mat.color).convertLinearToSRGB()
  const R=this.color.r*255,G=this.color.g*255,B=this.color.b*255
  for(let i=0;i<Math.min(g.drawRange.count,ix?ix.length:p.count);i+=3){
   const ia=ix?ix[i]:i,ib=ix?ix[i+1]:i+1,ic=ix?ix[i+2]:i+2
   const a=ia*4,b=ib*4,c=ic*4,ax=f[a],ay=f[a+1],bx=f[b],by=f[b+1],cx=f[c],cy=f[c+1]
   const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
   if((det>=0&&mat.side!==T.DoubleSide)||Math.abs(det)<.06||f[a+3]<=0||f[b+3]<=0||f[c+3]<=0)continue
   const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(W-1,Math.max(ax,bx,cx))
   const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(H-1,Math.max(ay,by,cy))
   if(x1<x0||y1<y0)continue
   let lit=1
   if(!mat.isMeshBasicMaterial){
    const va=this.n.fromBufferAttribute(p,ia)
    this.u.fromBufferAttribute(p,ib).sub(va);this.v.fromBufferAttribute(p,ic).sub(va)
    const n=va.crossVectors(this.u,this.v).applyMatrix3(normal).normalize()
    lit=.733+.164*n.y+.19*Math.max(0,n.dot(this.sun))+.197*Math.max(0,n.dot(this.front))
   }
   const col=0xff000000|Math.min(255,R*lit)|Math.min(255,G*lit)<<8|Math.min(255,B*lit)<<16
   const du=(by-cy)/det,dv=(cy-ay)/det
   for(let y=y0;y<=y1;y++){
    let u=du*(x0-cx)+(cx-bx)*(y-cy)/det,v=dv*(x0-cx)+(ax-cx)*(y-cy)/det
    for(let x=x0;x<=x1;x++,u+=du,v+=dv){
     const w=1-u-v
     if(u<0||v<0||w<0)continue
     const z=u*f[a+2]+v*f[b+2]+w*f[c+2],j=y*W+x
     if(z>zbuf[j])continue
     let pixel=col,alpha=mat.opacity
     if(tex){
      const tx=clamp(Math.floor((u*uv[ia*2]+v*uv[ib*2]+w*uv[ic*2])*tex.w),0,tex.w-1)
      const ty=clamp(Math.floor((1-u*uv[ia*2+1]-v*uv[ib*2+1]-w*uv[ic*2+1])*tex.h),0,tex.h-1)
      pixel=tex.pix[ty*tex.w+tx];alpha*=(pixel>>>24)/255
      if(alpha<=0)continue
     }
     if(mat.depthWrite)zbuf[j]=z
     if(alpha>=.99)rgb[j]=pixel
     else{
      const old=rgb[j],q=1-alpha
      rgb[j]=0xff000000|((old&255)*q+(pixel&255)*alpha)|(((old>>8)&255)*q+((pixel>>8)&255)*alpha)<<8|(((old>>16)&255)*q+((pixel>>16)&255)*alpha)<<16
     }
    }
   }
  }
 }
 render(scene,cam){
  this.depth.fill(1);this.rgb.fill(0);scene.updateMatrixWorld();cam.updateMatrixWorld()
  this.view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  let solid=[],soft=[]
  scene.traverseVisible(o=>{
   if(!o.isMesh||o.userData.surround)return
   if(o.userData.ground)this.floor(o.material.map,cam)
   else (o.material.transparent?soft:solid).push(o)
  })
  for(const o of solid)this.mesh(o)
  for(const o of soft)this.mesh(o)
  this.ctx.putImageData(this.frame,0,0)
 }
}
