declare const binary: string, version: string
const $ = (id: string) => document.getElementById(id) as HTMLButtonElement
const rank = document.querySelector('select')!,
  file = document.querySelector('input')!
const pad = (v: number) => String(v).padStart(8, '0')
const names = ['Calm', 'Current', 'Storm']
let ac: AudioContext | undefined,
  mute = false,
  auto = true,
  menu = true,
  paused = false,
  ready = false,
  edge = false
function audioStart() {
  if (!mute) {
    ac ??= new AudioContext()
    void ac.resume()
  }
}
function note(
  hz: number,
  length: number,
  vol: number,
  type: OscillatorType = 'triangle',
  to = hz,
  delay = 0,
) {
  if (!ac || mute) return
  const t = ac.currentTime + delay,
    o = ac.createOscillator(),
    v = ac.createGain()
  o.type = type
  o.frequency.setValueAtTime(hz, t)
  o.frequency.exponentialRampToValueAtTime(to, t + length)
  v.gain.setValueAtTime(0, t)
  v.gain.linearRampToValueAtTime(vol, t + 0.006)
  v.gain.exponentialRampToValueAtTime(0.0001, t + length)
  o.connect(v).connect(ac.destination)
  o.start(t)
  o.stop(t + length + 0.01)
}
function sound(s: string) {
  if (s === 'shot') note(850, 0.07, 0.012, 'sine', 420)
  if (s === 'pop' || s === 'big' || s === 'hit')
    note(
      s === 'hit' ? 222 : 142,
      s === 'pop' ? 0.24 : 0.62,
      0.12,
      'sawtooth',
      30,
    )
  if (s === 'warn') {
    note(740, 0.3, 0.065)
    note(494, 0.38, 0.06, 'triangle', 494, 0.12)
  }
  if (s === 'turn') {
    note(494, 0.56, 0.09)
    note(740, 0.76, 0.09, 'triangle', 740, 0.12)
  }
  if (s === 'pulse') note(170, 0.65, 0.07, 'triangle', 1350)
  if (s === 'win')
    [196, 294, 392, 494, 587, 784].forEach((n, i) =>
      note(n, 1.8, 0.11, 'triangle', n, i * 0.16),
    )
}
function music() {
  if (sim.f % 8 || sim.end >= 0) return
  let i = sim.f / 8,
    k = i % 16,
    b = sim.boss,
    r = [50, 46, 53, 48, 50, 46, 43, 45][floor(i / 16) % 8]
  const play = (m: number, len: number, amp: number) =>
    note(440 * 2 ** ((m - 69) / 12), len, amp)
  if (k % 4 === 0 || (b && k % 2 === 0))
    play(r - 12 + (k % 4 ? 7 : 0), 0.45, 0.105)
  if (k % 4 === 0) note(135, 0.18, 0.14, 'sine', 34)
  if (k % 4 === 2) note(5200, 0.05, 0.014, 'square', 1300)
  if (k % 2 === 0 || b)
    play(r + [0, 7, 12, 19, 14, 7, 12, 7][i % 8] + (b ? 12 : 0), 0.24, 0.038)
  if ([0, 3, 6, 10, 12].includes(k)) {
    let n = [69, 72, 74, 76, 77, 76, 74, 72, 69, 67, 65, 64, 62, 65, 69, 72][
      (floor(i / 32) * 4 + floor(k / 3)) % 16
    ]
    if (sim.mode === 2) n += 12
    play(n, 0.68, 0.06)
  }
}
type Flight = {
  version: string
  level: number
  count: number
  inputs: number[]
  digest: number
}
let last: Flight | undefined,
  replay: Flight | undefined,
  inputs: number[] = [],
  result = '',
  best = [0, 0, 0]
