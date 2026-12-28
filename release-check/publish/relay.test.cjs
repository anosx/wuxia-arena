// Exercise the built game and the actual WebSocket endpoint. No WebRTC, CDN or ISP required.
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { once } = require('node:events')
const { setTimeout: sleep } = require('node:timers/promises')
const { WebSocket } = require('ws')
const project = process.argv[2] ? require('node:path').resolve(process.argv[2]) : __dirname
const server = require(project + '/api/duel')
// Start another warm instance with an independent in-memory room list.
delete require.cache[require.resolve('./relay.cjs')]
const alternate = require('./relay.cjs')
const script = readFileSync(project + '/dist/index.html', 'utf8').split('<script>')[1].split('</script>')[0]
const game = script.slice(0, script.indexOf('const $=id'))
const clients = new Set()
let address, origin, otherAddress, current, firstJoinMiss = true

async function until(check, label, timeout = 6000) {
  const end = Date.now() + timeout
  while (!check()) {
    assert(Date.now() < end, 'Timed out waiting for ' + label)
    await sleep(10)
  }
}

// A data-only signalling fixture. Actual packets still cross the real relay.
class Negotiation {
  iceGatheringState='complete'
  createDataChannel(){return {readyState:'connecting', close(){}}}
  createOffer(){return {type:'offer'}}
  createAnswer(){return {type:'answer'}}
  setLocalDescription({type}){
    this.localDescription={type,sdp:'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\na=fingerprint:test\r\na=candidate:'+type+'x'.repeat(1200)}
  }
  setRemoteDescription(desc){this.remote=desc}
  close(){}
}
function fighter(ip, name, rtc) {
  class Socket extends WebSocket {
    constructor(url) {
      assert.equal(url, 'wss://wuxia-arena.vercel.app/api/duel')
      const miss = firstJoinMiss && name === 'Lotus'
      if (miss) firstJoinMiss = false
      const dest = miss ? otherAddress : current
      super('ws://' + dest + '/api/duel', { origin: 'http://' + dest, localAddress: ip })
      clients.add(this)
      this.on('close', () => clients.delete(this))
      this.on('error', () => {})
    }
  }
  // Leave the actual lobby protocol, round simulation, and network timeouts intact.
  const make = new Function('location', 'WebSocket', 'window', 'name', 'RTCPeerConnection', game + ';' + String.raw`
    let clock=0, queue=null, opening=0, ko=0, mode='', overlay='', call=0, contest, duel
    const save={camera:'steady'}, combatEvent=()=>{}, hud=()=>{}, stage={draw(){}}
    const fields={}, $=key=>fields[key]??={}
    const controller=()=>online.host?{z:-1,button:'jab'}:{}
    const startRound=()=>{duel=online.game.view}
    const home=()=>{}, act=()=>'', weaponIcon=()=>''
    let error
    roomPanel=(title,body)=>{if(title==='Duel ended')error=body}
    preferredGear=2; alias=name
    $('fastPlay').checked=!!RTCPeerConnection
    return {
      get state(){return online},get error(){return error},
      get code(){return $('outCode').textContent},
      start(code){$('joinCode').value=code;return connectRoom(!code,false)},
      ready(){roomAction('netReady')},step(){online.advancedAt=performance.now();roomFrame(4/60)},leave(){shutdownRoom()}
    }
  `)
  return make(new URL('https://wuxia-arena.vercel.app'), Socket, {WebSocket: Socket,RTCPeerConnection:rtc}, name, rtc)
}

async function rejected(payload, expected) {
  const socket = new WebSocket('ws://' + address + '/api/duel', { origin })
  await once(socket, 'open')
  socket.send(payload)
  const [code] = await once(socket, 'close')
  assert.equal(code, expected)
}

