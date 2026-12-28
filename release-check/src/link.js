// Keep this marker for server.py. Direct invites always use native WebRTC.
const arenaRelay=false
const roomAlphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function newRoomCode(){
 return Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>roomAlphabet[v%32]).join('')
}
const cleanRoomCode=value=>value.toUpperCase().replace(/[\s-]/g,'')
function hasRoomCode(code){return code.length===8&&[...code].every(c=>roomAlphabet.includes(c))}
let peerScript
function peerClient(){
 if(window.Peer)return Promise.resolve(window.Peer)
 if(!peerScript)peerScript=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.5/peerjs.min.js'
  script.referrerPolicy='no-referrer'
  const fail=()=>{script.remove();peerScript=null;reject(Error('Room service unavailable. Check your connection or use Direct invite.'))}
  const timer=setTimeout(fail,12000)
  script.onerror=()=>{clearTimeout(timer);fail()}
  script.onload=()=>{clearTimeout(timer);window.Peer?resolve(window.Peer):fail()}
  document.head.append(script)
 })
 return peerScript
}
function readInvite(value,role){
 const code=value.replace(/\s/g,'')
 if(!code.startsWith(role==='offer'?'WA1-I-':'WA1-R-')||code.length>32768)throw Error('Paste the complete '+(role==='offer'?'invite':'reply')+' from the other player.')
 let sdp=''
 try{sdp=atob(code.slice(6))}catch{}
 const media=sdp.match(/^m=.+/gm)
 if(!sdp.startsWith('v=0')||media?.length!==1||!media[0].startsWith('m=application ')||!sdp.includes('a=fingerprint:'))throw Error('The code is incomplete. Copy it again.')
 return {type:role,sdp}
}
class RoomLink{
 constructor(host,events){
  this.host=host;this.events=events;this.closed=false;this.live=false
 }
 fail(text){
  if(!this.closed)this.events.error(text)
 }
 timeout(ms,text){
  clearTimeout(this.timer);this.timer=setTimeout(()=>this.fail(text),ms)
 }
 relay(code){
  const protocol=location.protocol==='https:'?'wss:':'ws:'
  const socket=this.channel=new WebSocket(protocol+'//'+location.host+'/duel/'+(this.host?'host/':'join/')+code)
  this.timeout(11000,'The room server did not respond.')
  socket.onmessage=({data})=>{
   if(this.closed)return
   if(!this.live&&data==='waiting'){clearTimeout(this.timer);this.events.code(code)}
   else if(!this.live&&data==='paired')this.open()
   else if(this.live)this.receive(data)
  }
  socket.onclose=e=>this.fail(e.code===4002?'Room not found or already full. Check the code.':
   e.code===4001?'Room unavailable. Try creating a new room.':
   this.live?'Your opponent disconnected.':'The room expired or the server is unavailable.')
 }
 async cloud(code){
  if(arenaRelay)return this.relay(code)
  if(hostedRooms){this.channel=new ServerRoom(this,code);return}
  const PeerClient=await peerClient()
  if(this.closed)return
  const key='wuxia1-'+code,peer=this.peer=new PeerClient(this.host?key:'wanderer-'+newRoomCode()+newRoomCode(),{secure:true,debug:0})
  this.timeout(14000,'Room service timed out. Try Direct invite.')
  peer.on('open',()=>{
   if(this.closed)return
   clearTimeout(this.timer)
   if(this.host)this.events.code(code)
   else this.connectPeer(peer.connect(key,{reliable:true,serialization:'json',label:'wuxia-1'}))
  })
  peer.on('connection',conn=>{
   if(this.closed||!this.host||this.channel||conn.label!=='wuxia-1'){conn.close();return}
   this.connectPeer(conn)
  })
  peer.on('error',err=>{
   if(this.live)return
   this.fail(({'peer-unavailable':'Room not found. Check the code and ask the host to keep the room open.',
    'unavailable-id':'That room code is in use. Create a new room.'})[err.type]||'Could not connect to the room. Try Direct invite or another network.')
  })
  peer.on('disconnected',()=>{if(!this.live)this.fail('The room service disconnected. Please try again.')})
 }
 connectPeer(channel){
  this.channel=channel
  this.timeout(23000,'No answer. The room may be full or the network may block direct play.')
  channel.on('open',()=>this.open())
  channel.on('data',msg=>this.receive(msg))
  channel.on('close',()=>this.fail('The other player disconnected.'))
  channel.on('error',()=>this.fail('The connection was interrupted.'))
 }
 async direct(invite){
  const pc=this.pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
  pc.onconnectionstatechange=()=>{
   if(pc.connectionState==='failed')this.fail('Direct connection failed. Try a room code or a different network.')
  }
  const bind=channel=>{
   if(this.channel||channel.label!=='wuxia-1'){channel.close();return}
   this.channel=channel
   channel.onopen=()=>this.open()
   channel.onmessage=e=>this.receive(e.data)
   channel.onclose=()=>this.fail('Your opponent disconnected.')
   channel.onerror=()=>this.fail('The connection was interrupted.')
  }
  if(this.host)bind(pc.createDataChannel('wuxia-1',{ordered:true}))
  else{
   pc.ondatachannel=e=>bind(e.channel)
   await pc.setRemoteDescription(readInvite(invite,'offer'))
  }
  await pc.setLocalDescription(this.host?await pc.createOffer():await pc.createAnswer())
  if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
   const done=()=>{clearTimeout(this.gather);pc.onicegatheringstatechange=null;resolve()}
   pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')done()}
   this.gather=setTimeout(done,4800)
  })
  if(this.closed||this.live)return
  const sdp=pc.localDescription.sdp
  if(!sdp.includes('a=candidate:'))throw Error('No network connection found. Check WebRTC access in your browser.')
  this.events.code((this.host?'WA1-I-':'WA1-R-')+btoa(sdp))
  this.timeout(240000,'The invite expired. Create another one to try again.')
 }
 async accept(reply){
  const answer=readInvite(reply,'answer')
  await this.pc.setRemoteDescription(answer)
  if(!this.live)this.timeout(22000,'No response. Check that the other player still has the game open, or try a different network.')
 }
 open(){
  if(this.closed||this.live)return
  clearTimeout(this.timer)
  this.live=true;this.last=performance.now()
  this.events.open()
  if(this.closed)return
  this.pulse=setInterval(()=>{
   const now=performance.now()
   if(now-this.last>15000)return this.fail('Your opponent stopped responding.')
   if(now-this.last>5400&&this.channel instanceof ServerRoom)this.channel.recover()
   this.send(['ping',Math.floor(now)])
  },1800)
 }
 send(data){
  if(!this.live||this.closed)return
  try{
   if((this.channel.dataChannel||this.channel).bufferedAmount>131072)throw Error()
   this.channel.send(JSON.stringify(data))
  }catch{this.fail('Connection lost. The match has ended.')}
 }
 receive(raw){
  if(this.closed)return
  if(typeof raw!=='string'||raw.length>768)return this.fail('Unrecognized match data.')
  let msg
  try{msg=JSON.parse(raw)}catch{}
  if(!Array.isArray(msg))return this.fail('Invalid match data.')
  this.last=performance.now()
  if(msg[0]==='ping'||msg[0]==='pong'){
   if(!Number.isSafeInteger(msg[1]))return
   if(msg[0]==='ping')this.send(['pong',msg[1]])
   else this.events.latency(clamp(Math.round(this.last-msg[1]),0,9999))
   return
  }
  this.events.message(msg)
 }
 close(){
  if(this.closed)return
  this.closed=true;this.live=false
  clearInterval(this.pulse);clearTimeout(this.timer)
  this.channel?.close();this.pc?.close();this.peer?.destroy()
 }
}
