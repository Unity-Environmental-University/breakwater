type Cmd = number[]
type Beat = { at: number; keys?: number; calls?: Cmd[]; cue?: string }
type Tape = {
  name: string
  seed: number
  level: number
  title: string
  beats: Beat[]
  length: number
  hash: number
  parent?: string
  cut?: number
}
type Core = {
  memory: WebAssembly.Memory
  pilot: (id: number, field: number) => number
  part: (slot: number, field: number) => number
  inspect: (i: number) => number
  step: (k: number) => void
  command: (...n: number[]) => void
  digest: () => number
  bullets: () => number
  shots: () => number
  reset: () => void
}
let core: Core
const read = (i: number) => core.inspect(i)
function pilots(): PilotState[] {
  const n = read(12)
  if (!n)
    return [
      { id: 0, x: read(0), y: read(1), down: 0, guard: read(7), hits: read(5) },
    ]
  return Array.from({ length: n }, (_, id) => ({
    id,
    x: core.pilot(id, 0),
    y: core.pilot(id, 1),
    down: core.pilot(id, 2),
    guard: core.pilot(id, 3),
    hits: core.pilot(id, 4),
  }))
}
const inks: Ink[] = ['rose', 'ice', 'gold', 'lilac']
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const HZ = 60,
  limit = 90 * HZ
