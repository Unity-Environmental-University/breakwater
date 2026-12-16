// One reliable link per guest. WebSocket carries signaling and is the fallback.
// During a flight only the host emits simulation frames, ordered on one route.
type Link = {
  pc?: RTCPeerConnection
  channel?: RTCDataChannel
  open: boolean
  compatible: boolean
  ready: boolean
  mask: number
  at: number
  viaRTC: boolean
}
const crewColors = [paper, '#69ffd1', '#ff9ebb', '#acbcff']
const localPilot = () => pilots()[net.slot] || pilots()[0]
class Room {
  ws?: WebSocket
  id = -1
  slot = 0
  peers = new Map<number, Link>()
  seats: number[] = []
  round = 0
  reason = 'Connecting…'
  copied = 0
  async copy() {
    if (!this.urls.length) return
    try {
      await navigator.clipboard.writeText(this.urls[0])
      this.copied = performance.now() + 2000
    } catch {
      window.prompt('Guest link', this.urls[0])
    }
  }
  urls: string[] = []
  running = false
  launched = false
  lastSent = -1
  serial = 0
  get online() {
    return !!this.ws || manual.active
  }
  get guest() {
    return this.id !== 0
  }
  get allowed() {
    return (
      this.id === 0 &&
      this.seats.length >= 2 &&
      !manual.pending &&
      [...this.peers.values()].every((p) => p.ready)
    )
  }
  connect() {
    if (
      location.protocol !== 'http:' ||
      !/^#[0-9a-f]{24,40}$/.test(location.hash)
    )
      return
    const ws = (this.ws = new WebSocket(
      'ws://' + location.host + '/' + location.hash.slice(1),
    ))
    ws.onmessage = (evt) => this.signal(JSON.parse(evt.data))
    ws.onclose = (e) => {
      this.running = false
      back(true)
      for (const l of this.peers.values()) l.pc?.close()
      this.peers.clear()
      this.seats = []
      this.id = -1
      this.reason = e.reason || 'Disconnected · refresh to rejoin'
    }
  }
  signal([kind, a, b, c]: any[]) {
    if (kind === 'seat') {
      this.id = a
      this.urls = b
    }
    if (kind === 'room') {
      this.running = this.launched = false
      back(true)
      this.seats = a
      this.reason = b
      if (!this.guest)
        for (const p of this.peers.values()) p.ready = p.compatible
      for (const [id, l] of this.peers)
        if (!a.includes(id)) {
          this.peers.delete(id)
          l.pc?.close()
        }
      for (const id of a)
        if (
          !manual.active &&
          (this.id === 0) !== (id === 0) &&
          !this.peers.has(id)
        )
          this.add(id)
      this.slot = a.indexOf(this.id)
    }
    if (kind === 'start') {
      this.round = a
      this.running = true
      this.lastSent = -1
      this.reason = 'Synchronizing…'
      const attempt = a
      setTimeout(() => {
        if (this.running && attempt === this.round && !this.launched)
          this.stop()
      }, 8000)
      rank.selectedIndex = b
      this.slot = c.indexOf(this.id)
      start(undefined, c.length)
      for (const [id, l] of this.peers) {
        l.mask = 0
        l.at = performance.now()
        l.ready = false
        l.viaRTC = false
        if (this.guest) this.wire(id, ['ready', a, l.open])
      }
    }
    if (kind === 'wire') this.receive(a, b, false)
  }
  send(v: unknown) {
    if (manual.active && Array.isArray(v)) {
      manual.send(v)
      return
    }
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(v))
  }
  wire(id: number, v: unknown) {
    this.send(['wire', id, v])
  }
  add(id: number) {
    const l: Link = {
      open: false,
      compatible: false,
      ready: false,
      at: 0,
      mask: 0,
      viaRTC: false,
    }
    this.peers.set(id, l)
    this.wire(id, ['hello', version])
    if (
      typeof RTCPeerConnection === 'undefined' ||
      new URLSearchParams(location.search).has('relay')
    )
      return
    try {
      const pc = (l.pc = new RTCPeerConnection({ iceServers: [] }))
      const ch = (l.channel = pc.createDataChannel('fugue', {
        negotiated: true,
        id: 0,
        ordered: true,
      }))
      ch.onopen = () => {
        l.open = true
      }
      ch.onclose = () => {
        l.open = false
        if (this.running && l.viaRTC && this.peers.get(id) === l) this.stop()
      }
      ch.onmessage = (e) => {
        if (
          this.peers.get(id) === l &&
          typeof e.data === 'string' &&
          e.data.length < 512
        )
          try {
            this.receive(id, JSON.parse(e.data), true)
          } catch {
            this.stop()
          }
      }
      pc.onicecandidate = (e) => {
        if (e.candidate && this.peers.get(id) === l)
          this.wire(id, ['ice', e.candidate])
      }
      if (!this.guest) this.describe(id, pc).catch(() => pc.close())
    } catch {
      l.pc?.close()
    }
  }
  async describe(id: number, pc: RTCPeerConnection) {
    await pc.setLocalDescription()
    if (this.peers.get(id)?.pc === pc)
      this.wire(id, ['sdp', pc.localDescription])
  }
  transmit(id: number, v: unknown) {
    const l = this.peers.get(id)!
    if (!l.viaRTC) return this.wire(id, v)
    if (l.channel?.readyState !== 'open' || l.channel.bufferedAmount > 131072) {
      this.stop()
      return
    }
    l.channel.send(JSON.stringify(v))
  }
  receive(id: number, msg: unknown, direct: boolean) {
    const l = this.peers.get(id)
    if (!l || !Array.isArray(msg)) return
    const [kind, a, b, c, d] = msg
    const pc = l.pc
    if (
      !direct &&
      kind === 'sdp' &&
      pc &&
      a?.type === (this.guest ? 'offer' : 'answer')
    ) {
      pc.setRemoteDescription(a)
        .then(() => (this.guest ? this.describe(id, pc) : undefined))
        .catch(() => pc.close())
      return
    }
    if (!direct && kind === 'ice' && pc) {
      pc.addIceCandidate(a).catch(() => {})
      return
    }
    if (kind === 'hello' && !this.running) {
      l.ready = l.compatible = a === version
      if (!l.ready) this.reason = 'Different game builds'
      return
    }
    if (!this.running || a !== this.round) return
    if (!this.guest) {
      if (kind === 'ready' && !this.launched) {
        l.ready = true
        l.viaRTC = !!b && l.open
        if ([...this.peers.values()].every((p) => p.ready)) {
          this.launched = true
          this.reason = ''
          for (const [i, p] of this.peers) this.transmit(i, ['go', a, p.viaRTC])
        }
      }
      if (
        kind === 'input' &&
        this.launched &&
        Number.isInteger(b) &&
        b >= 0 &&
        b <= 127
      ) {
        l.mask = b | (l.mask & 64)
        l.at = performance.now()
      }
      return
    }
    if (kind === 'go' && !this.launched) {
      l.viaRTC = direct
      this.launched = true
      this.reason = ''
      return
    }
    if (!this.launched || direct !== l.viaRTC) return
    if (kind === 'pause') {
      paused = !!b
      release()
      return
    }
    if (kind === 'resume') {
      if (sim.status === 1) continueRun()
      return
    }
    if (kind === 'frame') {
      if (sim.f !== b || paused || sim.status || !Number.isInteger(c)) {
        this.stop()
        return
      }
      advance(c)
      if (d !== undefined && d !== runDigest()) {
        this.stop()
        return
      }
      music()
    }
  }
  stop() {
    this.send(['stop', this.round])
  }
  request() {
    if (this.allowed && !this.running) this.send(['join', rank.selectedIndex])
  }
  step() {
    if (!this.launched || paused || sim.status) return
    let value = mask()
    if (this.guest) {
      if (value !== this.lastSent || this.serial++ % 8 === 0)
        this.transmit(0, ['input', this.round, value])
      this.lastSent = value
      return
    }
    for (const [i, id] of this.seats.entries())
      if (i) {
        const l = this.peers.get(id)!
        if (performance.now() - l.at < 450) value |= l.mask << (8 * i)
        l.mask &= 63
      }
    const f = sim.f
    advance(value)
    const msg = ['frame', this.round, f, value]
    if (sim.f % 120 === 0 || sim.status) msg.push(runDigest())
    for (const id of this.peers.keys()) this.transmit(id, msg)
    music()
  }
  control(kind: string) {
    if (this.guest || !this.launched) return
    if (kind === 'resume') continueRun()
    if (kind === 'pause') {
      release()
      paused = !paused
    }
    for (const id of this.peers.keys())
      this.transmit(id, [kind, this.round, paused])
  }
  draw() {
    if (!this.online) return
    const links = [...this.peers.values()]
    const n = links.filter((p) => (this.running ? p.viaRTC : p.open)).length
    const transport =
      n === 0 ? 'LAN relay' : n === links.length ? 'Direct' : 'Mixed'
    if (menu) {
      rect(0, 305, 480, 235, dark)
      word(
        manual.active
          ? 'F U G U E    /    C O - O P'
          : 'F U G U E    /    L A N',
        240,
        328,
        12,
        brass,
      )
      for (let i = 0; i < 4; i++) {
        const occupied = i < this.seats.length,
          x = 84 + 104 * i
        rect(x - 46, 341, 92, 36, occupied ? crewColors[i] : '#173344')
        word(
          occupied
            ? 'P' +
                (i + 1) +
                (i === this.slot ? ' · YOU' : i === 0 ? ' HOST' : '')
            : 'OPEN',
          x,
          364,
          13,
          occupied ? dark : '#91acbc',
        )
      }
      word(
        this.reason ||
          (!links.length
            ? manual.active
              ? 'Invite a pilot to join you'
              : 'Share the guest link below'
            : transport + '  ·  ' + this.seats.length + ' pilots'),
        240,
        397,
        13,
        paper,
      )
      word(
        manual.active
          ? 'MANAGE CREW  ·  PRESS C'
          : this.guest
            ? 'Touch a downed teammate to revive them'
            : this.urls.length
              ? performance.now() < this.copied
                ? 'GUEST LINK COPIED'
                : 'COPY GUEST LINK  ·  ' + this.urls[0].split('/')[2]
              : 'Guest links in terminal',
        240,
        418,
        10,
        aqua,
      )
      rect(117, 431, 246, 37, this.allowed ? brass : '#254151')
      word(
        this.allowed
          ? '▶  START FLIGHT'
          : this.guest
            ? 'WAITING FOR HOST'
            : 'WAITING FOR CREW',
        240,
        455,
        15,
        this.allowed ? dark : paper,
      )
      word(
        this.guest
          ? 'HOST CHOOSES DIFFICULTY'
          : '‹    ' + names[rank.selectedIndex].toUpperCase() + '    ›',
        240,
        490,
        12,
        paper,
      )
      word(
        'ARROWS  MOVE      SHIFT  FOCUS      X  TEAM PULSE',
        240,
        519,
        10,
        aqua,
      )
    } else {
      rect(0, 0, 152, 24, dark)
      word(
        'P' + (this.slot + 1) + '  ·  ' + sim.lives + '/' + sim.count + ' UP',
        10,
        17,
        13,
        crewColors[this.slot],
        'bold',
        'left',
      )
      if (!this.launched) word(this.reason, 240, 320, 15)
      if (!this.guest && (paused || sim.status)) {
        rect(70, 313, 340, 32, dark)
        word('Q   RETURN TO ROOM', 240, 334, 11, paper)
      }
      if (this.guest && (paused || sim.status)) {
        rect(70, 269, 340, 78, dark)
        word('WAITING FOR HOST', 240, 310, 14, aqua)
      }
      $('state').textContent = 'P' + (this.slot + 1) + ' · ' + transport
    }
    rank.disabled = $('change').disabled = this.guest || !menu
    $('watch').disabled = $('load').disabled = true
    $('pause').disabled = this.guest
  }
}
const net = new Room()