const keys = new Set<string>()
let drag: Point | undefined, goal: Point | undefined
function release() {
  keys.clear()
  edge = false
  drag = goal = undefined
}
function mask() {
  let v =
    (auto || keys.has('KeyZ') || keys.has('Space') ? 32 : 0) |
    (edge ? 64 : 0) |
    (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 16 : 0)
  edge = false
  if (goal) {
    let x = goal.x - localPilot().x,
      y = goal.y - localPilot().y
    return (
      v |
      (abs(x) > 2.2 ? (x < 0 ? 1 : 2) : 0) |
      (abs(y) > 2.2 ? (y < 0 ? 4 : 8) : 0)
    )
  }
  ;['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].forEach((k, j) => {
    if (keys.has(k) || keys.has('Key' + 'ADWS'[j])) v |= 1 << j
  })
  return v
}
function start(tape?: Flight, count = 1) {
  if (!ready) return
  release()
  result = ''
  replay = tape
  inputs = []
  paused = menu = false
  if (tape) rank.selectedIndex = tape.level
  sim = new PerformanceRun(rank.selectedIndex, tape?.count || count)
}
function back(internal = false) {
  if (net.online && !internal) {
    if (!net.guest) net.stop()
    return
  }
  release()
  menu = true
  paused = false
  replay = undefined
  result = ''
}
function pause() {
  if (net.online) {
    if (net.running && !sim.status) net.control('pause')
    return
  }
  if (!menu && !sim.status && !result) {
    release()
    paused = !paused
  }
}
function action() {
  audioStart()
  if (net.online) {
    if (menu) net.request()
    else if (sim.status === 2) back()
    else if (paused) pause()
    else if (sim.status === 1) net.control('resume')
    return
  }
  if (menu) start()
  else if (result || sim.status === 2) back()
  else if (paused) pause()
  else if (sim.status === 1) {
    continueRun()
  }
}
function continueRun() {
  release()
  sim.resume()
  inputs.push(128)
}
function change(d = 1) {
  if (net.online && net.guest) return
  if (menu) rank.selectedIndex = (rank.selectedIndex + d + 3) % 3
}
function runDigest() {
  let hash = core.digest() >>> 0
  if (sim.count > 1)
    for (const x of [
      sim.f,
      sim.phase,
      sim.lives,
      sim.continues,
      sim.mode,
      sim.grace,
      sim.pulse * 1000,
      sim.status,
      sim.end,
      sim.pulseStart,
    ])
      hash = Math.imul(hash ^ x, 16777619) >>> 0
  return hash
}
function advance(v: number) {
  if (inputs.length > sim.f) inputs[sim.f] |= v
  else inputs.push(v)
  sim.step(v)
  if (sim.status) {
    last = {
      version,
      count: sim.count,
      level: sim.level,
      inputs: inputs.slice(),
      digest: runDigest(),
    }
    if (sim.count === 1 && !sim.continues && sim.score > best[sim.level]) {
      best[sim.level] = sim.score
      try {
        localStorage.setItem('breakwater' + sim.level, String(sim.score))
      } catch {}
    }
  }
}
function tick() {
  if (net.online) {
    if (net.running) net.step()
    return
  }
  if (menu || paused || result || sim.status === 2) return
  if (replay) {
    if (sim.status === 1) {
      if (!(replay.inputs[sim.f] & 128)) {
        result = 'Replay mismatch'
        return
      }
      sim.resume()
    }
    sim.step(replay.inputs[sim.f] & ~128)
    if (sim.f === replay.inputs.length || sim.status === 2)
      result =
        sim.f === replay.inputs.length && replay.digest === runDigest()
          ? 'Replay verified'
          : 'Replay mismatch'
  } else if (!sim.status) {
    const v = mask()
    advance(v)
  } else return
  music()
}
function toggle() {
  mute = !mute
  if (!mute) audioStart()
  $('mute').textContent = 'Sound ' + (mute ? 'off' : 'on') + ' · M'
  $('music').textContent = mute ? 'Muted' : 'Sound'
}
$('mute').onclick = $('music').onclick = toggle
$('auto').onclick = () => {
  auto = !auto
  $('auto').textContent = 'Auto fire ' + (auto ? 'on' : 'off') + ' · F'
}
$('pause').onclick = pause
$('change').onclick = () => change()
$('pulse').onpointerdown = (e) => {
  e.preventDefault()
  edge = true
}
$('watch').onclick = () => {
  audioStart()
  if (last) start(last)
}
$('save').onclick = () => {
  if (!last) return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(last)], { type: 'application/json' }),
  )
  a.download = 'Breakwater-' + last.digest + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