function compile(source: string): Pattern {
  const compiler = (window as any).ts
  const result = compiler.transpileModule(source, {
    compilerOptions: { target: compiler.ScriptTarget.ES2020 },
    reportDiagnostics: true,
  })
  if (result.diagnostics.length) {
    const d = result.diagnostics[0],
      loc = d.file?.getLineAndCharacterOfPosition(d.start)
    throw Error(
      'Line ' +
        (loc.line + 1) +
        ' · ' +
        compiler.flattenDiagnosticMessageText(d.messageText, ' '),
    )
  }
  const fn = Function(
    '"use strict";\n' + result.outputText + '\nreturn pattern;',
  )()
  if (typeof fn !== 'function')
    throw Error('Define function pattern(s: Toolbox)')
  return fn
}
type Job = {
  due: number
  period: number
  fn: (i: number) => void
  index: number
  owner: Lifetime
}
class Lifetime implements Scope {
  dead = false
  children = new Set<Lifetime>()
  current?: Lifetime
  cleanup: (() => void)[] = []
  constructor(
    public clock: Clock,
    public parent?: Lifetime,
  ) {}
  after = (t: number, f: () => void) => this.schedule(t, 0, f)
  every = (t: number, f: (i: number) => void) =>
    this.schedule(0, Math.max(1, Math.round(t * HZ)), f)
  schedule(t: number, period: number, fn: (i: number) => void) {
    if (this.dead || !Number.isFinite(t + period) || t < 0)
      throw Error('Invalid timer')
    if (this.clock.jobs.length >= 4096) throw Error('Timer limit')
    this.clock.jobs.push({
      owner: this,
      due: this.clock.now + Math.round(t * HZ),
      period,
      fn,
      index: 0,
    })
  }
  child = (start: (q: Scope) => void) => {
    if (this.dead) throw Error('Scope already closed')
    const q = new Lifetime(this.clock, this)
    this.children.add(q)
    start(q)
    return q
  }
  enter = (start: (q: Scope) => void) => {
    this.current?.stop()
    return (this.current = this.child(start))
  }
  exit = (f: () => void) => {
    this.cleanup.push(f)
  }
  stop = () => {
    if (this.dead) return
    this.dead = true
    for (const c of this.children) c.stop()
    this.parent?.children.delete(this)
    for (const fn of this.cleanup.reverse()) fn()
  }
}
class Clock {
  now = 0
  jobs: Job[] = []
  calls: Cmd[] = []
  ids = new WeakMap<Group, number>()
  serial = 0
  root = new Lifetime(this)
  constructor(
    public seed: number,
    public level: number,
    public start: number,
    public script: Pattern,
  ) {}
  command = (...c: Cmd) => {
    if (c.some((x) => !Number.isFinite(x) || Math.abs(x) > 1e7))
      throw Error('Invalid command value')
    if (this.calls.length >= 4096) throw Error('Too many commands in one frame')
    this.calls.push(c)
    core.command(...c)
  }
  railJob?: Scope
  // Integrate the position at each frame boundary. A frame can straddle
  // several endpoints. Emit its mean velocity so old replay readers work.
  rail(start: number, legs: [number, number][]) {
    this.railJob?.stop()
    if (!Number.isFinite(start) || start < 0) throw Error('Invalid rail speed')
    let seconds = 0,
      distance = 0,
      v = start
    const path = legs.map(([d, next]) => {
      if (!Number.isFinite(d + next) || d <= 0 || next < 0 || next + v <= 0)
        throw Error('Invalid rail segment')
      const dt = (2 * d) / (v + next)
      const leg = {
        at: seconds,
        y: distance,
        v,
        a: (next - v) / dt,
        end: seconds + dt,
      }
      seconds += dt
      distance += d
      v = next
      return leg
    })
    let index = 0,
      last = 0
    this.railJob = this.root.child((q) =>
      q.every(1 / HZ, (i) => {
        const t = (i + 1) / HZ
        while (index < path.length && t >= path[index].end) index++
        const part = path[index]
        if (!part && i / HZ >= seconds) {
          this.command(4, v)
          q.stop()
          return
        }
        const dt = part ? t - part.at : t - seconds
        const pos = part
          ? part.y + part.v * dt + (part.a * dt * dt) / 2
          : distance + v * dt
        this.command(4, (pos - last) * HZ)
        last = pos
      }),
    )
  }
  mounts: { scope: Lifetime; broken: (() => void)[] }[] = []
  mount(offset: Point, r: number, hp: number, ink: Ink): Mount {
    const i = this.mounts.length
    if (
      i >= 8 ||
      r < 5 ||
      r > 64 ||
      !Number.isInteger(hp) ||
      hp < 1 ||
      hp > 100000 ||
      !inks.includes(ink)
    )
      throw Error('Invalid mount or more than eight parts')
    const scope = this.root.child(() => {})
    const broken: (() => void)[] = []
    this.mounts.push({ scope, broken })
    this.command(6, i, offset.x, offset.y, r, hp, 1, inks.indexOf(ink))
    return Object.defineProperties(
      Object.assign(scope, {
        expose: (open: boolean) => this.command(7, i, +open),
        move: (p: Point) => this.command(8, i, p.x, p.y),
        onBreak: (fn: () => void) => broken.push(fn),
      }),
      {
        pos: {
          get: () => ({
            x: read(2) + core.part(i, 0),
            y: read(3) + core.part(i, 1),
          }),
        },
        health: { get: () => core.part(i, 3) },
      },
    ) as unknown as Mount
  }
  makeTools(): Toolbox {
    const self = this
    function group() {
      if (++self.serial > 1500) throw Error('Group limit')
      const id = self.start * 1501 + self.serial
      const g: Group = {
        pull: (p, f, v, d) =>
          self.command(2, id, p.x, p.y, f, v, Math.round(d * HZ)),
        release: () => self.command(2, id, 0, 0, 0, 0, 0),
        clear: () => self.command(5, id),
      }
      self.ids.set(g, id)
      return g
    }
    const tools: Toolbox = Object.assign(this.root, {
      move: (p: Point) => this.command(3, p.x, p.y),
      scroll: (v: number) => {
        this.railJob?.stop()
        this.command(4, v)
      },
      rail: (v: number, ...legs: [number, number][]) => this.rail(v, legs),
      diff: <T>(...v: T[]) => v[Math.min(this.level, v.length - 1)],
      group,
      mount: this.mount.bind(this),
      random: () =>
        (this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0) /
        4294967296,
      arc: (
        n: number,
        a: number,
        w: number,
        f: (a: number, j: number, u: number) => void,
      ) => {
        if (n > 4096) throw Error('Arc limit')
        for (let j = 0; j < n; j++) {
          const u = n === 1 ? 0.5 : j / (n - 1)
          f(a + w * (u - 0.5), j, u)
        }
      },
      ring: (
        n: number,
        a: number,
        f: (a: number, j: number, u: number) => void,
      ) => {
        if (n > 4096) throw Error('Ring limit')
        for (let j = 0; j < n; j++) f(a + (2 * Math.PI * j) / n, j, j / n)
      },
      fire: (
        a: number,
        v: number,
        ink: Ink,
        g?: Group,
        p = { x: read(2), y: read(3) },
        world = false,
      ) => {
        if (!inks.includes(ink)) throw Error('Unknown ink: ' + ink)
        this.command(
          1,
          p.x,
          p.y,
          Math.cos(a) * v,
          Math.sin(a) * v,
          inks.indexOf(ink),
          g ? this.ids.get(g)! : 0,
          +world,
        )
      },
    }) as unknown as Toolbox
    return Object.defineProperties(tools, {
      players: { get: pilots },
      player: { get: () => ({ x: read(0), y: read(1) }) },
      boss: { get: () => ({ x: read(2), y: read(3) }) },
      t: { get: () => this.now / HZ },
    })
  }
  run() {
    this.calls = []
    if (!this.now) {
      if (Array.from({ length: 8 }, (_, i) => core.part(i, 4)).some(Boolean))
        this.command(9)
      this.script(this.makeTools())
    }
    this.mounts.forEach(({ scope, broken }, i) => {
      if (!scope.dead && core.part(i, 3) === 0) {
        scope.stop()
        for (const callback of broken) callback()
      }
    })
    // Ordered by registration, including new jobs due on the current frame.
    for (const j of this.jobs) {
      if (!j.owner.dead && j.due === this.now) {
        j.due += j.period
        j.fn(j.index++)
      }
    }
    this.jobs = this.jobs.filter((j) => !j.owner.dead && j.due > this.now)
    this.now++
    return this.calls
  }
}
class Session {
  frame = 0
  cursor = 0
  mask = 0
  clock?: Clock
  constructor(public tape: Tape) {
    core.reset()
  }
  seek(n: number) {
    if (n < this.frame || this.clock) {
      core.reset()
      this.frame = this.cursor = this.mask = 0
      this.clock = undefined
    }
    while (this.frame < n) this.replay()
  }
  replay() {
    if (this.frame >= this.tape.length) return
    const b = this.tape.beats[this.cursor]
    if (b?.at === this.frame) {
      if (b.keys !== undefined) this.mask = b.keys
      for (const call of b.calls || []) core.command(...call)
      this.cursor++
    }
    core.step(this.mask)
    this.frame++
  }
  append(mask: number) {
    if (!this.clock || this.frame !== this.tape.length || this.frame >= limit)
      throw Error('Recording closed')
    const calls = this.clock.run()
    const beat: Beat = { at: this.frame }
    if (this.clock.now === 1 || this.frame === this.tape.cut)
      beat.cue = this.tape.title
    if (mask !== this.mask || this.clock.now === 1) beat.keys = mask
    if (calls.length) beat.calls = calls
    if (beat.cue || beat.keys !== undefined || beat.calls)
      this.tape.beats.push(beat)
    this.mask = mask
    core.step(mask)
    this.tape.length = ++this.frame
    this.cursor = this.tape.beats.length
    this.tape.hash = core.digest() >>> 0
  }
}
