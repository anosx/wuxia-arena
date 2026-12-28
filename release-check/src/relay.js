// A downloaded file still uses PeerJS. The Python server sets arenaRelay.
const hostedBuild=false
const hostedRooms=typeof location!=='undefined'&&/^https?:$/.test(location.protocol)&&
 (hostedBuild||location.hostname.endsWith('.vercel.app'))

// Keep an ordered tail while a socket rotates. A peer's receive count is the
// exact prefix it already processed, including control and heartbeat packets.
class ServerRoom{
 constructor(link,code){
  this.link=link;this.code=code
  this.sent=0;this.received=0;this.tail=[];this.attempt=0
  this.connect()
 }
 connect(){
  const link=this.link
  if(link.closed)return
  const url=(location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/duel'
  const ws=this.ws=new WebSocket(url)
  this.connected=false
  this.deadline=setTimeout(()=>link.fail(this.token?'Could not resume the duel.':'The room server did not respond. Check your connection and try again.'),10000)
  ws.onopen=()=>{
   if(!link.closed)ws.send(JSON.stringify([link.host?'host':'join',this.token||this.code,this.received]))
  }
  ws.onmessage=({data})=>{
   if(link.closed)return
   if(this.connected){
    this.received++
    return link.receive(data)
   }
   if(data==='waiting'&&link.host){
    if(!this.token){
     clearTimeout(this.deadline)
     if(!this.waiting)link.events.code(this.code)
     this.waiting=true
    }
    return
   }
   let reply
   try{reply=JSON.parse(data)}catch{}
   if(!Array.isArray(reply)||reply[0]!=='paired'||!/^[a-f0-9]{48}$/.test(reply[1])||
      (this.token&&reply[1]!==this.token))return link.fail('Unexpected reply from the room server.')
   const missed=this.sent-reply[2]
   if(!Number.isSafeInteger(reply[2])||missed<0||missed>this.tail.length)
    return link.fail('Too many controls were lost. Create a new room.')
   clearTimeout(this.deadline)
   this.token=reply[1];this.attempt=0;this.connected=true
   for(let i=this.tail.length-missed;i<this.tail.length;i++)ws.send(this.tail[i])
   if(link.live){
    link.last=performance.now()
    link.events.status?.(false)
   }else link.open()
  }
  ws.onclose=({code})=>{
   clearTimeout(this.deadline)
   this.connected=false
   if(link.closed)return
   const errors={
    4000:'The room server rejected the connection. Refresh both games.',
    4001:'That code is in use. Create a new room.',
    4002:'This room already has two fighters.',
    4003:'The room server is busy. Try again in a moment.',
    4004:'Room not found. Check the code and use the same game URL as the host.',
    4008:'The room expired. Create a new one.',
    4009:'Your opponent left the room.'
   }
   // Another instance may receive a join before the host is reachable.
   const retry=code===4004||(this.token&&(code===4001||code===4002))||code===4010||code<4000
   if(retry&&this.attempt++<(this.token?9:code===4004?5:2)){
    if(this.token)link.events.status?.(true)
    this.retry=setTimeout(()=>this.connect(),Math.min(950,this.attempt*180)+Math.random()*120)
    return
   }
   link.fail(this.token&&retry?'Could not reconnect to your opponent. Start a new room.':
    errors[code]||'Cannot reach the server relay. Check your connection, then refresh both games.')
  }
 }
 recover(){
  if(!this.connected)return
  // Some mobile browsers wait minutes for a dead TCP connection to close.
  const old=this.ws
  old.onopen=old.onmessage=old.onclose=null
  old.close(4010,'Retry')
  this.link.events.status?.(true)
  this.connect()
 }
 get bufferedAmount(){return this.ws.bufferedAmount}
 send(text){
  this.sent++;this.tail.push(text)
  if(this.tail.length>128)this.tail.shift()
  if(this.connected&&this.ws.readyState===1)this.ws.send(text)
 }
 close(){
  clearTimeout(this.retry);clearTimeout(this.deadline)
  this.ws.close(4009,'Left')
 }
}