$('load').onclick = () => file.click()
file.onchange = async () => {
  let blob = file.files?.[0]
  file.value = ''
  if (!blob) return
  try {
    if (blob.size > 8000000) throw Error()
    const r: Flight = JSON.parse(await blob.text())
    if (
      r.version !== version ||
      ![1, 2, 3, 4].includes(r.count) ||
      ![0, 1, 2].includes(r.level) ||
      !Number.isInteger(r.digest) ||
      !Array.isArray(r.inputs) ||
      !r.inputs.length ||
      r.inputs.some(
        (n) =>
          !Number.isInteger(n) ||
          n < 0 ||
          n > 0x7f7f7fff ||
          !!(n & 0x80808000) ||
          n >= 2 ** (8 * r.count),
      )
    )
      throw Error()
    last = r
    start(r)
  } catch {
    alert('Please select a replay saved by this build of Breakwater.')
  }
}
document.addEventListener('click', (e) => {
  if (e.target instanceof HTMLButtonElement) e.target.blur()
})
rank.onchange = () => rank.blur()
window.onblur = () => {
  release()
  if (!paused && !net.online) pause()
}
window.onkeyup = (e) => keys.delete(e.code)
window.onkeydown = (e) => {
  if (crew.open) return
  if (menu && e.code === 'KeyC' && !net.ws) {
    manual.show()
    return
  }
  if (e.target === rank || e.target instanceof HTMLButtonElement) return
  const k = e.code
  if (['Space', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(k))
    e.preventDefault()
  if (e.repeat) return
  keys.add(k)
  if (k === 'Enter' || (menu && k === 'Space')) action()
  if (k === 'Escape') pause()
  if (k === 'KeyQ' && (paused || sim?.status || result)) back()
  if (k === 'KeyM') toggle()
  if (k === 'KeyX') edge = true
  if (k === 'KeyF') $('auto').click()
  if (k === 'KeyR' && !menu && !net.online) start()
  if (menu && k === 'ArrowLeft') change(-1)
  if (menu && k === 'ArrowRight') change()
}
stage.onpointerdown = (e) => {
  const b = stage.getBoundingClientRect(),
    x = ((e.clientX - b.left) * 480) / b.width,
    y = ((e.clientY - b.top) * stage.height) / (2 * b.height)
  if (y >= 540) return
  if (
    menu &&
    !net.ws &&
    ((manual.active && y >= 399 && y < 431) || (!net.online && y >= 500))
  ) {
    manual.show()
    return
  }
  if (net.online && menu && y >= 399 && y < 431) {
    void net.copy()
    return
  }
  if (net.online && menu && y < 431) {
    audioStart()
    return
  }
  if (menu && y > 471 && y < 508) {
    change(x < 240 ? -1 : 1)
    return
  }
  if (!menu && (paused || sim.status || result) && y > 300) {
    if (net.online) back()
    else if (result || sim.status === 2) start()
    else back()
    return
  }
  if (menu || paused || sim.status || result) {
    action()
    return
  }
  stage.setPointerCapture(e.pointerId)
  drag = pt(e.clientX, e.clientY)
  goal = localPilot()
}
stage.onpointermove = (e) => {
  if (!drag || !goal) return
  const scale = 580 / stage.getBoundingClientRect().width
  goal.x = clamp(goal.x + (e.clientX - drag.x) * scale, 12, 468)
  goal.y = clamp(goal.y + (e.clientY - drag.y) * scale, 58, 522)
  drag = pt(e.clientX, e.clientY)
}
stage.onlostpointercapture = () => {
  goal = drag = undefined
}
function display(t: number) {
  let r = rank.selectedIndex
  if (menu) title(t * 0.001, names[r])
  else {
    scene()
    if (replay) word('REPLAY', 240, 44, 11, aqua)
    if (paused || result || sim.status) {
      rect(0, 0, 480, 540, '#04101b8c')
      rect(59, 171, 362, 190, dark)
      rect(59, 171, 362, 2, brass)
      word(
        result ||
          (paused ? 'Paused' : sim.status === 2 ? 'Stage clear' : 'Continue?'),
        240,
        222,
        37,
        paper,
        'bold italic',
      )
      word(
        pad(sim.score) + '   /   ' + sim.continues + ' CONTINUES',
        240,
        251,
        12,
        brass,
      )
      word(
        'ENTER    ' +
          (result || sim.status === 2
            ? 'TITLE'
            : paused
              ? 'RESUME'
              : 'CONTINUE'),
        240,
        292,
        15,
        aqua,
      )
      word(
        result || sim.status === 2 ? 'R   FLY AGAIN' : 'Q   TITLE',
        240,
        330,
        11,
      )
    }
  }
  // Keep attribution in the canvas, outside the playable area.
  rect(0, 540, 480, 32, '#ffcd7b')
  for (const side of [-1, 1]) {
    line(240 + side * 129, 556, 240 + side * 214, 556, dark)
    star(240 + side * 117, 556, 6, dark)
  }
  word('MADE WITH CHATGPT', 240, 563, 20, dark)
  const value = (id: string, v: string) => {
    if ($(id).textContent !== v) $(id).textContent = v
  }
  value('score', pad(menu ? 0 : sim.score))
  value('best', pad(best[r]))
  value('life', '◆'.repeat(menu ? [8, 5, 3][r] : sim.lives))
  let power = menu ? 100 : sim.pulse,
    sec = menu ? 0 : floor(sim.f / 60)
  value('power', power >= 100 ? 'Ready' : floor(power) + '%')
  $('meter').style.width = power + '%'
  $('distance').style.width =
    (menu
      ? 0
      : sim.status === 2
        ? 100
        : min(90, sim.f / 60) + min(9, sim.phase * 3)) + '%'
  value(
    'time',
    String(floor(sec / 60)).padStart(2, '0') +
      ':' +
      String(sec % 60).padStart(2, '0'),
  )
  value(
    'state',
    menu
      ? 'Standby'
      : paused
        ? 'Paused'
        : result ||
          (replay
            ? 'Replay'
            : sim.status === 2
              ? 'Clear'
              : sim.status
                ? 'Down'
                : 'In flight'),
  )
  value('change', names[r])
  value('pause', paused ? 'Resume' : 'Pause')
  rank.disabled = $('change').disabled = !menu
  $('save').disabled = !last
  $('watch').disabled = !last || (!menu && !sim.status && !paused && !result)
  $('load').disabled = !menu && !sim.status && !paused && !result
  net.draw()
}
let then = 0,
  lag = 0
function loop(t: number) {
  lag += min(100, t - then)
  then = t
  while (lag >= 1000 / 60) {
    tick()
    lag -= 1000 / 60
  }
  display(t)
  requestAnimationFrame(loop)
}
async function boot() {
  core = (
    await WebAssembly.instantiate(
      Uint8Array.from(atob(binary), (c) => c.charCodeAt(0)),
      {},
    )
  ).instance.exports as unknown as Core
  try {
    best = best.map(
      (_, i) => Number(localStorage.getItem('breakwater' + i)) || 0,
    )
  } catch {}
  net.connect()
  if (net.online) {
    $('restart').innerHTML = 'Rescue <kbd>FLY OVER +</kbd>'
    document.querySelectorAll('aside small')[3].textContent = 'Pilots up'
  }
  ready = true
  manual.boot()
  requestAnimationFrame(loop)
}
boot()
