// Small, original instrument samples for the in-game score. Render once at
// build time. Their pitch, envelope, phrasing and dynamics change in play.
const {sin,cos,exp,PI}=Math,tau=PI*2,rate=24000
function instruments(){
 const bank={}
 let seed=104707
 const noise=()=>2*(seed=seed*16807%2147483647)/2147483647-1
 function record(id,seconds,wave){
  const len=Math.round(rate*seconds),data=new Float32Array(len)
  let peak=.001
  for(let i=0;i<len;i++){
   data[i]=wave(i/rate)*Math.min(1,i/28,(len-i)/1350)
   peak=Math.max(peak,Math.abs(data[i]))
  }
  const out=Buffer.alloc(len*2)
  for(let i=0;i<len;i++)out.writeInt16LE(Math.round(31500*data[i]/peak),i*2)
  bank[id]=out.toString('base64')
 }
 // Bridge resonance, beating and an initially sharp attack on plucked strings.
 for(const [id,hz,pick,decay] of [['silk',220,.164,1.16],['lute',293.6648,.267,2.85]]){
  let air=0
  const modes=Array.from({length:24},(_,i)=>{
   const n=i+1,f=hz*n*Math.sqrt(1+.000055*n*n)
   return [tau*f,sin(PI*pick*n)/Math.pow(n,.97),decay*(1+.095*i*i),noise()*.45]
  })
  record(id,id==='silk'?4.3:2,t=>{
   air+=.42*(noise()-air)
   const u=t+.000106*(1-exp(-t*85))
   let str=0
   for(const [f,g,r,p] of modes)str+=g*exp(-t*r)*(sin(u*f+p)+.24*sin(u*f*1.0022-p))
   return str*(1-exp(-t*610))+.27*air*exp(-t*112)+.13*sin(tau*392*t)*exp(-t*19)
  })
 }
 let low=0,high=0,air=0,phase=0
 record('reed',5.6,t=>{
  const n=noise()
  high+=.46*(n-high);low+=.133*(n-low);air+=.00095*(n-air)
  const vib=(1-exp(-t*2.7))*sin(tau*t*4.88+.52*sin(t*6.1))
  phase+=tau*440/rate*(1+vib*.0033+air*.032)
  const breath=(high-low)*(.23+.73*exp(-t*16))
  return (1+air*2+.05*vib+.034*sin(t*8.74))*(sin(phase)+.23*sin(phase*2+.7)+
    (.13+vib*.033)*sin(phase*3)+.031*sin(phase*4)+.017*sin(phase*6))+breath
 })
 const strings=Array.from({length:8},(_,i)=>[noise()*PI,1+noise()*.004,noise()*4,4.2+i*.19])
 record('bow',7.2,t=>{
  let s=0
  for(const [p,d,v,r] of strings){
   const a=tau*146.8324*t*d+p+.094*sin(t*tau*r+v)
   s+=(sin(a)+.398*sin(2*a+v)+.194*sin(3*a)+.085*sin(4*a+p)+.042*sin(6*a+v))*(.91+.09*cos(t*r+v))
  }
  return s+.049*noise()
 })
 let membrane=0
 record('drum',1.76,t=>{
  membrane+=.22*(noise()-membrane)
  const u=t+.0104*(1-exp(-64*t))
  return sin(tau*67*u)*exp(-3.61*t)+.55*sin(tau*102*u)*exp(-5.86*t)+
    .28*sin(tau*167*u)*exp(-10.4*t)+.18*sin(tau*332*u)*exp(-17*t)+membrane*(.8*exp(-21*t)+2*exp(-140*t))
 })
 return {rate,bank}
}
module.exports={instruments}
