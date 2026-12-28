const $=id=>document.getElementById(id)
const marks={
 duel:'M2 2l4 1 13 13-3 3L3 6z M14 20l6-6m-3 3 5 5 M2 22l7-7m-5-1 6 6m3-13 5-5 4-1-1 4-5 5',
 fight:'M2 2l4 1 12 12-3 3L3 6z M13 20l7-7 M17 17l5 5 M19 22l3-3 M14 7l4-4 4-1-1 4-4 4 M10 14l-5 5 M4 13l7 7 M2 22l5-5 M2 19l3 3',
 map:'M4 3h16v18H4z M4 7h16 M8 3v18 M12 11h5 M12 15h4',
 scroll:'M5 3h13a3 3 0 0 1 3 3v2h-4V6a3 3 0 0 1 2-2 M5 3a3 3 0 0 0-3 3v12 M17 7v12a2 2 0 0 1-2 2H5a3 3 0 0 1 0-6h9a3 3 0 0 0 0 6 M6 7h7 M6 11h5',
 armory:'M9 3H6L1 9l4 3 2-2-1 11h12l-1-11 2 2 4-3-5-6h-3l-3 4zM9 3l5 8 M15 3 9 13 M7 13h10 M7 16h10 M12 16l2 5',
 sound:'M3 9h4l6-5v16l-6-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
 silent:'M3 9h4l6-5v16l-6-5H3z M17 9l5 6 M22 9l-5 6',
 expand:'M9 4H4v5 M15 4h5v5 M20 15v5h-5 M4 15v5h5',
 shrink:'M4 9h5V4 M15 4v5h5 M20 15h-5v5 M4 15h5v5',
 x:'M5 5l14 14 M5 19 19 5', pause:'M9 5v14 M15 5v14',
 done:'M4 12l5 5L20 6',lock:'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3M12 14v3',
 sword:'M21 3l-1 5L9 19l-4-4L16 4z M4 13l7 7 M7 17l-5 5',
 guard:'M12 2q4 4 9 4-1 12-9 16Q4 18 3 6q5 0 9-4z M12 6v12',
 dash:'M3 8h6 M2 12h5 M4 16h4 M14 3l-4 10h5l-3 8 9-12h-6l3-6z',
 skill:'M12 2q0 6-5 9L6 8q-7 11 6 14Q25 19 17 7l-1 5z M12 14q-5 6 0 8 5-1 0-8z',
 jab:'M5 12V7a2 2 0 0 1 4 0V5a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v6l-4 7H8l-5-7q-1-4 2-3l5 3 3-1 M9 7v3 M13 5v5 M17 6v4'
}
const icon=k=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+marks[k]+'"/></svg>'
const brush='<svg class="brush" preserveAspectRatio="none" viewBox="0 0 420 80" aria-hidden="true"><use href="#brush" width="420" height="80"/></svg>'
const jade='<svg class="jade" viewBox="0 0 36 36" aria-hidden="true"><path fill="#1d735d" stroke="#bc8744" stroke-width="2" fill-rule="evenodd" d="M18 2a16 16 0 1 1 0 32 16 16 0 1 1 0-32m0 10-6 6 6 6 6-6z"/><path fill="none" stroke="#9ad1a5" stroke-width="2.3" d="M6 18A12 12 0 0 1 23 7M28 21a10 10 0 0 1-6 7"/><path stroke="#efc170" stroke-width="2" fill="none" d="m18 11 7 7-7 7-7-7z"/></svg>'
const money=(v=save.jade)=>'<span class="money">'+jade+v+' Jade</span>'
const act=(id,txt,primary=false,disabled=false)=>'<button class="'+(primary?'cta':'btn')+'" data-act="'+id+'" '+(disabled?'disabled':'')+'>'+(primary?brush:'')+txt+'</button>'
const round=(id,k,txt)=>'<button class="round" aria-label="'+txt+'" title="'+txt+'" data-act="'+id+'">'+icon(k)+'</button>'
const storage='wuxia.arena.v1'
let save=defaults(),persistent=true
try{
 save=restoreSave(JSON.parse(localStorage.getItem(storage)))
}catch{persistent=false}
function persist(){try{localStorage.setItem(storage,JSON.stringify(save))}catch{persistent=false;notify('Browser storage is unavailable. Progress lasts for this session.')}}
let mode='home',overlay='',stage,duel,opening=0,clock=0,ko=0,notice,call=0,choice=0,select=0,contest=null
const keys=new Set(),pad={x:0,z:0},touching=new Map()
let queue=null
function resetKeys(){keys.clear();queue=null;pad.x=pad.z=0;touching.clear();$('pad').firstElementChild.style.transform=''}
function notify(text){clearTimeout(notice);$('notify').textContent=text;$('notify').hidden=false;notice=setTimeout(()=>$('notify').hidden=true,2200)}
function tools(){
 $('tools').innerHTML=(mode==='fight'?round('pause','pause',online?'Match options (Esc)':'Pause (Esc)'):'')+round('mute',save.muted?'silent':'sound',save.muted?'Enable sound':'Mute sound')+round('full',document.fullscreenElement?'shrink':'expand','Fullscreen')
}
function home(){
 shutdownRoom()
 mode='home';duel=null;contest=null;closePanel();resetKeys();tools()
 $('world').hidden=$('hud').hidden=true;$('menu').hidden=$('painting').hidden=false
 const n=Math.min(save.cleared,9)
 $('progress').innerHTML=money()+'<span class="divider"></span>'+(save.cleared===10?'All chapters cleared':'Chapter '+num(n+1)+' &nbsp;·&nbsp; '+masters[n].place)
 $('choices').innerHTML=[['start','fight','Campaign'],['survival','guard','Survival'],['netMain','duel','Online PvP'],['chapters','map','Chapters'],['armory','armory','Armory'],['help','scroll','How to Play']].map(([id,k,label],i)=>'<button class="menuBtn '+(!i?'primary':'')+'" data-act="'+id+'">'+(!i?brush:'')+icon(k)+'<span>'+label+'</span></button>').join('')
}
function panel(name,title,html,compact=false,cash=false){
 overlay=name;listenLevel();resetKeys();$('overlay').hidden=false
 $('overlay').innerHTML='<section class="paper '+(compact?'compact':'')+'" role="dialog" aria-modal="true" aria-label="'+title+'">'+(compact?'':'<header class="bookhead"><h2>'+title+'</h2>'+(cash?money():'')+round('close','x','Close')+'</header>')+html+'</section>'
 if(!compact)$('overlay').querySelector('.round').focus({preventScroll:true})
}
function closePanel(){
 $('overlay').hidden=true;$('overlay').innerHTML='';overlay='';listenLevel();resetKeys()
 if(mode==='home')$('menu').inert=false
}
function chapters(){
 panel('chapters','Chapters','<div class="grid">'+masters.map((s,i)=>{
  const locked=i>save.cleared
  return '<button class="entry '+(i===save.cleared?'sel':'')+'" data-act="level'+i+'" '+(locked?'disabled':'')+'><span class="serial">'+num(i+1)+'</span><span><strong>'+s.place+'</strong><span class="sub">'+s.name+' · '+s.style+'</span></span><span class="end">'+(i<save.cleared?icon('done'):locked?icon('lock'):'<span class="tag">Fight</span>')+'</span>'+(i===9?'<span class="tag boss">Boss</span>':'')+'</button>'
 }).join('')+'</div><p class="tip">Win two rounds to clear each chapter. First wins earn 40–85 Jade. Replays earn 10.</p>')
}
const glyphs=[
 'M5 17 18 3l3-1-1 4L7 19m-4-6 8 8M7 17l-5 5',
 'm3 20 16-17 2 2-16 17zM6 17l2 2M16 6l2 2',
 marks.jab,
 'M4 3l3 1 11 12-2 2L4 7zM14 20l6-6m-3 3 5 5M14 7l3-3 4-1-1 4-4 4M9 15l-3 3m-3-4 6 6m-3-3-4 5',
 'M3 21 20 4l-2-2L1 19zM13 8 9 4l-2 2 4 4m1 11 9-9m-5 5-3-3',
 'M3 18 9 8l8-6-6 8-3 9m0 1 6-10 6-5-5 8-2 7m0 1 5-7 4-3-3 9M2 18l16 4',
 'm3 20 13-14 2 2L5 22zM7 3q6 4 9-1l6 6q-5 3-1 9l-6-1-1-5-5-2z',
 'M2 22 15 9l-1-3 8-4-4 8-3-1M12 8l4 4m-4-1-5-1m5 2-3 4',
 'M2 22l5-6m-2-3 6 6M7 15Q16 10 20 2q3 8-11 15z',
 'M2 22 14 9m-4 1 5 5M13 8q4-1 8-6 2 9-5 10zM9 12l-6 1m7 0-4 4'
]
const weaponIcon=id=>'<svg class="weaponIcon icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+glyphs[id]+'"/></svg>'
function armory(){
 const w=arms[select],s=playerArt(select,choice),owned=save.weapons.includes(select)
 const active=id=>save.weapon===id&&(id!==2||save.fist===choice)
 const focus=document.activeElement?.dataset.act
 const repeat=overlay==='armory',y=repeat?$('overlay').querySelector('.paper').scrollTop:0
 const list=[0,2,1,3,4,5,6,7,8,9].map(i=>{
  const item=arms[i]
  const price=save.weapon===i?icon('done')+' Equipped':save.weapons.includes(i)?'Owned':jade+item.cost
  return '<button class="entry '+(i===select?'sel':'')+'" data-act="pick'+i+'" aria-pressed="'+(i===select)+'">'+weaponIcon(i)+'<span><strong>'+item.name+'</strong><span class="cost">'+price+'</span></span></button>'
 }).join('')
 const style=select===2?'<div class="fistSwitch" aria-label="Fist style">'+fistArts.map((name,id)=>'<button data-act="fist'+id+'" aria-pressed="'+(choice===id)+'">'+name+'</button>').join('')+'</div>':'<div class="school">'+s.style+'</div>'
 const moves=[['J × 3',s.light.map(m=>moveName(m,w)).join(' → ')],['K',s.heavy.map(m=>moveName(m,w)).join(' / ')],['L',s.skill]].map(([key,title])=>'<div class="tech"><kbd>'+key+'</kbd><span>'+title+'</span></div>').join('')
 const button=active(select)?'Equipped':owned?'Equip':save.jade<w.cost?'Need '+(w.cost-save.jade)+' Jade':'Unlock · '+w.cost+' Jade'
 const detail='<section class="loadout"><h3>'+w.name+'</h3>'+style+'<div class="techs">'+moves+'</div><p class="desc">'+s.description+'</p><p class="balance">All styles share the same damage.</p>'+act('equip',button,true,active(select)||!owned&&save.jade<w.cost)+'</section>'
 panel('armory','Armory','<div class="workbench"><div class="rack">'+list+'</div>'+detail+'</div>',false,true)
 const paper=$('overlay').querySelector('.paper')
 if(repeat){paper.style.animation='none';paper.scrollTop=y}
 if(focus&&/^pick\d|^fist\d/.test(focus))paper.querySelector('[data-act="'+focus+'"]')?.focus({preventScroll:true})
}
function survivalIntro(){
 panel('survival','Survival','<div class="sectiontag">One life &nbsp; · &nbsp; Ten masters</div><h2>Survival</h2><p>Fight one round per master. Win to restore your health and face the next challenger. Lose or leave and your next run starts at the first master.</p><div class="record">Personal best &nbsp; '+save.best+' / 10</div><p>Your equipment and Jade carry over. Campaign progress stays separate.</p><div class="row">'+act('run','Start run',true)+act('close','Back')+'</div>',true)
}
function help(){
 panel('help','How to Play','<div class="rules">'+[['Move','W A S D'],['Light combo','J J J'],['Heavy attack','K'],['Qi art','L'],['Guard / Parry','Space'],['Dodge','Shift'],['Camera','C'],['Pause','Esc'],['Mute sound','M']].map(([label,key])=>'<div class="krow">'+label+'<span>'+key.split(' ').map(k=>'<kbd>'+k+'</kbd>').join(' ')+'</span></div>').join('')+'</div><div class="advice"><p><b>Campaign.</b> Win two rounds against each master to progress. Health and Qi reset each round. Only match victories pay Jade.</p><p><b>Survival.</b> Defeat all ten masters in single rounds. Losing or leaving ends the run.</p><p><b>Online PvP.</b> Both players open this game. Share a room code or exchange a direct invite and reply, then both press Ready up. First to two wins. Online play continues while options are open.</p><p><b>Footwork.</b> W advances, S retreats and A/D circle. Dodge with a direction or dodge alone to retreat. Steady holds the shot until a fighter reaches the edge. Press C or pause for Shoulder view.</p><p><b>Defense.</b> Hold Guard to absorb hits. Tap before impact to parry. At 26% health each master starts a finisher. Dodge away and counter when the last strike ends.</p><p><b>Armory.</b> Gear changes your technique and reach. Equal attacks deal equal damage. Choose Fists for Wing Chun or Drunken Fist. Repeat K to alternate heavy moves. L spends 100 Qi.</p><p><b>Touch.</b> Drag the left stick and tap the combat buttons. Landscape is recommended.</p></div><div class="row" style="justify-content:center;margin-top:16px">'+act('close','Got it',true)+'</div>')
}
function panelHeading(){
 if(online)return 'Online PvP · Round '+online.round
 return contest.survival?'Survival · '+num(duel.level+1)+' / 10':'Chapter '+num(duel.level+1)+' · Round '+contest.round
}
function score(){
 return '<div class="score"><span>You</span><strong>'+contest.wins+' &ndash; '+contest.losses+'</strong><span>'+duel.e.school.name+'</span></div>'
}
function cameraName(){return save.camera==='steady'?'Steady':'Shoulder'}
function switchCamera(){
 save.camera=save.camera==='steady'?'shoulder':'steady'
 duel.camera=save.camera;persist()
 stage.resetView();stage.draw(0,opening>0?-opening:duel.time+duel.p.down)
 if(overlay==='pause')$('overlay').querySelector('[data-act="camera"]').textContent='Camera · '+cameraName()
 else notify(cameraName()+' camera')
}
function volumeControl(key,title){
 return '<label class="volume">'+title+' <input id="'+key+'" type="range" min="0" max="100" value="'+Math.round(save[key]*100)+'"></label>'
}
function pause(){
 if(mode!=='fight'||duel.over||overlay)return
 const run=contest.survival
 if(online){
  panel('pause','Match options','<div class="sectiontag">'+panelHeading()+'</div><h2>Match options</h2><p>The duel is still live.</p>'+volumeControl('volume','Effects volume')+volumeControl('music','Music volume')+'<div class="row">'+act('close','Return to duel',true)+act('camera','Camera · '+cameraName())+act('home','Leave duel')+'</div>',true)
 }else panel('pause','Paused','<div class="sectiontag">'+panelHeading()+'</div><h2>Paused</h2><p>'+masters[duel.level].place+'</p>'+(run?'<p>Leaving ends this run.</p>':score())+volumeControl('volume','Effects volume')+volumeControl('music','Music volume')+'<div class="row">'+act('close','Resume',true)+act('camera','Camera · '+cameraName())+(run?'':act('retry','Restart match'))+act('help','How to Play')+act('home',run?'End run':'Main menu')+'</div>',true)
 for(const id of ['volume','music']){
  $(id).oninput=e=>{save[id]=Number(e.target.value)/100;listenLevel()}
  $(id).onchange=()=>{if(id==='volume')fx('equip');persist()}
 }
}
function finish(){
 if(!duel?.over||!contest.last)return
 const {complete,won,cleared,jade,final}=contest.last,run=contest.survival,l=duel.level
 mode='result'
 let title,copy,primary
 if(!complete){
  title=won?'Round won':'Round lost'
  copy=contest.round===2?'One round each. The next round decides the match.':'First to two rounds wins the match.'
  primary=act('next',contest.round===2?'Final round':'Next round',true)
 }else if(run){
  title=final?'Survivor':won?'Victory':'Run ended'
  copy=final?'All ten masters defeated in a single run.':won?'Up next · '+masters[l+1].name+' · Full health restored.':'Your next run begins at Pine Gate.'
  primary=act(won&&!final?'next':'run',won&&!final?'Next master':'New run',true)
 }else{
  title=cleared?final?'Grandmaster':'Victory':'Defeat'
  copy=cleared?(final?'You defeated Yan Luo and claimed the summit.':masters[l].name+' defeated. '+masters[l+1].place+' is open.'):'Watch the wind-up and dodge the finisher. Strike during recovery.'
  primary=act(cleared?final?'chapters':'next':'retry',cleared?final?'Replay chapters':'Next chapter':'Retry match',true)
 }
 const result=run?'<div class="record">'+contest.streak+' / 10 defeated &nbsp; · &nbsp; Best '+save.best+'</div>':score()
 const footer=complete?act('armory','Armory')+act('home',run&&cleared&&!final?'End run':'Main menu'):act('home','Leave match')
 panel('result',title,'<div class="sectiontag">'+panelHeading()+'</div><h2>'+title+'</h2>'+result+'<p>'+copy+'</p>'+(jade?money('+'+jade):'')+'<div class="row">'+primary+footer+'</div>',true)
}
function back(){
 const from=overlay
 if(from==='room'){if(!online?.link.live)home();return}
 if(from==='result'){
  if(!contest.last.complete||contest.survival&&contest.last.cleared&&!contest.last.final)return
  home();return
 }
 closePanel()
 if(mode==='fight'&&from==='help')pause()
 if(mode==='result')finish()
}
function combatEvent(type,f,a){
 fx(type,f,a)
 if(type==='ko'&&!online){
  ko=1.32
  const result=contest.conclude(duel.over,save)
  if(result.cleared)persist()
 }
 stage.effect(type,f,a)
 let label=type==='parry'?'Parry':type==='broken'?'Guard broken':type==='rage'?'Phase II · Dragon’s wrath':type==='cue'?a.label:type==='ko'?'':null
 if(label!==null){$('callout').textContent=label;call=type==='rage'?1.6:.85}
}
function bars(f){
 return '<div class="barhead"><strong>'+(f.foe?online.them.name:f.cpu?f.school.name:'You')+'</strong><span class="meta">'+f.school.style+' · '+f.weapon.name+'</span></div><div class="health"><i class="delay"></i><i></i></div><div class="guard"><i></i></div><div class="below">'+(f.cpu||f.foe?'<span class="life"></span>':'<div class="qi"><i></i></div><span class="charge"></span>')+'</div>'
}
function hud(){
 for(const [id,f] of [['hero',duel.p],['rival',duel.e]]){
  const node=$(id)
  node.querySelectorAll('.health i').forEach(i=>i.style.transform='scaleX('+f.hp/f.max+')')
  node.querySelector('.guard i').style.transform='scaleX('+f.guard/100+')'
  if(f.cpu||f.foe)node.querySelector('.life').textContent=(f.foe?'Qi '+Math.floor(f.qi)+'%  ·  ':f.rage?'Phase II   ·   ':'')+Math.ceil(f.hp)+' / '+f.max
  else{
   node.querySelector('.qi i').style.transform='scaleX('+f.qi/100+')'
   const label=node.querySelector('.charge')
   label.textContent=f.qi>=100?f.school.skill+' ready':'Qi '+Math.floor(f.qi)+'%'
   label.classList.toggle('charged',f.qi>=100)
   $('touchSkill').classList.toggle('ready',f.qi>=100)
   $('combo').textContent=f.combo>1?f.combo+' hits':''
  }
 }
 const fin=duel.e.action?.fin&&duel.e.action.landed<duel.e.action.hits&&!duel.over
 $('callout').classList.toggle('fatal',!!fin)
 if(fin){
  const a=duel.e.action
  $('callout').textContent='Finisher  ·  '+a.label
  $('callout').style.setProperty('--tell',unit(a.t/a.wind)*100+'%')
 }else if(duel.e.action?.fin&&!duel.over)$('callout').textContent='Counter now'
 else if(call<=0)$('callout').textContent=''
}
function begin(l,survival=false){
 if(!masters[l]||!survival&&l>save.cleared)return
 contest=new Contest(survival,l)
 startRound()
}
function startRound(){
 const l=online?0:contest.level
 closePanel()
 try{
  stage??=new Stage($('canvas'))
  duel=online?online.game.view:new Duel(l,save,combatEvent);stage.load(duel)
 }catch(e){console.error(e);home();notify('Unable to draw the arena. Try a recent desktop browser.');return}
 mode='fight';listenLevel();opening=online?introTicks/tickRate:1.58;ko=0;call=0;clock=0
 $('menu').hidden=$('painting').hidden=true;$('world').hidden=$('hud').hidden=false
 $('hero').innerHTML=bars(duel.p);$('rival').innerHTML=bars(duel.e)
 $('level').innerHTML=contest.survival?'<small>RUN</small>'+num(l+1):'<small>RD '+contest.round+'</small><b>'+contest.wins+'–'+contest.losses+'</b>'
 $('intro').hidden=false;$('intro').innerHTML='<span>'+panelHeading()+' · '+(l===9?'Final boss':masters[l].style)+'</span>'+(contest.round===3?'Final round':masters[l].place)
 if(online)$('intro').innerHTML='<span>'+panelHeading()+'</span>'+online.me.name+' vs '+online.them.name
 $('keyguide').innerHTML=[['WASD','Move'],['J','Combo'],['K','Heavy'],['Space','Guard'],['Shift','Dodge'],['L','Qi'],['C','View']].map(([k,v])=>'<span><kbd>'+k+'</kbd>'+v+'</span>').join('')
 hud();tools();fx('start')
}
async function action(id){
 unlock()
 fx('ui')
 if(id==='mute'){save.muted=!save.muted;unlock();listenLevel();if(!save.muted)fx('equip');persist();tools();return}
 if(id==='full'){
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('Fullscreen is unavailable in this browser.')}return
 }
 if(id.startsWith('net'))return roomAction(id)
 if(id==='start')begin(Math.min(save.cleared,9))
 if(id==='survival')survivalIntro()
 if(id==='run')begin(0,true)
 if(id==='camera'&&mode==='fight')switchCamera()
 if(id==='next'&&overlay==='result'&&contest.advance())startRound()
 if(id==='retry'&&contest&&!contest.survival)begin(duel.level)
 if(id==='pause')pause()
 if(id==='close')back()
 if(id==='home')home()
 if(id==='help')help()
 if(id==='chapters')chapters()
 if(id.startsWith('level'))begin(Number(id.slice(5)))
 if(id==='armory'){select=save.weapon;choice=save.fist;armory()}
 if(id.startsWith('pick')){select=Number(id.slice(4));armory()}
 if(id==='fist0'||id==='fist1'){choice=Number(id.slice(-1));armory()}
 if(id==='equip'&&equip(save,select,choice)){
  persist();fx('equip')
  if(mode==='home')$('progress').firstElementChild.outerHTML=money()
  armory()
 }
 if(overlay)$('menu').inert=true
}
document.addEventListener('pointerdown',unlock,{once:true})
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]')
 if(b)action(b.dataset.act)
 else if(e.target===$('overlay')&&overlay!=='result')back()
})
document.addEventListener('fullscreenchange',tools)
const moves={KeyJ:'jab',KeyK:'cut',KeyL:'skill',ShiftLeft:'dash',ShiftRight:'dash'}
function command(button){
 if(mode!=='fight'||overlay||duel.over)return
 if(button==='skill'&&duel.p.qi<100){$('callout').textContent='Charge Qi to 100%';call=.68;return}
 queue={button,until:clock+.23}
}
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return
 const k=e.code
 if(k==='Escape'&&!e.repeat){if(overlay)back();else pause();return}
 if(e.target.matches?.('input:not([type=range]),textarea,select')&&k!=='Tab')return
 if(k==='KeyC'&&!e.repeat&&mode==='fight'&&!overlay&&!duel.over){switchCamera();return}
 if(k==='KeyM'&&!e.repeat){action('mute');return}
 if(overlay){
  if(k==='Tab'){
   const list=Array.from($('overlay').querySelectorAll('button:enabled,input:enabled,textarea:enabled,select:enabled'))
   const idx=list.indexOf(document.activeElement)
   e.preventDefault();list[(idx+(e.shiftKey?-1:1)+list.length)%list.length]?.focus()
  }
  return
 }
 if(mode!=='fight')return
 if(['Space','ArrowUp','ArrowLeft','ArrowRight','ArrowDown',...Object.keys(moves)].includes(k))e.preventDefault()
 if(e.repeat)return
 keys.add(k);if(moves[k])command(moves[k])
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>{resetKeys();if(!online)pause()})
window.addEventListener('pagehide',()=>{if(online)home()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){resetKeys();if(!online)pause()}listenLevel()})
window.addEventListener('resize',()=>{
 stage?.resize();fitPetals()
 if(stage&&duel&&overlay)stage.draw(0,opening>0?-opening:duel.time+duel.p.down)
})
$('attacks').innerHTML=[['dash','dash','Dodge'],['skill','skill','Qi'],['guard','guard','Guard'],['jab','jab','Strike'],['cut','sword','Heavy']].map(([id,k,txt])=>'<button '+(id==='skill'?'id="touchSkill"':'')+' data-move="'+id+'">'+icon(k)+txt+'</button>').join('')
$('touch').onpointerdown=e=>{
 const btn=e.target.closest('[data-move]')
 if(!btn&&!e.target.closest('#pad'))return
 e.preventDefault();unlock();const id=btn?btn.dataset.move:'move'
 touching.set(e.pointerId,id);e.target.setPointerCapture(e.pointerId)
 if(id==='move')drag(e);else if(id==='guard')keys.add('Space');else command(id)
}
function drag(e){
 if(touching.get(e.pointerId)!=='move')return
 const r=$('pad').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2
 const mag=Math.max(.32*r.width,hypot(x,z))
 pad.x=x/mag;pad.z=z/mag
 $('pad').firstElementChild.style.transform='translate('+pad.x*77+'%,'+pad.z*77+'%)'
}
$('touch').onpointermove=drag
$('touch').onpointercancel=$('touch').onpointerup=e=>{
 const id=touching.get(e.pointerId)
 if(id==='guard')keys.delete('Space')
 if(id==='move'){pad.x=pad.z=0;$('pad').firstElementChild.style.transform=''}
 touching.delete(e.pointerId)
}
function controller(){
 const down=(a,b)=>Number(keys.has(a)||keys.has(b))
 let x=pad.x+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),z=pad.z+down('KeyS','ArrowDown')-down('KeyW','ArrowUp')
 if(hypot(x,z)<.12)x=z=0
 if(queue&&queue.until<clock)queue=null
 return {x,z,button:queue?.button,guard:keys.has('Space')}
}
function input(){
 const {x,z,button,guard}=controller()
 const heading=atan2(duel.p.z-duel.e.z,duel.e.x-duel.p.x)-PI/2
 const c=cos(heading),s=sin(heading)
 return {x:x*c+z*s,z:-x*s+z*c,button,guard}
}
const pet=$('petals'),ctx=pet.getContext('2d')
function fitPetals(){pet.width=innerWidth;pet.height=innerHeight}
fitPetals()
const petals=Array.from({length:48},()=>({x:Math.random(),y:Math.random(),r:Math.random()*TAU,v:.014+Math.random()*.035,k:1.4+Math.random()*4.5}))
function dust(t,dt){
 ctx.clearRect(0,0,pet.width,pet.height)
 if(document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 for(const p of petals){
  p.y=(p.y+dt*p.v)%1;p.x=(1+p.x-dt*p.v*(.69+sin(t*.64+p.r)*.5))%1
  const x=p.x*pet.width,y=p.y*pet.height
  if(mode==='home'&&x<pet.width*.48&&y<pet.height*.88&&y>pet.height*.12)continue
  ctx.save();ctx.translate(x+sin(p.r+t*.81)*32,y+sin(t+p.r)*14)
  ctx.rotate(p.r+t*.85);ctx.scale(p.k,p.k*(.21+Math.abs(sin(p.r+1.33*t))*.8))
  ctx.fillStyle=mode==='home'?'#ad2516a0':duel?.level===9?'#ff8b3ede':p.k<3?'#fef0e4c4':p.r<3?'#e4647eb0':'#ffa1b6d1'
  ctx.beginPath();ctx.moveTo(-1.42,0);ctx.quadraticCurveTo(0,-1.25,1.61,-.29);ctx.quadraticCurveTo(.5,1.15,-1.42,0);ctx.fill();ctx.restore()
 }
}
let prev=performance.now()
function frame(now){
 requestAnimationFrame(frame)
 const dt=clamp((now-prev)/1000,0,.073);prev=now
 if(online&&mode==='fight'){
  if(!overlay)dust(now/1000,dt)
  advanceRoom(performance.now(),false,dt)
 }else if(!overlay){
  dust(now/1000,dt)
  if(mode==='fight'){
   if(opening>0){
    opening-=dt
    if(opening<.61)$('intro').textContent='Fight'
    if(opening<=0)$('intro').hidden=true
   }else{
    let left=dt
    while(left>0){
     let step=Math.min(left,1/100);left-=step;clock+=step
     if(duel.step(step,input()))queue=null
    }
    call-=dt;hud()
    if(ko>0){ko-=dt;if(ko<=0)finish()}
   }
   stage.draw(dt,opening>0?-opening:duel.time+duel.p.down)
  }
 }
}
home();requestAnimationFrame(frame)
