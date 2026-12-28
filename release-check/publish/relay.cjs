// One HTTP server per warm function. No address exchange or WebRTC is needed.
const http = require('node:http')
const { randomBytes } = require('node:crypto')
const { WebSocketServer, WebSocket } = require('ws')
const rooms = new Map()
const kinds = new Set(['hello', 'ready', 'loaded', 'pad', 'done', 'leave', 'ping', 'pong', 'rtc'])
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify({ service: 'wuxia-duel', version: 1, status: 'ok' }))
})

const sockets = new WebSocketServer({
  server, maxPayload: 1024, perMessageDeflate: false,
  verifyClient({ origin, req }) {
    try {
      const url = new URL(origin)
      const hosts = [req.headers.host, process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
      return hosts.includes(url.host) && ['http:', 'https:'].includes(url.protocol)
    } catch { return false }
  }
})

function pair(ws, hello) {
  const [role, key, received] = hello
  // A resume key is shared privately with the original pair, never in a URL.
  const resume = typeof key === 'string' && /^[a-f0-9]{48}$/.test(key)
  if (hello.length !== 3 || !['host', 'join'].includes(role) ||
      typeof key !== 'string' || (!resume && !/^[A-HJ-NP-Z2-9]{8}$/.test(key)) ||
      !Number.isSafeInteger(received) || received < 0 || (!resume && received !== 0))
    return ws.close(4000, 'Bad handshake')

  const room = rooms.get(key)
  if (role === 'host') {
    if (room) return ws.close(4001, 'In use')
    if (rooms.size >= 256) return ws.close(4003, 'Busy')
    ws.room = { key, host: ws, received }
    rooms.set(key, ws.room)
    ws.deadline = Date.now() + (resume ? 10000 : 240000)
    ws.send('waiting')
    return
  }

  if (!room || room.host.readyState !== WebSocket.OPEN) return ws.close(4004, 'Not found')
  if (room.guest) return ws.close(4002, 'Full')
  const host = room.host
  room.guest = ws
  ws.room = room
  // Rotate together ahead of the function timeout, even if the host waited.
  host.deadline = ws.deadline = host.started + 265000
  const token = resume ? key : randomBytes(24).toString('hex')
  host.send(JSON.stringify(['paired', token, received]))
  ws.send(JSON.stringify(['paired', token, room.received]))
}

sockets.on('connection', ws => {
  ws.started = Date.now()
  ws.deadline = ws.started + 10000
  let budget = 180, last = ws.started, alive = true
  // Terminate half-open sockets promptly so the other player can resume.
  const heartbeat = setInterval(() => {
    if (!alive || ws.readyState !== WebSocket.OPEN) return ws.terminate()
    if (Date.now() >= ws.deadline) return ws.close(ws.room?.guest ? 4010 : 4008)
    alive = false
    ws.ping()
  }, 4000)
  ws.on('pong', () => { alive = true })
  ws.on('error', () => ws.terminate())
  ws.on('message', (raw, binary) => {
    if (ws.readyState !== WebSocket.OPEN) return
    const now = Date.now()
    budget = Math.min(180, budget + (now - last) * 0.12) - 1
    last = now
    if (budget < 0 || binary) return ws.close(4000, 'Invalid traffic')
    const text = raw.toString()
    let message
    try { message = JSON.parse(text) } catch {}
    if (!Array.isArray(message)) return ws.close(4000, 'Invalid data')
    if (!ws.room) return pair(ws, message)
    const other = ws === ws.room.host ? ws.room.guest : ws.room.host
    if (!other || !kinds.has(message[0]) || text.length > 768)
      return ws.close(4000, 'Invalid frame')
    if (other.readyState !== WebSocket.OPEN || other.bufferedAmount > 131072)
      return ws.close(4010, 'Retry')
    other.send(text)
    if (message[0] === 'leave') ws.close(4009, 'Left')
  })
  ws.on('close', code => {
    clearInterval(heartbeat)
    const room = ws.room
    if (!room || rooms.get(room.key) !== room) return
    rooms.delete(room.key)
    const other = ws === room.host ? room.guest : room.host
    if (other?.readyState === WebSocket.OPEN)
      other.close(code === 4009 || code === 4000 ? 4009 : 4010)
  })
})

module.exports = server
