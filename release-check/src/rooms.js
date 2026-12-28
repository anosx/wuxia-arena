// One private two-player room lives until either participant leaves.
let online=null,alias='',preferredGear=null
function roomPanel(title,body,tag='Private duel · Best of three'){
 panel('room',title,'<div class="duelPaper"><div class="sectiontag">'+tag+'</div>'+body+'<div id="roomError" role="alert"></div></div>')
 $('menu').inert=true
 $('overlay').querySelector('.paper').classList.add('roomPaper')
 $('overlay').querySelector('.bookhead .round').dataset.act='home'
}
const roomText=(text)=>'<p class="roomText">'+text+'</p>'
const roomRow=(...buttons)=>'<div class="roomRow">'+buttons.join('')+'</div>'
const inviteBox=(id,label,readonly=false)=>'<label class="roomField">'+label+'<textarea id="'+id+'" '+(readonly?'readonly':'')+' spellcheck="false" maxlength="32768" placeholder="Paste the full code here"></textarea></label>'
function roomProblem(message){
 if($('roomError'))$('roomError').textContent=message
 else notify(message)
}
function chooseOnline(direct=false){
 shutdownRoom()
 const options=save.weapons.flatMap(w=>w===2?[2,10]:[w])
 if(!options.includes(preferredGear))preferredGear=save.weapon===2&&save.fist?10:save.weapon
 const profile='<div class="duelProfile"><label class="roomField">Fighter name<input id="nickname" maxlength="16" autocomplete="off" placeholder="Wanderer"></label><label class="roomField">Fighting style<select id="onlineGear">'+options.map(n=>'<option value="'+n+'" '+(preferredGear===n?'selected':'')+'>'+(n===10||n===2?'Fists · '+fightingArts[n].style:arms[n].name)+'</option>').join('')+'</select></label></div>'
 const code='<div class="roomOptions"><section><h3>Create a room</h3>'+roomText('Send a private code to a friend.')+act('netHost','Create room',true)+'</section><span>or</span><section><h3>Join a room</h3><input id="joinCode" class="shortCode" autocomplete="off" autocapitalize="characters" maxlength="12" aria-label="Room code" placeholder="XXXX-XXXX" spellcheck="false">'+act('netJoin','Join room')+'</section></div>'
 const fast=!direct&&hostedRooms&&!arenaRelay&&window.RTCPeerConnection?
  '<label class="fastPlay"><input type="checkbox" id="fastPlay"><span>Try lower ping with a direct connection<small>Both players must opt in. Shares network addresses with your opponent.</small></span></label>':''
 const manual=roomText('Host creates an invite. The guest pastes it below and sends their reply back. The host enters that reply to connect.')+roomRow(act('netOffer','Create invite',true))+'<div class="orLine">or</div>'+inviteBox('invite','Join with an invite')+roomRow(act('netAnswer','Generate reply'))
 roomPanel(direct?'Direct invite':'Online PvP',profile+(direct?manual:code)+fast+
  '<div class="roomHint">'+(direct?'Only exchange these codes privately. They contain network details.':arenaRelay||hostedRooms?'Server relay · Play across networks. Both players should open the same game URL. Keep the code private.':'Room codes use PeerJS. Share only with a trusted friend. Both players need this version of the game.')+'</div>'+
  '<button class="textLink" data-act="'+(direct?'netMain':'netDirect')+'">'+(direct?'Use a room code':'Use a direct invite instead')+'</button>')
 $('nickname').value=alias
 $('nickname').oninput=e=>{alias=e.target.value}
 $('onlineGear').onchange=e=>{preferredGear=Number(e.target.value)}
 if(!direct)$('joinCode').onkeydown=e=>{if(e.key==='Enter')action('netJoin')}
}
function showCode(state,value){
 if(!state.direct){
  roomPanel('Room created',roomText('Send this code to your friend. Keep the room open while they join.')+
   '<output class="duelCode" id="outCode"></output>'+roomRow(act('netCopy','Copy code',true))+
   '<div class="roomWaiting">Waiting for a challenger</div>'+roomRow(act('netMain','Cancel')))
  $('outCode').textContent=value.slice(0,4)+'-'+value.slice(4)
 }else{
  const msg=state.host?'Send your invite to your friend. Paste their reply below.':'Send this reply back to the host and keep this screen open.'
  roomPanel(state.host?'Invite a friend':'Send your reply',roomText(msg)+inviteBox('outCode',state.host?'Your invite':'Your reply',true)+
   roomRow(act('netCopy',state.host?'Copy invite':'Copy reply',!state.host))+
   (state.host?inviteBox('reply','Reply from guest')+roomRow(act('netAccept','Connect',true)):'<div class="roomWaiting">Waiting for the host</div>')+roomRow(act('netDirect','Cancel')))
  $('outCode').value=value
 }
}
async function copyInvite(){
 const node=$('outCode'),value=node.value||node.textContent
 try{await navigator.clipboard.writeText(value);notify('Copied');return}catch{}
 if(node.select)node.select()
 else{
  const r=document.createRange();r.selectNodeContents(node)
  const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r)
 }
 let copied=false
 try{copied=document.execCommand('copy')}catch{}
 notify(copied?'Copied':'Select and copy the code above')
}
function shutdownRoom(tell=true){
 const s=online
 if(!s)return
 online=null
 clearTimeout(s.deadline)
 s.fast?.close()
 if(tell)s.link.send(['leave'])
 s.link.close()
 $('netStatus').hidden=true
}
function lostRoom(reason){
 if(!online)return
 const direct=online.direct
 shutdownRoom(false);home()
 roomPanel('Duel ended',roomText(reason)+roomRow(act('netMain','Online PvP',true),act('netDirect','Direct invite'),act('home','Main menu')),direct?'Direct invite':'Online PvP')
}
async function connectRoom(host,direct){
 if(online)return
 const useServer=!direct&&(arenaRelay||hostedRooms)
 if(useServer&&!window.WebSocket)return roomProblem('This browser does not support WebSockets. Please use a current browser.')
 if(!useServer&&!window.RTCPeerConnection)return roomProblem('WebRTC is unavailable. Use a recent browser with WebRTC enabled.')
 const me={name:alias.trim()||(host?'Jade Crane':'Red Lotus'),weapon:preferredGear===10?2:preferredGear,fist:+(preferredGear===10)}
 if(!validPlayer(me))return roomProblem('Use up to 16 letters, numbers, spaces, _ or - for your name.')
 const invitation=direct&&!host?$('invite').value:''
 const id=direct?'':host?newRoomCode():cleanRoomCode($('joinCode').value)
 if(!direct&&!hasRoomCode(id))return roomProblem('Enter the 8-character code from the host.')
 if(direct&&!host){try{readInvite(invitation,'offer')}catch(e){return roomProblem(e.message)}}
 const lowPing=!direct&&hostedRooms&&!arenaRelay&&!!$('fastPlay')?.checked
 const s=online={host,direct,useServer,lowPing,me,phase:'connect',serial:1,wins:0,losses:0,round:1,delay:null}
 s.link=new RoomLink(host,{
  error:reason=>{if(online===s)lostRoom(reason)},
  code:value=>{if(online===s)showCode(s,value)},
  open:()=>{
   if(online!==s)return
   s.link.timeout(12000,'The other player did not finish connecting.')
   s.link.send(['hello',duelProtocol,me,lowPing])
  },
  message:msg=>{if(online===s)roomMessage(s,msg)},
  status:retrying=>{if(online===s){s.retrying=retrying;networkLabel(s)}},
  latency:ms=>{if(online===s){s.delay=ms;networkLabel(s)}}
 })
 roomPanel('Online PvP','<div class="roomWaiting">'+(direct?'Preparing a private connection':host?'Creating room':'Finding room')+'</div>'+roomRow(act(direct?'netDirect':'netMain','Cancel')))
 try{
  if(direct)await s.link.direct(invitation)
  else await s.link.cloud(id)
 }catch(err){
  if(online===s)lostRoom(direct?'Could not prepare the connection. Check the invite and WebRTC permissions.':'Room service unavailable. Check your connection or try Direct invite.')
 }
}
function networkLabel(s){
 const fast=s.fast?.active&&!s.retrying,ms=fast?s.fast.rtt:s.delay
 const text=s.retrying?'Reconnecting…':ms===null?'Connected':ms+' ms'
 const route=fast||s.direct||!s.useServer?'Direct':'Relay'
 if($('latency'))$('latency').textContent=route+' · '+text
 const waiting=s.phase==='playing'&&s.game.stalled>.24
 const label=s.retrying?text:waiting?'Syncing…':s.phase==='ending'&&!s.confirmation&&ko<=0?'Checking result…':route+' · '+text
 if($('netStatus').textContent!==label)$('netStatus').textContent=label
}
function roomCard(person,mine,ready){
 const w=person.weapon,a=playerArt(w,person.fist)
 return '<section class="duelist '+(mine?'jadeSide':'redSide')+'">'+weaponIcon(w)+'<small>'+(mine?'You':'Opponent')+'</small><h3>'+person.name+'</h3><p>'+arms[w].name+'</p><span>'+a.style+'</span><strong>'+(ready?'Ready':'Waiting')+'</strong></section>'
}
function readyRoom(s){
 const result=s.phase==='result',complete=s.wins===2||s.losses===2
 const title=result?(complete?(s.wins===2?'Victory':'Defeat'):s.game.view.over==='draw'?'Double KO':s.game.view.over==='win'?'Round won':'Round lost'):'Duel lobby'
 const text=result?complete?'Rematch':s.game.view.over==='draw'?'Replay round':'Next round':'Ready up'
 const middle=result?s.wins+' – '+s.losses:'VS'
 roomPanel(title,'<div class="duelPair">'+roomCard(s.me,true,s.ready)+'<em>'+middle+'</em>'+roomCard(s.them,false,s.otherReady)+'</div>'+
  roomText(s.ready?'Waiting for '+s.them.name+'…':result&&complete?'Both players can choose a rematch.':'First to two rounds wins. No Jade or campaign progress is at stake.')+
  roomRow(act('netReady',s.ready?'Ready':text,true,!!s.ready),act('home','Leave room')),'Online PvP &nbsp; · &nbsp; <span id="latency">Connected</span>')
 networkLabel(s)
}
function roomAction(id){
 const s=online
 switch(id){
 case 'netMain':preferredGear=null;return chooseOnline()
 case 'netDirect':return chooseOnline(true)
 case 'netHost':return connectRoom(true,false)
 case 'netJoin':return connectRoom(false,false)
 case 'netOffer':return connectRoom(true,true)
 case 'netAnswer':return connectRoom(false,true)
 case 'netCopy':return copyInvite()
 case 'netAccept':{
  const reply=$('reply').value
  try{readInvite(reply,'answer')}catch(e){return roomProblem(e.message)}
  s.link.accept(reply).then(()=>{
   if(s===online&&s.phase==='connect')roomProblem('Connecting…')
  }).catch(()=>{if(s===online)roomProblem('Could not use that reply. Check the code and retry.')})
  return
 }
 case 'netReady':
  if(!s||!['lobby','result'].includes(s.phase)||s.ready)return
  s.ready=true;s.link.send(['ready',s.serial]);checkReady(s);return
 }
}
function roomMessage(s,msg){
 const [kind,id,a,b]=msg
 const mismatch=()=>lostRoom('The two games are out of sync. Open the same version and start a new room.')
 if(kind==='rtc'){
  if(s.fast)s.fast.signal(id,a,b).catch(()=>s.fast.close())
  return
 }
 if(kind==='leave')return lostRoom('Your opponent left the room.')
 if(kind==='hello'){
  if(s.phase!=='connect'||id!==duelProtocol||!validPlayer(a))return mismatch()
  clearTimeout(s.link.timer)
  s.them={name:a.name,weapon:a.weapon,fist:a.fist};s.phase='lobby'
  if(s.lowPing&&b===true){
   try{s.fast=new FastInputs(s)}catch{} // WebRTC can be disabled by browser policy.
  }
  readyRoom(s);return
 }
 if(id!==s.serial)return mismatch()
 switch(kind){
 case 'ready':
  if(!['lobby','result','ending'].includes(s.phase)||s.otherReady)return mismatch()
  s.otherReady=true
  if(s.phase!=='ending')checkReady(s)
  break
 case 'loaded':
  if(s.phase!=='loading')return mismatch()
  s.phase='playing';s.advancedAt=s.lastInput=performance.now()
  clearTimeout(s.deadline);networkLabel(s)
  break
 case 'pad':
  if(s.phase==='ending'||s.phase==='result')return
  if(s.phase!=='playing'||a!==s.relayTick||!Array.isArray(b)||!b.length||b.length>8||!b.every(validPad))return mismatch()
  s.relayTick+=b.length
  if(s.relayTick>s.game.tick+s.game.remote.length&&!s.game.receiveCopy(a,b))return mismatch()
  s.lastInput=performance.now()
  // A slow or backgrounded display must not hold the other player's input
  // stream hostage. Incoming controls can drive the same clock between draws.
  if(s.lastInput-s.advancedAt>45)advanceRoom(s.lastInput,true)
  break
 case 'done':
  if(!['playing','ending'].includes(s.phase)||s.confirmation||!Number.isInteger(a)||!['win','lose','draw'].includes(b))return mismatch()
  s.confirmation=[a,b]
  break
 default:mismatch()
 }
}
function checkReady(s){
 if(online!==s)return
 if(!s.ready||!s.otherReady)return readyRoom(s)
 if(s.wins===2||s.losses===2){s.wins=s.losses=0;s.round=1}
 else if(s.game&&s.game.view.over!=='draw')s.round++
 s.ready=s.otherReady=false;s.confirmation=null;s.relayTick=0;s.serial++;s.phase='loading'
 s.game=new OnlineRound(s.me,s.them,s.host,save.camera,combatEvent)
 contest=s
 startRound()
 if(online!==s)return
 $('netStatus').hidden=false;networkLabel(s)
 s.deadline=setTimeout(()=>{if(online===s)lostRoom('The other player could not load the arena.')},20000)
 s.link.send(['loaded',s.serial])
}
function advanceRoom(now,skipDraw=false,drawDt){
 const s=online
 if(s.phase==='loading')return
 const dt=Math.max(0,Math.min(8/tickRate,(now-s.advancedAt)/1000))
 s.advancedAt=now
 roomFrame(dt,skipDraw,drawDt)
}
function roomFrame(dt,skipDraw=false,drawDt=dt){
 const s=online,g=s.game
 if(s.phase==='playing'){
  if(performance.now()-s.lastInput>15000)return lostRoom('The other player stopped sending controls.')
  clock+=dt
  g.update(dt,()=>{
   const input=overlay?{}:controller()
   queue=null
   return input
  },(tick,batch)=>{
   s.fast?.pad(tick,batch)
   s.link.send(['pad',s.serial,tick,batch])
  })
  if(online!==s)return
  opening=Math.max(0,(introTicks-g.displayTick)/tickRate)
  if(opening>0&&opening<.57)$('intro').textContent='Fight'
  if(opening===0)$('intro').hidden=true
  if(g.sim.over){
   s.phase='ending';ko=1.36
   s.link.send(['done',s.serial,g.tick,g.sim.over])
   if(online!==s)return
  }
  networkLabel(s)
 }else if(s.phase==='ending'){
  g.finish(dt);ko-=dt
  if(ko<=0&&s.confirmation){
   const [tick,winner]=s.confirmation
   if(g.tick!==tick||g.sim.over!==winner)return lostRoom('The round could not be verified. Start a new room.')
   if(duel.over==='win')s.wins++
   if(duel.over==='lose')s.losses++
   s.phase='result';mode='result';readyRoom(s)
   return
  }
  networkLabel(s)
  if(ko< -12)return lostRoom('The other player did not confirm the result.')
 }
 call-=dt
 if(skipDraw)return
 hud()
 stage.draw(drawDt,opening>0?-opening:g.view.time+duel.p.down)
}
