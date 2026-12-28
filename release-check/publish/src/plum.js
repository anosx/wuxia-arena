// Paint the edge trees just once for each viewport, in the same layer as
// the distant mountains. All their detail stays still as combat advances.
function plumTrees(canvas){
 const c=canvas.getContext('2d'),w=innerWidth,h=innerHeight
 const ratio=Math.min(devicePixelRatio,2,2400/w),unit=Math.min(w/1280,h/665)
 canvas.width=Math.ceil(w*ratio);canvas.height=Math.ceil(h*.48*ratio)
 c.scale(ratio,ratio)
 let seed=184
 const r=()=>((seed=seed*16807%2147483647)/2147483647)
 function dot(x,y,a,b,col,turn=0){
  c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,turn,0,TAU);c.fill()
 }
 function flower(x,y,size){
  c.save();c.translate(x,y);c.rotate(r()*TAU);c.scale(size,size*(.62+r()*.45))
  const tone=r(),dusk=tone>.68
  dot(0,.06,.78,.68,'#87243aa6')
  const ink=c.createRadialGradient(0,0,.07,0,0,1.03)
  ink.addColorStop(0,'#ae2141');ink.addColorStop(.43,dusk?'#d33155':'#f2678a')
  ink.addColorStop(.95,dusk?'#ff8594':tone<.32?'#fff1de':'#ffbdc3')
  for(let j=0;j<5;j++){
   c.rotate(TAU/5)
   dot(.53,.02,.44+r()*.1,.418,ink,r()*.38-.19)
   dot(.89,.06,.06,.18,'#fff7df97',.25)
   dot(.31,-.05,.25,.064,'#e43561af',-.22)
  }
  dot(0,0,.24,.24,'#ac2446')
  for(let j=0;j<9;j++){
   c.rotate(TAU/9);const len=.24+r()*.24
   dot(len/2,0,len/2,.014,'#ffeed6');dot(len,0,.05,.04,'#ffe6a1')
  }
  c.restore()
 }
 const tips=[]
 function twig(points,weight){
  c.lineCap='round'
  const steps=points.length-1
  for(let j=0;j<steps;j++){
   const [x,y]=points[j],[a,b]=points[j+1]
   const d=hypot(a-x,b-y),n=Math.ceil(d/5),nx=(b-y)/d,ny=(x-a)/d
   let px=x,py=y
   for(let k=1;k<=n;k++){
    const t=k/n,radius=.39+weight*(1-(j+t)/steps)**1.22
    const dx=mix(x,a,t)+r()*1.7,dy=mix(y,b,t)+r()*1.8
    const line=(width,offset,col)=>{
     c.lineWidth=width;c.strokeStyle=col;c.beginPath()
     c.moveTo(px+nx*offset,py+ny*offset);c.lineTo(dx+nx*offset,dy+ny*offset);c.stroke()
    }
    line(radius*2,0,'#38212a')
    if(radius>1.8){
     line(radius*.79,radius*.42,'#784238')
     line(.4+r()*1.3,radius*.73,'#c68255b3')
     if(r()>.44)dot(dx,dy,r()*radius,.44,'#211f28',Math.atan2(b-y,a-x))
    }
    px=dx;py=dy
    if(radius<5.1&&r()<.27)tips.push([dx,dy,false])
   }
   if(j>steps*.45||weight<4)tips.push([a,b,j===steps-1])
  }
 }
 function bloom(){
  for(const [x,y,end] of tips){
   const count=end?3:Math.floor(2+r()*4)
   for(let i=0;i<count;i++){
    const angle=r()*TAU,k=2+r()*10,u=x+k*cos(angle),v=y+k*sin(angle)
    c.strokeStyle='#542437';c.lineWidth=.9;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
    if(r()<.34){
     dot(u,v,3.5,2.6,'#96213a',angle);dot(u,v-1.1,2.6,1.9,'#f9657b',angle)
    }else flower(u,v,3.5+r()*5.7)
   }
  }
  tips.length=0
 }
 c.save();c.translate(w,h*.423);c.scale(-unit,unit*.94)
 twig([[-26,20],[16,-6],[31,-35],[66,-43],[83,-70],[124,-87],[150,-85],[179,-108],[225,-111],[254,-127]],15)
 twig([[32,-34],[49,-63],[51,-101],[75,-129],[84,-158]],5)
 twig([[50,-97],[31,-119],[25,-158]],3)
 twig([[67,-43],[110,-51],[132,-46],[157,-63]],3.4)
 twig([[87,-70],[94,-96],[113,-118],[112,-138],[138,-164]],3)
 twig([[149,-85],[191,-79],[231,-91],[263,-89],[289,-97]],3.1)
 twig([[179,-108],[184,-133],[205,-149]],2.8)
 twig([[13,-3],[70,-14],[94,-33]],4)
 twig([[32,-39],[20,-66],[-7,-82]],3)
 bloom();c.restore()
 c.save();c.translate(0,h*.426);c.scale(unit*.86,unit*.77)
 twig([[-15,13],[18,-52],[55,-83],[61,-101],[103,-129],[125,-131],[146,-153]],10)
 twig([[16,-53],[49,-63],[68,-51],[109,-64],[143,-61],[177,-83]],4.2)
 twig([[53,-82],[26,-99],[20,-126],[1,-149]],4)
 twig([[60,-93],[104,-89],[128,-105]],2)
 twig([[20,-48],[23,-11],[43,-9],[81,-31]],3)
 twig([[103,-131],[113,-161],[145,-192]],2.2)
 bloom();c.restore()
}
