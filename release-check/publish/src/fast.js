// Optional second route for time-sensitive input only. Room membership,
// round transitions and a reliable copy of every input stay on the relay.
class FastInputs{
 constructor(s){
  this.room=s
  this.parts=[]
  this.previous=[]
  this.pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
  this.timeout=setTimeout(()=>this.close(),16000)
  let dc
  try{
   dc=this.dc=this.pc.createDataChannel('wuxia-controls',{
    negotiated:true,id:0,ordered:false,maxRetransmits:0
   })
  }catch{this.close();return}
  dc.onclose=dc.onerror=()=>this.close()
  dc.onopen=()=>{
   clearTimeout(this.timeout)
   const probe=()=>{
    this.probe=Math.floor(performance.now())
    this.send(['ping',this.probe])
   }
   probe()
   this.timer=setInterval(probe,1300)
  }
  dc.onmessage=event=>this.receive(event.data)
  if(s.host)this.describe().catch(()=>this.close())
 }
 async describe(){
  const pc=this.pc
  await pc.setLocalDescription(this.room.host?await pc.createOffer():await pc.createAnswer())
  if(this.closed)return
  if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
   const done=()=>{clearTimeout(this.gather);pc.onicegatheringstatechange=null;resolve()}
   pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')done()}
   this.finishGather=done
   this.gather=setTimeout(done,2900)
  })
  if(this.closed)return
  const data=btoa(pc.localDescription.sdp)
  if(data.length>32000||!pc.localDescription.sdp.includes('a=candidate:'))return this.close()
  for(let i=0;i<data.length;i+=640)this.room.link.send(['rtc',i/640,i+640>=data.length,data.slice(i,i+640)])
 }
 async signal(i,last,data){
  if(this.closed)return
  if(!this.parts||this.parts.length!==i||i>=50||typeof last!=='boolean'||
     typeof data!=='string'||data.length>640)return this.close()
  this.parts.push(data)
  if(!last)return
  const host=this.room.host
  const offer=readInvite((host?'WA1-R-':'WA1-I-')+this.parts.join(''),host?'answer':'offer')
  this.parts=null
  await this.pc.setRemoteDescription(offer)
  if(!this.closed&&!host)await this.describe()
 }
 get active(){
  return !this.closed&&this.dc.readyState==='open'&&performance.now()-this.sample<3100&&
   (this.room.delay===null||this.rtt<this.room.delay)
 }
 send(msg){
  if(this.closed||this.dc.readyState!=='open'||this.dc.bufferedAmount>4096)return
  try{this.dc.send(JSON.stringify(msg))}catch{this.close()}
 }
 pad(first,batch){
  // Each end measures a different RTT. Always offer the second copy while
  // open so the receiver can choose the faster route independently.
  if(this.closed||this.dc.readyState!=='open'||this.room.retrying)return
  // Repeat the preceding three ticks to cover a dropped datagram.
  if(this.end!==first||this.serial!==this.room.serial)this.previous=[]
  const values=this.previous.concat(batch).slice(-8)
  this.end=first+batch.length;this.serial=this.room.serial
  this.send(['pad',this.serial,this.end-values.length,values])
  this.previous=values.slice(-3)
 }
 receive(raw){
  if(this.closed||typeof raw!=='string'||raw.length>180)return
  let msg
  try{msg=JSON.parse(raw)}catch{return}
  if(!Array.isArray(msg)||!Number.isSafeInteger(msg[1]))return
  const [kind,id,first,batch]=msg,s=this.room
  if(kind==='ping')return this.send(['pong',id])
  if(kind==='pong'&&id===this.probe){
   this.sample=performance.now()
   this.rtt=Math.round(this.sample-id)
   this.probe=null
   networkLabel(s)
  }
  if(kind==='pad'&&s.phase==='playing'&&id===s.serial&&this.active&&!s.retrying){
   if(s.game.receiveCopy(first,batch))s.lastInput=performance.now()
  }
 }
 close(){
  if(this.closed)return
  this.closed=true
  clearInterval(this.timer);clearTimeout(this.timeout);this.finishGather?.()
  this.dc?.close();this.pc.close()
 }
}
