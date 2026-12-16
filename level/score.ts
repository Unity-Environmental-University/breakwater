type Unit = {
  id: number
  kind: number
  at: number
  x: number
  y: number
  hp: number
  max: number
  r: number
  ink: Ink
  active: boolean
  scope: Scope
  move: (t: number) => Point
  breakFn?: () => void
  lastHit: number
}
type Trace = Point & { fire: boolean }
type Particle = Point & {
  vx: number
  vy: number
  ink: string
  ttl: number
  max: number
}
const PI = Math.PI,
  TAU = PI * 2,
  { sin, cos, min, max, floor, abs, hypot } = Math
const pt = (x: number, y: number) => ({ x, y })
const smooth = (x: number) => {
  x = clamp(x, 0, 1)
  return x * x * (3 - 2 * x)
}
const blend = (a: number, b: number, t: number) => a + (b - a) * smooth(t)
const toneMap = {
  rose: '#ff6471',
  gold: '#ffbd56',
  ice: '#5af6f0',
  lilac: '#e6a4ff',
}
let sim: PerformanceRun
class PerformanceRun {
  c: Clock
  s!: Toolbox
  grace = 0
  f = 0
  input = 0
  prev = 0
  level = 0
  score = 0
  lives = 6
  continues = 0
  kills = 0
  units: (Unit | null)[] = Array(8).fill(null)
  particles: Particle[] = []
  history: Trace[] = []
  fxseed = 1221
  mode = 0
  change = 0
  pulse = 100
  pulseStart = -300
  blast = -300
  flash = -300
  status = 0
  end = -1
  boss = 0
  phase = 0
  banner = ''
  bannerAt = -500
  events: { f: number; x: number; y: number; size: number; color: string }[] =
    []
  constructor(
    level: number,
    readonly count = 1,
  ) {
    this.level = level
    this.lives = [8, 5, 3][level]
    core.reset()
    if (count > 1) {
      core.command(13, count)
      this.lives = count
    }
    this.c = new Clock(9273, level, 0, (s) => this.setup(s))
  }
  get p() {
    const team = pilots()
    const lead = team.find((p) => !p.down) || team[0]
    return pt(lead.x, lead.y)
  }
  get ghost() {
    return this.history[this.history.length - 121]
  }
  call = (...a: number[]) => this.c.command(...a)
  ring(x: number, y: number, size: number, color: string) {
    this.events.push({ f: this.f, x, y, size, color })
  }
  spray(p: Point, n = 18, ink = '#ffae59') {
    for (let i = 0; i < n; i++) {
      this.fxseed = (Math.imul(1664525, this.fxseed) + 1013904223) >>> 0
      const a = (this.fxseed / 4294967296) * TAU,
        v = 0.5 + (this.fxseed % 50) / 12,
        life = 9 + (i % 23)
      this.particles.push({
        ...pt(p.x, p.y),
        vx: v * cos(a),
        vy: v * sin(a),
        ttl: life,
        max: life,
        ink: i % 3 ? ink : '#fff5ce',
      })
    }
  }
  add(
    kind: number,
    hp: number,
    r: number,
    ink: Ink,
    move: Unit['move'],
    active = true,
  ): Unit {
    if (kind > 0) hp = Math.round(hp * (1 + 0.58 * (this.count - 1)))
    const id = this.units.findIndex((x) => !x)
    if (id === -1) throw Error('All eight slots occupied at ' + this.f)
    const p = move(0),
      u: Unit = {
        id,
        kind,
        at: this.f,
        x: p.x,
        y: p.y,
        hp,
        max: hp,
        r,
        ink,
        move,
        scope: this.s.child(() => {}),
        active,
        lastHit: -30,
      }
    this.units[id] = u
    this.call(6, id, p.x, p.y, r, hp, +active, inks.indexOf(ink))
    return u
  }
  set(u: Unit, on: boolean) {
    u.active = on
    this.call(7, u.id, +on)
  }
  drop(u: Unit) {
    if (this.units[u.id] !== u) return
    u.scope.stop()
    this.units[u.id] = null
    this.call(6, u.id, -100, -100, 0, 0, 0, 0)
  }
  clearAll() {
    for (const u of [...this.units]) if (u) this.drop(u)
    this.call(10, 240, 270, 800)
    this.flash = this.f
  }
  label(text: string) {
    this.banner = text
    this.bannerAt = this.f
  }
  aim(u: Point) {
    const active = pilots().filter((p) => !p.down)
    const target = active[floor(this.f / 90) % active.length] || this.p
    return Math.atan2(target.y - u.y, target.x - u.x)
  }
  fan(
    u: Point,
    n: number,
    angle: number,
    width: number,
    v: number,
    ink: Ink = 'rose',
  ) {
    if (hypot(u.x - this.p.x, u.y - this.p.y) < 55) return
    this.s.arc(n, angle, width, (a) => this.s.fire(a, v, ink, undefined, u))
  }
  wheel(
    u: Point,
    n: number,
    a: number,
    v: number,
    ink: Ink = 'gold',
    skip = 0,
  ) {
    if (hypot(u.x - this.p.x, u.y - this.p.y) < 52) return
    this.s.ring(n, a, (b, i) => {
      if (!skip || i % skip) this.s.fire(b, v, ink, undefined, u)
    })
  }
  line(side: number, y: number, count = 5) {
    for (let j = 0; j < count; j++) {
      const u = this.add(0, 2, 13, 'gold', (t) => {
        const k = t - 0.33 * j
        return pt(240 + side * (y - 180 * sin(k * 0.91)), k * 108 - 26)
      })
      u.scope.after(1.1 + 0.33 * j, () =>
        this.fan(u, this.s.diff(1, 2, 3), this.aim(u), 0.26, 122),
      )
      u.scope.after(5.4 + 0.33 * j, () => this.drop(u))
    }
  }
  post(x: number, side: number, duration: number) {
    const scroll = read(11)
    const u = this.add(1, 11, 20, 'rose', (t) =>
      pt(x + side * 26 * sin(t * 1.23), -36 + (read(11) - scroll)),
    )
    u.scope.after(0.9, () =>
      u.scope.every(1.36, (i) => {
        if (u.y > 0 && u.y < 352)
          this.fan(u, this.s.diff(3, 5, 7), this.aim(u), 1.0, 118 + i * 3)
      }),
    )
    u.scope.after(duration, () => this.drop(u))
  }
  skiff(side: number, duration = 7) {
    const u = this.add(2, 19, 22, 'lilac', (t) =>
      pt(
        240 + side * (126 - 42 * sin(t * 1.37)),
        blend(-46, 119, t / 1.1) +
          21 * sin(t * 2) +
          smooth((t - duration + 1.5) / 1.5) * 500,
      ),
    )
    u.scope.after(1.15, () =>
      u.scope.every(0.74, (i) => {
        if (u.y < 280)
          this.wheel(u, this.s.diff(12, 17, 22), i * 0.177, 94, 'lilac', 4)
      }),
    )
    u.scope.after(duration, () => this.drop(u))
  }
  setup(s: Toolbox) {
    this.s = s
    s.move(pt(0, 0))
    s.rail(
      105,
      [1440, 135],
      [1230, 70],
      [690, 45],
      [590, 105],
      [2940, 135],
      [2412, 88],
    )
    const at = s.after
    this.label('01    /    BREAKWATER')
    at(0.6, () => this.line(-1, 160, 4))
    at(4.7, () => this.line(1, 145, 4))
    at(8, () => {
      this.post(76, 1, 6)
      this.post(404, -1, 6)
    })
    at(11.4, () => this.line(-1, 94, 4))
    at(15, () => {
      this.skiff(1)
      this.skiff(-1)
    })
    at(17.4, () => this.line(1, 140, 4))
    at(21, () => (this.mode = 1))
    at(24.8, () => this.line(-1, 168))
    at(28, () => this.skiff(1, 6))
    at(32, () => this.line(1, 146))
    at(39.5, () => this.middle())
    at(59, () => {
      if (this.mode === 2) this.curtain(2)
    })
    at(62, () => {
      if (this.mode === 1) this.turn()
    })
    at(64, () => {
      this.line(-1, 103, 3)
      this.post(385, -1, 6)
    })
    at(68.3, () => {
      this.line(1, 141, 3)
      this.post(85, 1, 6)
    })
    at(72, () => this.curtain(4))
    at(76.3, () => {
      this.skiff(1)
      this.skiff(-1)
    })
    at(81, () => this.line(1, 125))
    at(85, () => this.curtain(3))
    at(90, () => this.dock())
  }
  middle() {
    this.boss = 1
    const u = this.add(3, 78, 32, 'rose', (t) =>
      pt(
        240 + 108 * sin(t * 0.83),
        blend(-55, 129, t / 1.6) + 16 * sin(t * 1.9),
      ),
    )
    u.breakFn = () => this.turn()
    u.scope.after(1.8, () =>
      u.scope.every(0.47, (i) => {
        if (i % 13 < 8)
          this.wheel(
            u,
            this.s.diff(12, 16, 22),
            sin(i * 0.33) * 0.64,
            87,
            'gold',
            4,
          )
        if (i % 13 === 10) this.fan(u, 5, this.aim(u), 1.3, 157)
      }),
    )
  }
  turn() {
    this.mode = 2
    this.change = this.f
    this.boss = 0
    this.clearAll()
    this.pulse = 100
    this.call(12, 135, 2000)
    this.ring(240, 130, 510, '#69ffdf')
    sound('turn')
    for (let i = 0; i < 2; i++) {
      const gap = 100 + 280 * i
      this.s.after(2.2 + i * 3, () => {
        if (this.f < 57 * 60) this.line(i ? 1 : -1, gap * 0.25 + 65, 4)
      })
    }
  }
  curtain(n: number) {
    for (let i = 0; i < n; i++)
      this.s.after(i * 1.16, () => {
        const gap = 240 + 125 * sin(i * 1.86)
        for (let x = 9; x < 480; x += this.s.diff(24, 19, 15))
          if (abs(x - gap) > 42)
            this.s.fire(PI / 2, 81, 'lilac', undefined, pt(x, 0))
      })
  }
  dock() {
    this.clearAll()
    this.boss = 2
    this.phase = 1
    this.label('D R Y D O C K    0 9')
    this.s.rail(88, [176, 0])
    this.pulse = 100
    const t0 = this.f
    const base = (t: number) =>
      pt(240 + sin(t * 0.49) * 60, blend(-92, 111, t / 2.2) + 7 * sin(t * 1.37))
    const body = this.add(6, 110, 33, 'gold', (t) => base(t), false)
    let intact = 2
    for (const sign of [-1, 1]) {
      const arm = this.add(4, 39, 23, sign < 0 ? 'gold' : 'rose', (t) => {
        const p = base(t)
        return pt(
          p.x + sign * (107 + 19 * cos(t * 1.75)),
          p.y + 36 + 28 * sin(t * 1.34 * sign),
        )
      })
      arm.scope.after(2.5, () =>
        arm.scope.every(0.32, (i) => {
          if (i % 19 < 12)
            this.fan(
              arm,
              this.s.diff(3, 5, 7),
              PI / 2 + sign * 0.78 * sin(i * 0.31),
              1.55,
              100,
              arm.ink,
            )
          if (i % 19 === 14) this.fan(arm, 3, this.aim(arm), 0.38, 149, 'lilac')
        }),
      )
      arm.breakFn = () => {
        this.ring(arm.x, arm.y, 137, '#ffe090')
        this.call(10, arm.x, arm.y, 155)
        if (--intact) return
        this.phase = 2
        this.flash = this.f
        this.call(10, 240, 270, 800)
        this.call(12, 100, 3000)
        this.pulse = 100
        sound('turn')
        body.scope.after(1.1, () => {
          this.set(body, true)
          body.scope.every(0.16, (i) => {
            const k = i % 72
            if (k < 32)
              this.wheel(
                body,
                this.s.diff(12, 16, 24),
                0.045 * i + 0.65 * sin(k * 0.138),
                92,
                k % 8 < 4 ? 'rose' : 'gold',
                this.s.diff(2, 4, 6),
              )
            if (k === 34 || k === 42)
              this.fan(
                body,
                this.s.diff(5, 7, 9),
                this.aim(body),
                1.32,
                128,
                'lilac',
              )
            if (k === 46) this.curtain(3)
          })
        })
      }
    }
    body.breakFn = () => {
      this.phase = 3
      this.flash = this.f
      this.end = this.f
      this.call(12, 300, 25000 + this.lives * 2000)
      this.call(10, 240, 270, 800)
      this.mode = 3
      sound('win')
      for (let i = 0; i < 14; i++)
        this.s.after(i * 0.11, () => {
          const p = base((this.f - t0) / 60)
          this.spray(pt(p.x + cos(i * 2) * 60, p.y + sin(i * 3) * 41), 28)
          this.ring(p.x + cos(i * 2) * 60, p.y + sin(i * 3) * 41, 56, '#fff0a4')
        })
      this.s.after(1.7, () => this.s.rail(0, [340, 230]))
    }
  }
  step(mask: number) {
    this.input = mask
    this.c.run()
    for (const u of [...this.units])
      if (u && this.units[u.id] === u) {
        const h = core.part(u.id, 3)
        if (h < u.hp) {
          u.lastHit = this.f
          this.spray(u, 3, toneMap[u.ink])
          u.hp = h
        }
        if (!h) {
          this.spray(u, u.kind >= 3 ? 48 : 17)
          this.kills++
          this.pulse = min(100, this.pulse + (u.kind ? 17 : 8))
          sound(u.kind >= 3 ? 'big' : 'pop')
          this.drop(u)
          u.breakFn?.()
          continue
        }
        const p = u.move((this.f - u.at) / 60)
        u.x = p.x
        u.y = p.y
        this.call(8, u.id, u.x, u.y)
      }
    if (this.phase === 3) this.call(10, 240, 270, 800)
    const p = this.p
    const team = pilots()
    const shooting =
      team.some((q) => !q.down && (mask >>> (8 * q.id)) & 32) &&
      this.f % 5 === 0
    this.history.push({ ...p, fire: shooting })
    if (this.history.length > 200) this.history.shift()
    const e = this.ghost
    if (e && this.mode === 1) {
      if (this.f % 156 === 0) {
        const mark = { ...e }
        this.ring(mark.x, mark.y, -52, '#ff684c')
        sound('warn')
        this.s.after(0.78, () => {
          if (this.mode !== 1) return
          this.ring(mark.x, mark.y, 54, '#ff704d')
          this.spray(mark, 13)
          this.s.ring(this.s.diff(8, 12, 16), 0, (a) =>
            this.s.fire(a, 74, 'rose', undefined, mark),
          )
          this.s.fire(PI / 2, 31, 'gold', undefined, mark)
        })
      }
    }
    if (e && this.mode === 2) {
      const d = hypot(p.x - e.x, p.y - e.y)
      if (d > 55) this.grace = 100
      if (this.grace > 0) {
        this.call(10, e.x, e.y, d < 47 ? 46 : 21)
        if (d < 47) this.grace--
      }
      if (e.fire) this.call(11, e.x, e.y - 8)
      if (d < 47 && this.grace > 0) this.pulse = min(100, this.pulse + 0.085)
    }
    if (
      team.some((q) => !q.down && ((mask & ~this.prev) >>> (8 * q.id)) & 64) &&
      this.pulse >= 100 &&
      this.end < 0
    ) {
      this.pulse = 0
      this.pulseStart = this.f
      this.call(12, 128, 0)
      sound('pulse')
      this.ring(p.x, p.y, 300, '#bcffef')
    }
    if (this.f - this.pulseStart < 110)
      for (const q of team) if (!q.down) this.call(10, q.x, q.y, 56)
    const before = read(5),
      g = read(6)
    core.step(mask)
    if (this.count > 1) {
      const now = pilots()
      this.lives = now.filter((q) => !q.down).length
      for (const q of now) {
        if (q.hits > team[q.id].hits) {
          this.blast = this.f
          this.spray(q, 32)
          sound('hit')
          this.call(10, q.x, q.y, 65)
          this.pulse = 100
        }
        if (!q.down && team[q.id].down) {
          this.ring(q.x, q.y, 78, '#82ffe0')
          sound('turn')
        }
      }
      if (!this.lives) this.status = 1
    } else if (read(5) > before) {
      this.lives--
      this.blast = this.f
      this.spray(p, 32, '#88f8ff')
      sound('hit')
      this.call(10, p.x, p.y, 99)
      this.pulse = 100
      if (!this.lives) this.status = 1
    }
    if (shooting && this.end < 0) sound('shot')
    this.pulse = min(100, this.pulse + (read(6) - g) * 2 + 0.045)
    this.particles = this.particles.filter((b) => {
      b.x += b.vx
      b.y += b.vy
      b.vx *= 0.96
      b.vy *= 0.96
      return --b.ttl > 0
    })
    this.events = this.events.filter(
      (b) => this.f - b.f < (b.size < 0 ? 48 : 35),
    )
    this.score = read(4)
    this.prev = mask
    this.f++
    if (this.end >= 0 && this.f - this.end >= 240) this.status = 2
  }
  resume() {
    this.lives = [8, 5, 3][this.level]
    if (this.count > 1) {
      this.lives = this.count
      this.call(14)
    }
    this.continues++
    this.status = 0
    this.call(12, 184, 0)
    this.call(10, 240, 270, 700)
  }
}
