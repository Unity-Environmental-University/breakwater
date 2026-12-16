// One private room per process. No filesystem paths are accepted over HTTP.
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import { readFileSync } from 'node:fs'
import { WebSocketServer } from 'ws'
const html = readFileSync(new URL('./target/Breakwater.html', import.meta.url))
const local = !process.argv.includes('--lan')
const hostKey = randomBytes(20).toString('hex'),
  invite = randomBytes(12).toString('hex')
const port = Number(process.env.PORT || 7310)
const addresses = Object.entries(networkInterfaces())
  .sort(
    ([a], [b]) =>
      Number(!/^(en|eth|wl)/.test(a)) - Number(!/^(en|eth|wl)/.test(b)),
  )
  .flatMap(([, v]) => v)
  .filter((a) => a.family === 'IPv4' && !a.internal)
  .map((a) => a.address)
const site = createServer((req, res) => {
  if (req.method !== 'GET' || !['/', '/?relay'].includes(req.url)) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
  })
  res.end(html)
})
const ws = new WebSocketServer({
  noServer: true,
  maxPayload: 32768,
  perMessageDeflate: false,
})
const room = new Map()
let active = false,
  round = 0
const send = (s, v) => {
  if (s?.readyState === 1) {
    if (s.bufferedAmount > 262144) s.terminate()
    else s.send(JSON.stringify(v))
  }
}
function all(v) {
  for (const s of room.values()) send(s, v)
}
function roster(reason = '') {
  all(['room', [...room.keys()].sort(), reason])
}
const links = (local ? ['127.0.0.1'] : addresses).map(
  (ip) => 'http://' + ip + ':' + port + '/#' + invite,
)
site.on('upgrade', (req, sock, head) => {
  const isHost = req.url === '/' + hostKey
  if (
    req.headers.origin !== 'http://' + req.headers.host ||
    (!isHost && req.url !== '/' + invite)
  ) {
    sock.destroy()
    return
  }
  ws.handleUpgrade(req, sock, head, (s) => {
    const id = isHost ? 0 : [1, 2, 3].find((i) => !room.has(i))
    if (
      active ||
      id === undefined ||
      room.has(id) ||
      (!isHost && !room.has(0))
    ) {
      s.close(
        4001,
        active
          ? 'Game in progress'
          : !room.has(0)
            ? 'Open the host link first'
            : 'Seat unavailable',
      )
      return
    }
    room.set(id, s)
    s.alive = true
    s.on('pong', () => (s.alive = true))
    s.on('error', () => s.terminate())
    send(s, ['seat', id, isHost ? links : []])
    roster()
    s.on('close', () => {
      if (room.get(id) !== s) return
      room.delete(id)
      active = false
      if (!id) {
        for (const peer of room.values()) peer.close(4002, 'Host left')
        room.clear()
      } else roster('A pilot left · regroup in the lobby')
    })
    s.on('message', (raw) => {
      if (room.get(id) !== s) return
      let msg
      try {
        msg = JSON.parse(raw.toString())
      } catch {
        return
      }
      if (!Array.isArray(msg)) return
      const [kind, to, value] = msg
      if (
        kind === 'join' &&
        !active &&
        !id &&
        [0, 1, 2].includes(to) &&
        room.size >= 2
      ) {
        active = true
        all(['start', ++round, to, [...room.keys()].sort()])
      } else if (kind === 'stop' && active && (id === 0 || to === round)) {
        active = false
        roster(id ? 'Connection interrupted' : '')
      } else if (
        kind === 'wire' &&
        Number.isInteger(to) &&
        (id === 0) !== (to === 0)
      ) {
        send(room.get(to), ['wire', id, value])
      }
    })
  })
})
setInterval(() => {
  for (const s of room.values()) {
    if (!s.alive) s.terminate()
    else {
      s.alive = false
      s.ping()
    }
  }
}, 10000).unref()
site.listen(port, local ? '127.0.0.1' : '0.0.0.0', () => {
  const host = 'http://127.0.0.1:' + port + '/#' + hostKey
  console.log('Host opens ' + host)
  for (const link of links) console.log('Guest joins ' + link)
  console.log('Ctrl+C stops the room.')
  if (process.argv.includes('--open') && process.platform === 'darwin')
    import('node:child_process').then(({ execFile }) =>
      execFile('open', [host]),
    )
})