async function run() {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  address = '127.0.0.1:' + server.address().port
  current = address
  alternate.listen(0, '127.0.0.1')
  await once(alternate, 'listening')
  otherAddress = '127.0.0.1:' + alternate.address().port
  origin = 'http://' + address
  const health = await fetch(origin + '/api/duel')
  assert.equal((await health.json()).status, 'ok')
  const foreign = new WebSocket('ws://' + address + '/api/duel', { origin: 'https://other.invalid' })
  const [err] = await once(foreign, 'error')
  assert.match(err.message, /40[13]/)
  await rejected('bad json', 4000)
  await rejected('["host","00000000",0]', 4000)
  await rejected('["join","ABCD2222",0]', 4004)
  await rejected(Buffer.from('binary'), 4000)
  await rejected('x'.repeat(1025), 1009)

  const a = fighter('127.0.0.1','Crane'), b = fighter('127.0.0.2','Lotus')
  await a.start()
  await until(() => a.code, 'room code')
  const code = a.code.replace('-', '')
  await rejected(JSON.stringify(['host', code, 0]), 4001)
  await b.start(a.code.toLowerCase())
  const both = phase => [a,b].every(p => p.state?.phase === phase)
  await until(() => both('lobby'), 'lobby')
  assert.equal(a.state.them.name, 'Lotus')
  assert.equal(b.state.them.name, 'Crane')
  await rejected(JSON.stringify(['join', code, 0]), 4002)
  assert.equal(a.state.link.channel.ws._socket.localAddress, '127.0.0.1')
  assert.equal(b.state.link.channel.ws._socket.localAddress, '127.0.0.2')
  for (let round = 1; round <= 2; round++) {
    a.ready(); b.ready()
    await until(() => both('playing'), 'round ' + round)
    let dropped = false, skipped = 0
    for (let n=0; n<1800 && !both('result'); n++) {
      assert.ok(a.state && b.state, a.error || b.error)
      if (!dropped && a.state.game.tick >= 145) {
        dropped = true
        // Cut a live channel and queue input before either close event is handled.
        const link = round === 1 ? b.state.link.channel : a.state.link.channel
        const before = link.ws
        current = current === address ? otherAddress : address
        if (round === 1) before.terminate()
        else link.recover()
        a.step();b.step()
        await until(() => link.ws !== before && link.connected && a.state?.link.channel.connected, 'resume')
        assert.equal(link.ws._socket.remotePort, +current.split(':')[1])
        assert.equal(a.state.serial, b.state.serial)
        assert.equal(a.state.game.tick >= 145, true)
      }
      for(const p of [a,b]) {
        if(p.state.phase === 'result')continue
        if(p===b && round===2 && p.state.phase==='playing' && p.state.game.tick>245 && skipped<16){
          if(!skipped)p.before=p.state.game.tick
          skipped++
          continue
        }
        if(p===b && skipped===16){
          assert(p.state.game.tick>p.before,'network clock stopped without rendering')
          skipped++
        }
        p.step()
      }
      await sleep(10)
    }
    assert(dropped)
    if(round===2)assert.equal(skipped,17)
    assert(both('result'), a.error || b.error || 'no round result')
    assert.equal(a.state.game.tick, b.state.game.tick)
    assert.equal(a.state.wins, round)
    assert.equal(b.state.losses, round)
    assert.equal(a.state.game.view.p.hp, b.state.game.view.e.hp)
  }
  a.leave()
  await until(() => b.error, 'leave')
  assert.match(b.error, /left the room/)
  await until(() => !clients.size, 'socket cleanup')
  const c = fighter('127.0.0.1','Crane')
  await c.start()
  await until(() => c.code, 'new room')
  c.leave()
  await until(() => !clients.size, 'cancel')
  await rejected(JSON.stringify(['join', c.code.replace('-', ''), 0]), 4004)
  const d=fighter('127.0.0.1','Dawn',Negotiation), e=fighter('127.0.0.2','Ember',Negotiation)
  await d.start()
  await until(()=>d.code,'opt-in room')
  await e.start(d.code)
  await until(()=>d.state?.fast?.pc.remote && e.state?.fast?.pc.remote,'signalling through relay')
  assert.equal(d.state.fast.pc.remote.type,'answer')
  assert.equal(e.state.fast.pc.remote.type,'offer')
  assert.equal(d.state.fast.pc.remote.sdp,e.state.fast.pc.localDescription.sdp)
  d.state.fast.dc.onerror()
  e.state.fast.dc.onerror()
  d.ready();e.ready()
  await until(()=>d.state?.phase==='playing' && e.state?.phase==='playing','relay fallback')
  d.step();e.step()
  await until(()=>d.state.relayTick && e.state.relayTick,'input on relay after direct failure')
  d.leave()
  await until(()=>!clients.size,'fallback cleanup')
  console.log('Passed signalling fixture, direct failure fallback, and skipped render checks.')
  console.log('Passed relay health, origin, payload, room limits, two IPs without WebRTC, 2-0 match, retry on instance miss, guest drop, recovery on fresh instances, leave and cancel.')
}

run().catch(e => { console.error(e); process.exitCode = 1 }).finally(() => {
  for (const socket of clients) socket.terminate()
  server.close()
  alternate.close()
  if(process.exitCode)process.exit(process.exitCode)
})
