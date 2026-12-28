// Original nonmusical Foley. Render offline so the combat frame never waits on DSP.
const rate=36000,TAU=Math.PI*2,{sin,cos,exp,pow,tanh,abs}=Math
let seed=7788331
const rand=()=>((seed=seed*16807%2147483647)/2147483647)
const noise=()=>rand()*2-1
function clip(name,seconds,draw){
 const out=new Float32Array(Math.floor(seconds*rate))
 function layer(start,duration,gen){
  const offset=Math.round(start*rate)
  const N=Math.min(out.length-offset,Math.floor(duration*rate))
  for(let i=0;i<N;i++){
   const t=i/rate
   out[i+offset]+=gen(t,i/N,i)*Math.min(1,i/7,(N-i)/100)
  }
 }
 // Two moving resonant band-pass filters absorb and release broadband excitation.
 function dust(start,duration,from,to,q,gain,rise,fall){
  let l=0,b=0,l2=0,b2=0
  layer(start,duration,(t,u)=>{
   const hz=from*pow(to/from,u)
   const g=Math.tan(Math.PI*Math.min(11000,hz)/rate),k=1/q,r=1/(1+g*(k+g))
   const x=noise(),v1=r*(b+g*(x-l)),v2=l+g*v1
   b=2*v1-b;l=2*v2-l
   const a=r*(b2+g*(v1-l2)),c=l2+g*a;b2=2*a-b2;l2=2*c-l2
   return (a*.52+v1*.48)*Math.sqrt(4000/hz)*gain*Math.min(1,t/rise)*exp(-Math.max(0,t-rise)/fall)
  })
 }
 function ring(start,frequency,decay,gain,drop=0,rise=.0008){
  let p=rand()*TAU
  layer(start,Math.min(seconds,decay*7),(t,u)=>{
   p+=frequency*(1+drop*exp(-t/.013))*TAU/rate
   return sin(p)*gain*exp(-t/decay)*Math.min(1,t/rise)
  })
 }
 function ticks(start,length,num,center,vol){
  for(let i=0;i<num;i++){
   const delay=rand()**1.4
   dust(start+delay*length,.007+.043*rand(),center*(.6+rand()),center*.5,.79,vol*(1-delay)*(.3+rand()),.0007,.002+rand()*.006)
  }
 }
 function hitBass(start,freq,decay,gain){
  ring(start,freq,decay,gain,2.38,.002)
  dust(start,decay*6,200,52,.99,gain*1.6,.004,decay*.97)
  ring(start+.004,freq*1.84,decay*.53,gain*.39,.64)
 }
 function metal(start,freq,tail,gain){
  const ratios=[1,1.017,1.677,2.31,2.35,3.902,5.154,6.267,8.791,10.14]
  ratios.forEach((part,i)=>{
   const f=part*freq
   if(f<14000)ring(start+rand()*.004,f,tail*(.68+rand()*.66)/(1+.25*i),gain*(i<3?.28:.22)/Math.sqrt(1+.42*i),.004+rand()*.005)
  })
  dust(start,.174,7900,2180,.82,gain*.57,.001,.023)
 }
 function crack(start,gain){
  dust(start,.08,2740,720,.68,gain*1.21,.0005,.01)
  dust(start+.006,.14,638,195,.81,gain,.002,.02)
  dust(start+.012,.075,5500,1431,.84,gain*.53,.0008,.011)
  ticks(start,.052,18,3250,.49*gain)
 }
 function pass(start,duration,freq,gain,peak=.44){
  dust(start,duration,freq*1.6,freq*.38,.88,gain,duration*peak,duration*.145)
  dust(start+.018,duration*.88,freq*2.1,freq*.4,1.75,gain*.35,duration*(peak-.062),duration*.135)
  dust(start,duration,260,65,.61,gain*.92,duration*peak,duration*.18)
  dust(start,duration,5700,1250,.86,gain*.34,duration*peak,duration*.23)
 }
 draw({layer,dust,ring,ticks,hitBass,metal,crack,pass})
 let peak=.0001,mean=0
 for(let i=0;i<out.length;i++){
  mean+=.004*(out[i]-mean)
  out[i]=tanh((out[i]-mean)*1.27)
  peak=Math.max(peak,abs(out[i]))
 }
 const bytes=Buffer.alloc(out.length*2)
 for(let i=0;i<out.length;i++)bytes.writeInt16LE(Math.round(out[i]*30800/peak),i*2)
 return bytes.toString('base64')
}
function buildFoley(){
 seed=7788331
 const bank={}
 const put=(name,len,draw)=>{bank[name]=clip(name,len,draw)}
 put('step',.244,({dust,crack,ticks,ring})=>{
  ring(.002,462,.019,.19,.12);ring(.006,1094,.012,.132,.036)
  dust(.001,.047,3456,2314,.84,.317,.001,.006)
  dust(0,.13,216,113,.81,.88,.004,.027);ring(.003,164,.028,.21,.29)
  dust(.039,.15,530,177,.52,.51,.009,.031);ticks(.006,.138,24,5531,.234)
  dust(.022,.14,2720,940,.44,.24,.012,.048)
 })
 put('grit',.36,({dust,ticks,pass})=>{
  ticks(.003,.255,54,3440,.143);pass(0,.24,1068,.27)
  dust(.076,.24,360,142,.98,.36,.007,.056)
 })
 put('cloth',.32,({dust,ticks})=>{
  for(let i=0;i<4;i++)dust(.048*i,.134,1280+rand()*1950,524+rand()*1330,.62,.35+rand()*.19,.031,.031)
  ticks(.01,.21,15,4530,.106)
 })
 put('glove',.186,({pass,dust})=>{pass(0,.155,545,.82,.414);dust(.039,.127,221,92,1.04,.59,.021,.023)})
 put('leg',.292,({pass,dust})=>{pass(0,.256,467,.882);dust(.065,.187,980,230,1.7,.4,.032,.032)})
 put('staff',.314,({pass,dust})=>{pass(0,.276,343,.82);dust(.023,.257,1093,274,3.12,.283,.087,.026)})
 put('blade',.66,({pass,dust,metal})=>{
  pass(0,.207,916,.65,.469);dust(.003,.25,3660,952,1.39,.844,.081,.04)
  dust(.014,.235,1603,511,4.27,.175,.066,.034)
  metal(.086,1561,.142,.161)
 })
 put('axe',.423,({pass,dust,ticks})=>{
  pass(0,.35,284,1.02,.381);dust(.067,.248,834,241,2.1,.363,.061,.046)
  ticks(.095,.114,11,2370,.129)
 })
 put('pierce',.418,({pass,dust})=>{pass(0,.199,1210,.61);dust(.027,.24,4612,1866,1.9,.511,.044,.053)})
 put('palm',.339,({crack,hitBass,dust})=>{hitBass(.002,78,.047,.51);crack(.001,.806);dust(.019,.19,350,95,.8,.59,.004,.028)})
 put('knuckle',.386,({crack,hitBass,dust,ticks})=>{hitBass(.002,96,.053,.539);crack(.005,.729);ticks(.005,.077,26,1706,.419);dust(.014,.21,271,172,1.25,.41,.009,.04)})
 put('thump',.45,({crack,hitBass,dust})=>{hitBass(0,60,.073,.7);crack(.005,.52);dust(.017,.245,489,124,.742,.77,.005,.042);crack(.026,.28)})
 put('slice',.466,({dust,crack,ticks})=>{
  crack(0,.62);dust(.007,.226,7200,1320,.91,.77,.009,.037)
  ticks(.017,.183,43,2436,.238);dust(.02,.283,1867,243,1.34,.465,.006,.049)
 })
 put('wood',.46,({ring,crack,ticks,dust})=>{
  crack(0,.82);ticks(.003,.174,27,2634,.18)
  ;[338,582,1024,1843,3350,5248].forEach((f,i)=>ring(.002,f,.047/(1+i*.32),.38/(1+i*.22),.052))
  dust(.006,.213,720,147,.72,.7,.002,.044)
 })
 put('steel',.938,({metal,crack,hitBass})=>{
  metal(0,742,.226,.92);metal(.009,1188,.154,.43);crack(.001,.69);hitBass(0,110,.045,.327)
 })
 put('deflect',1.591,({metal,crack,hitBass,dust})=>{
  metal(0,904,.414,.99);metal(.006,1414,.326,.609);crack(.001,.61);hitBass(0,86,.088,.475)
  dust(.014,.559,4770,1355,.82,.331,.029,.148)
 })
 put('shatter',.932,({ticks,crack,hitBass,metal})=>{
  hitBass(0,63,.082,.75);crack(.008,1);crack(.042,.51);ticks(.012,.469,66,4631,.41)
  for(let i=0;i<9;i++)metal(.03+i*.043,1033+rand()*2015,.118,.12*(1-i*.083))
 })
 put('breath',.403,({dust,layer})=>{
  dust(.004,.292,976,530,1.67,.24,.021,.064)
  dust(.001,.227,2620,813,1.1,.186,.014,.061)
  let phase=0
  layer(.015,.229,(t,u)=>{
   phase+=TAU*(139-47*u+7*sin(t*89)+noise()*8)/rate
   const x=sin(phase),buzz=(x>0?x**3:0)
   return (buzz-.196)*(.44+.196*noise())*sin(Math.PI*u)**1.1*exp(-u*2.5)
  })
 })
 put('dash',.545,({pass,dust,ticks})=>{
  pass(0,.347,815,.61,.291);pass(.075,.327,1330,.42,.317)
  dust(.044,.46,242,63,.98,.629,.024,.092);ticks(.21,.226,21,2537,.139)
 })
 put('focus',.981,({dust,pass,ring})=>{
  dust(0,.955,96,572,1.26,.509,.681,.101);dust(.267,.649,278,3650,1.97,.354,.491,.081)
  dust(.025,.873,2430,5175,.65,.404,.726,.109)
  pass(.502,.437,268,.76,.504);ring(.025,52,.364,.18,.67,.124)
 })
 put('wave',1.21,({hitBass,dust,crack,ticks})=>{
  hitBass(.008,52,.194,.651);crack(0,.69);dust(.03,.988,380,65,1.21,.683,.015,.189)
  ticks(.053,.605,53,4239,.224);dust(.003,.719,3451,391,.72,.683,.009,.118)
 })
 put('gong',2.59,({hitBass,ring,metal,dust})=>{
  hitBass(.001,55,.237,.741);dust(0,.672,850,181,.7,.451,.011,.11)
  ;[123,131,206,274,342,498,673,974,1616,2626].forEach((f,i)=>ring(.009,f,.62/(1+i*.117),.152/(1+i*.211),.062,.013))
  metal(.001,613,.393,.14)
 })
 put('fall',.828,({hitBass,dust,crack,ticks})=>{
  hitBass(0,63,.099,.648);crack(.011,.53);ticks(.034,.535,68,1364,.178)
  hitBass(.133,87,.067,.268);dust(.042,.56,1162,102,.54,.595,.048,.113)
 })
 put('toggle',.297,({dust,ring,ticks})=>{dust(0,.105,2344,305,.71,.47,.003,.02);ring(.002,862,.036,.213,.038);ticks(.001,.038,6,2816,.135)})
 put('edge',.731,({metal,dust,ring,ticks})=>{
  metal(.004,1367,.153,.437)
  ring(.022,2382,.146,.067,.004,.013)
  dust(.008,.173,6234,2218,2.71,.231,.012,.04)
  ticks(.011,.13,17,3100,.072)
 })
 return bank
}
module.exports={buildFoley,rate}
