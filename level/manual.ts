// Non-trickle ICE. Each offer/answer is complete before its link is shown.
const crew = document.querySelector('dialog')!
const incoming = document.querySelector<HTMLTextAreaElement>('#inLink')!
const outgoing = document.querySelector<HTMLTextAreaElement>('#outLink')!
type Ticket = {
  v: string
  seat: number
  key: string
  type: 'offer' | 'answer'
  sdp: string
}
function decodeTicket(input: string): Ticket {
  const code = input.trim().split('#crew=')[1]
  if (!code || code.length > 32000 || !/^[A-Za-z0-9_-]+$/.test(code))
    throw Error('Paste the entire connection link, including the part after #.')
  const t = JSON.parse(atob(code.replace(/-/g, '+').replace(/_/g, '/')))
  if (t?.v !== version)
    throw Error(
      'Different game builds. Refresh both games and make a new invitation.',
    )
  if (
    ![1, 2, 3].includes(t.seat) ||
    !/^[0-9a-f]{32}$/.test(t.key) ||
    !['offer', 'answer'].includes(t.type) ||
    typeof t.sdp !== 'string' ||
    !t.sdp.startsWith('v=0') ||
    !t.sdp.includes('m=application ') ||
    /m=(audio|video) /.test(t.sdp)
  )
    throw Error('This is not a valid game link.')
  return t
}
function encodeTicket(t: Ticket) {
  const code = btoa(JSON.stringify(t))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
  const base =
    location.protocol === 'file:' ? '' : location.origin + location.pathname
  return base + '#crew=' + code
}
async function gather(pc: RTCPeerConnection) {
  await pc.setLocalDescription()
  if (pc.iceGatheringState !== 'complete')
    await new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer)
        pc.removeEventListener('icegatheringstatechange', check)
        resolve()
      }
      const check = () => {
        if (pc.iceGatheringState === 'complete') finish()
      }
      const timer = setTimeout(finish, 6500)
      pc.addEventListener('icegatheringstatechange', check)
    })
  if (!pc.localDescription?.sdp.includes('a=candidate:'))
    throw Error(
      'No direct connection available. Check local network access and retry.',
    )
  return pc.localDescription.sdp
}
class Manual {
  active = false
  pending?: { link: Link; seat: number; key: string; host: boolean }
  bus?: BroadcastChannel
  note(text: string) {
    $('notice').textContent = text
  }
  show() {
    release()
    if (!crew.open) crew.showModal()
    this.render()
  }
  render() {
    const host = this.active && !net.guest,
      waiting = this.pending
    $('crewTitle').textContent = waiting
      ? waiting.host
        ? 'Invite a pilot'
        : 'Join the crew'
      : this.active
        ? net.seats.length + ' of 4 pilots'
        : 'Fly together'
    $('hint').textContent = waiting
      ? waiting.host
        ? 'Send this invite to one person. Paste their reply below in this same tab.'
        : 'Send this reply to the host, then keep this tab open until you connect.'
      : this.active
        ? host
          ? 'Make a fresh invite for each friend. Return to the lobby to choose the difficulty and launch.'
          : 'You are connected. The host starts the flight.'
        : 'Host a flight or paste a friend’s invite below. Direct play works best on the same Wi-Fi. Links contain network details. Share privately.'
    $('offerBox').hidden =
      !!waiting || (this.active && !host) || net.seats.length >= 4
    $('invite').textContent = host
      ? 'Invite another pilot'
      : 'Host · Create invite'
    $('outBox').hidden = !outgoing.value
    $('inBox').hidden = waiting ? !waiting.host : this.active
    incoming.placeholder = waiting
      ? 'Paste their reply link'
      : 'Paste a friend’s invite link'
    $('useLink').textContent = waiting ? 'Connect pilot' : 'Create reply'
    $('copyLink').textContent = waiting?.host ? 'Copy invite' : 'Copy reply'
    $('cancelLink').hidden = !waiting
    $('cancelLink').textContent = waiting?.host ? 'Cancel invite' : 'Cancel'
    $('leave').hidden = !this.active || !!waiting
    $('dismiss').hidden = !!waiting
    $('dismiss').textContent = this.active ? 'Back to lobby' : 'Back'
  }
  boot() {
    if (net.ws) return
    window.addEventListener('pagehide', () => {
      if (this.active) this.leave()
    })
    if (
      typeof BroadcastChannel !== 'undefined' &&
      location.protocol !== 'file:'
    ) {
      this.bus = new BroadcastChannel('breakwater-reply-' + version)
      this.bus.onmessage = (e) => {
        if (!this.pending?.host || typeof e.data !== 'string') return
        try {
          if (decodeTicket(e.data).key === this.pending.key)
            void this.use(e.data)
        } catch {}
      }
    }
    if (!location.hash.startsWith('#crew=')) return
    const raw = location.hash
    try {
      history.replaceState(null, '', location.pathname + location.search)
    } catch {}
    this.show()
    try {
      const t = decodeTicket(raw)
      if (t.type === 'offer') {
        incoming.value = raw
        $('hint').textContent =
          'You’ve been invited to Breakwater. If you trust the host, create a reply and send it back. This shares connection details with the host.'
      } else {
        this.bus?.postMessage(raw)
        $('crewTitle').textContent = 'Return to the host tab'
        $('hint').textContent =
          'Check your original host tab. If the pilot did not connect, copy this reply and paste it there.'
        outgoing.value = location.origin + location.pathname + raw
        $('outBox').hidden = false
        $('inBox').hidden = $('offerBox').hidden = true
      }
    } catch (e) {
      this.note(String(e))
    }
  }
  cancel() {
    const p = this.pending
    this.pending = undefined
    p?.link.pc?.close()
    incoming.value = outgoing.value = ''
    this.note('')
    this.render()
  }
  leave() {
    this.active = false
    net.running = net.launched = false
    net.id = -1
    net.slot = 0
    net.seats = []
    for (const l of net.peers.values()) {
      if (l.channel?.readyState === 'open') l.channel.send('["bye"]')
      l.pc?.close()
    }
    net.peers.clear()
    back(true)
    this.cancel()
    $('pause').disabled = false
    $('restart').innerHTML = 'Restart <kbd>R</kbd>'
    document.querySelectorAll('aside small')[3].textContent = 'Hull'
    crew.close()
  }
  async prepare(t?: Ticket) {
    const seat = t?.seat ?? [1, 2, 3].find((i) => !net.peers.has(i))
    if (!seat || this.pending || net.running || net.ws) return
    if (typeof RTCPeerConnection === 'undefined')
      throw Error('WebRTC is unavailable in this browser.')
    this.note('Gathering connection details…')
    const key =
      t?.key ??
      Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
        x.toString(16).padStart(2, '0'),
      ).join('')
    const pc = new RTCPeerConnection({ iceServers: [] })
    const channel = pc.createDataChannel('fugue', {
      negotiated: true,
      id: 0,
      ordered: true,
    })
    const link: Link = {
      pc,
      channel,
      open: false,
      compatible: true,
      ready: true,
      mask: 0,
      at: 0,
      viaRTC: true,
    }
    const attempt = (this.pending = { seat, key, link, host: !t })
    this.render()
    const id = t ? 0 : seat
    channel.onopen = () => {
      if (this.pending !== attempt) {
        pc.close()
        return
      }
      link.open = true
      this.pending = undefined
      this.active = true
      net.id = t ? seat : 0
      net.peers.set(id, link)
      incoming.value = outgoing.value = ''
      $('restart').innerHTML = 'Rescue <kbd>FLY OVER +</kbd>'
      document.querySelectorAll('aside small')[3].textContent = 'Pilots up'
      if (!t) this.roster()
      this.render()
      this.note('Connected')
      if (t || net.seats.length === 4) crew.close()
    }
    const lost = () => {
      if (this.pending === attempt) {
        this.cancel()
        this.note('Connection failed. Try a new invite on the same Wi-Fi.')
        return
      }
      if (net.peers.get(id) !== link) return
      net.peers.delete(id)
      pc.close()
      if (t) {
        this.leave()
        this.show()
        this.note('Host disconnected. Ask for a new invitation.')
      } else {
        this.roster('A pilot left')
        this.render()
      }
    }
    channel.onclose = lost
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') lost()
      if (pc.connectionState === 'disconnected')
        setTimeout(() => {
          if (pc.connectionState === 'disconnected') lost()
        }, 2500)
    }
    channel.onmessage = (e) => {
      if (
        net.peers.get(id) !== link ||
        typeof e.data !== 'string' ||
        e.data.length > 512
      )
        return
      try {
        const msg = JSON.parse(e.data)
        if (!Array.isArray(msg)) return
        if (msg[0] === 'bye') {
          lost()
          return
        }
        if (
          t &&
          msg[0] === 'room' &&
          Array.isArray(msg[1]) &&
          msg[1].includes(seat) &&
          msg[1].length <= 4
        ) {
          net.signal(msg)
          this.render()
          return
        }
        if (
          t &&
          msg[0] === 'start' &&
          !net.running &&
          [0, 1, 2].includes(msg[2]) &&
          JSON.stringify(msg[3]) === JSON.stringify(net.seats)
        ) {
          crew.close()
          net.signal(msg)
          return
        }
        if (!t && msg[0] === 'stop' && msg[1] === net.round) {
          this.roster('Flight interrupted')
          return
        }
        net.receive(id, msg, true)
      } catch {
        lost()
      }
    }
    try {
      if (t) await pc.setRemoteDescription({ type: 'offer', sdp: t.sdp })
      const sdp = await gather(pc)
      if (this.pending !== attempt) return
      outgoing.value = encodeTicket({
        v: version,
        type: t ? 'answer' : 'offer',
        seat,
        key,
        sdp,
      })
      this.note('')
      this.render()
    } catch (e) {
      if (this.pending === attempt) {
        this.cancel()
        throw e
      }
    }
  }
  async use(raw: string) {
    try {
      const ticket = decodeTicket(raw),
        p = this.pending
      if (!p && !this.active && ticket.type === 'offer') {
        await this.prepare(ticket)
        return
      }
      if (
        !p?.host ||
        p.key !== ticket.key ||
        ticket.type !== 'answer' ||
        ticket.seat !== p.seat
      )
        throw Error('This reply doesn’t match the current invitation.')
      if (p.link.pc!.signalingState !== 'have-local-offer') return
      this.note('Connecting…')
      await p.link.pc!.setRemoteDescription({ type: 'answer', sdp: ticket.sdp })
      setTimeout(() => {
        if (this.pending === p)
          this.note(
            'Still waiting. Check both tabs and local network access, or cancel and make a fresh invite.',
          )
      }, 10000)
    } catch (e) {
      this.note(String(e))
    }
  }
  roster(reason = '') {
    const msg = ['room', [0, ...net.peers.keys()].sort(), reason]
    net.signal(msg)
    for (const l of net.peers.values())
      if (l.channel?.readyState === 'open') l.channel.send(JSON.stringify(msg))
  }
  send([kind, a, b]: any[]) {
    if (kind === 'wire') {
      net.peers.get(a)?.channel?.send(JSON.stringify(b))
      return
    }
    if (kind === 'stop') {
      if (net.guest)
        net.peers.get(0)?.channel?.send(JSON.stringify(['stop', a]))
      else this.roster()
    }
    if (kind === 'join' && !net.guest && net.allowed) {
      const msg = ['start', net.round + 1, a, net.seats]
      net.signal(msg)
      for (const l of net.peers.values()) l.channel!.send(JSON.stringify(msg))
    }
  }
}
const manual = new Manual()
$('invite').onclick = () => {
  audioStart()
  void manual.prepare().catch((e) => manual.note(String(e)))
}
$('useLink').onclick = () => {
  audioStart()
  void manual.use(incoming.value)
}
$('cancelLink').onclick = () => manual.cancel()
$('dismiss').onclick = () => crew.close()
$('leave').onclick = () => manual.leave()
$('copyLink').onclick = async () => {
  try {
    await navigator.clipboard.writeText(outgoing.value)
    manual.note('Copied. Send the link privately.')
  } catch {
    outgoing.select()
    manual.note('Select and copy the entire link.')
  }
}
crew.oncancel = (e) => {
  if (manual.pending) e.preventDefault()
}
crew.onclose = () => {
  if (!manual.pending && !manual.active) {
    incoming.value = outgoing.value = ''
    manual.note('')
  }
}
