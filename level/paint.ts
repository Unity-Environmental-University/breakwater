const stage = document.querySelector('canvas')!,
  screenCtx = stage.getContext('2d')!
let g = screenCtx
g.scale(2, 2)
const dark = '#091a26',
  paper = '#fff0c8',
  brass = '#ffbe61',
  aqua = '#6bf6dc'
function rect(x: number, y: number, w: number, h: number, c: string) {
  g.fillStyle = c
  g.fillRect(x, y, w, h)
}
function poly(c: string, ...v: number[]) {
  g.fillStyle = c
  g.beginPath()
  g.moveTo(v[0], v[1])
  for (let i = 2; i < v.length; i += 2) g.lineTo(v[i], v[i + 1])
  g.closePath()
  g.fill()
}
function line(x: number, y: number, X: number, Y: number, c: string, w = 1) {
  g.beginPath()
  g.strokeStyle = c
  g.lineWidth = w
  g.moveTo(x, y)
  g.lineTo(X, Y)
  g.stroke()
}
function disk(
  x: number,
  y: number,
  r: number,
  c: string,
  w = 0,
  a = 0,
  b = TAU,
) {
  g.beginPath()
  g.arc(x, y, r, a, b)
  if (w) {
    g.lineWidth = w
    g.strokeStyle = c
    g.stroke()
  } else {
    g.fillStyle = c
    g.fill()
  }
}
function word(
  text: string,
  x: number,
  y: number,
  size: number,
  color = paper,
  style = 'bold',
  align: CanvasTextAlign = 'center',
) {
  g.textAlign = align
  g.fillStyle = color
  g.font =
    style +
    ' ' +
    size +
    'px ' +
    (style.includes('italic') ? 'Georgia' : 'Menlo,monospace')
  g.fillText(text, x, y)
}
function star(x: number, y: number, r: number, c: string) {
  poly(
    c,
    x,
    y - r,
    x + r * 0.16,
    y - r * 0.18,
    x + r * 0.76,
    y,
    x + r * 0.15,
    y + r * 0.15,
    x,
    y + r,
    x - r * 0.15,
    y + r * 0.15,
    x - r * 0.76,
    y,
    x - r * 0.15,
    y - r * 0.15,
  )
}
function texture(w: number, h: number, fn: () => void) {
  const sheet = document.createElement('canvas')
  sheet.width = w * 2
  sheet.height = h * 2
  g = sheet.getContext('2d')!
  g.scale(2, 2)
  fn()
  g = screenCtx
  return sheet
}
let rseed = 1492
function rand() {
  rseed = (Math.imul(1664525, rseed) + 1013904223) >>> 0
  return rseed / 4294967296
}
function coast(
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  light: string,
) {
  const points: number[] = []
  for (let i = 0; i < 38; i++) {
    const a = (TAU * i) / 38,
      k = 0.78 + rand() * 0.33
    points.push(x + w * k * cos(a), y + h * k * sin(a))
  }
  poly(c, ...points)
  for (let i = 0; i < 74; i += 2) {
    if (points[i + 1] < y)
      line(points[i], points[i + 1], points[i + 2], points[i + 3], light, 2.4)
  }
}
function sunrise() {
  const grad = g.createLinearGradient(0, 0, 0, 540)
  ;['#18354d', '#725269', '#d47a69', '#ffb56b', '#ed8865', '#163747'].forEach(
    (c, i) => grad.addColorStop(i / 5, c),
  )
  g.fillStyle = grad
  g.fillRect(0, 0, 480, 540)
  for (let i = 0; i < 145; i++)
    disk(rand() * 480, rand() * 202, rand() * 0.95, '#ffeab794')
  disk(307, 283, 82, '#ffda8836')
  disk(307, 283, 76, '#ffe09255')
  disk(307, 283, 68, '#ffefb1')
  for (let i = 0; i < 48; i++) {
    const x = rand() * 520 - 130,
      y = 185 + rand() * 136
    rect(x, y, rand() * 168 + 15, rand() * 2 + 0.7, '#ffe4af82')
    if (i % 3 === 0)
      for (let k = 0; k < 7; k++)
        rect(x + rand() * 80, y + rand() * 7, 20 + rand() * 63, 1, '#ffbc84')
  }
  for (let j = 0; j < 3; j++) {
    const c = ['#d78169', '#9c6268', '#704e61'][j]
    for (let x = 0; x < 480; x += 2) {
      const y =
        303 +
        j * 15 -
        abs(x - 282) * 0.18 +
        sin(x * 0.064 + j) * 10 +
        sin(x * 0.027 + 2 * j) * 13 +
        rand() * 4
      rect(x, y, 2, 380 - y, c)
    }
  }
  for (let i = 0; i < 25; i++) {
    let x = 385 + rand() * 100
    rect(x, 270 + rand() * 44, rand() * 9 + 3, 78, '#65485b')
  }
  const water = g.createLinearGradient(0, 332, 0, 540)
  water.addColorStop(0, '#de8368')
  water.addColorStop(0.36, '#51485f')
  water.addColorStop(0.8, '#162f40')
  water.addColorStop(1, dark)
  g.fillStyle = water
  g.fillRect(0, 331, 480, 209)
  for (let i = 0; i < 1900; i++) {
    let x = rand() * 500 - 20,
      y = 332 + rand() * 196
    rect(
      x,
      y,
      rand() * (y - 295) * 0.18 + 1,
      rand() * 1.8 + 0.4,
      abs(x - 306) < rand() * 67 + 10
        ? '#ffd68c88'
        : i % 2
          ? '#1d345054'
          : '#efae872f',
    )
  }
  for (let i = 0; i < 15; i++)
    coast(
      rand() * 181 - 20,
      365 + rand() * 41,
      22 + rand() * 70,
      20 + rand() * 26,
      '#1a2a3e',
      '#a95e58',
    )
  for (let i = 0; i < 14; i++) {
    let x = rand() * 108 - 15,
      y = 287 + rand() * 38
    rect(x, y, 14, 58, '#202d40')
    rect(x + 2, y + 4, 2, 5, brass)
  }
  poly('#152539', 78, 347, 94, 201, 121, 201, 139, 347)
  poly('#734457', 96, 213, 110, 213, 110, 343, 81, 343)
  poly('#ef9366', 112, 211, 121, 211, 134, 336, 112, 336)
  for (let j = 0; j < 3; j++) {
    let y = 233 + j * 39
    poly(
      '#1d2a3c',
      91 - 4 * j,
      y,
      125 + 4 * j,
      y,
      128 + 4 * j,
      y + 15,
      89 - 4 * j,
      y + 15,
    )
    rect(105, y + 21, 5, 9, '#111d32')
  }
  rect(84, 202, 48, 10, dark)
  rect(90, 173, 36, 31, dark)
  rect(94, 177, 28, 20, '#ffac4f')
  for (let x of [98, 108, 118]) rect(x, 177, 2, 19, '#753842')
  poly(dark, 80, 174, 108, 155, 136, 174)
  rect(107, 131, 2, 29, dark)
  poly('#ec684d', 109, 132, 143, 138, 109, 142)
  rect(80, 197, 56, 3, dark)
  for (let i = 0; i < 8; i++) rect(80 + i * 8, 188, 1, 13, dark)
  rect(79, 187, 59, 1, dark)
  for (let i = 0; i < 15; i++) {
    let x = rand() * 84,
      y = 323 + rand() * 17
    poly(dark, x, y, x + 17, y - 13, x + 33, y)
    rect(x, y, 33, 38, dark)
    rect(x + 19, y + 4, 4, 6, brass)
  }
  for (let i = 0; i < 42; i++)
    coast(
      rand() * 192 - 40,
      350 + rand() * 65,
      20 + rand() * 23,
      7 + rand() * 12,
      '#101f30',
      '#53394b',
    )
  for (let i = 0; i < 28; i++)
    coast(
      472 + rand() * 55,
      383 + rand() * 87,
      20 + rand() * 61,
      10 + rand() * 11,
      '#15273a',
      '#634654',
    )
}
const cover = texture(480, 540, sunrise)
function title(t: number, rank: string) {
  g.drawImage(cover, 0, 0, 480, 540)
  poly(
    '#ffe5a335',
    110,
    185,
    480,
    129 + 31 * sin(t),
    480,
    199 + 31 * sin(t),
    110,
    193,
  )
  disk(110, 187, 13, '#ff92288a')
  star(110, 187, 16, '#fff49c')
  for (let i = 0; i < 39; i++)
    star(
      300 + sin(i * 32) * 64,
      335 + ((i * 31) % 143),
      1.8 + 1.7 * sin(t * 3 + i),
      paper,
    )
  for (let i = 0; i < 9; i++) {
    let x = 360 + sin(t * 0.24 + i) * 44 - i * 7,
      y = 202 + cos(i * 78) * 23 + sin(t + i) * 5
    for (let d of [-1, 1])
      line(x, y, x + 6 * d, y - 2 - 1.5 * sin(t * 4 + i), dark, 1.6)
  }
  word('F U G U E     /     N º  0 1', 240, 54, 11, '#ffdba5')
  for (let side of [-1, 1]) {
    line(240 + side * 110, 50, 240 + side * 183, 50, '#eebd81')
    star(240 + side * 190, 50, 5, brass)
  }
  word('Breakwater', 240, 127, 66, '#342639', 'bold italic')
  word('Breakwater', 240, 123, 66, paper, 'bold italic')
  rect(0, 409, 480, 131, '#071921c7')
  rect(137, 433, 206, 36, brass)
  rect(139, 435, 202, 32, '#ffcd7b')
  word('▶  START FLIGHT', 240, 456, 15, dark)
  word('‹    ' + rank.toUpperCase() + '    ›', 240, 491, 12, paper)
  rect(137, 502, 206, 29, '#14333e')
  word('CO-OP   ·   2–4 PILOTS', 240, 521, 13, aqua)
}
const sea = texture(480, 1024, () => {
  rect(0, 0, 480, 1024, '#0a3a47')
  for (let i = 0; i < 6000; i++) {
    const x = rand() * 480,
      y = rand() * 1024
    rect(
      x,
      y,
      2 + rand() * 23,
      0.5 + rand() * 1.2,
      i % 4 ? '#071f321f' : '#62adac33',
    )
  }
  for (let i = 0; i < 210; i++) {
    const x = rand() * 480,
      y = rand() * 1024
    line(x, y, x - 19, y + 47, '#31727c19', 2)
  }
})
const banks = [0, 1, 2].map((zone) =>
  texture(480, 1440, () => {
    for (let side = 0; side < 2; side++) {
      g.save()
      if (side) {
        g.translate(480, 0)
        g.scale(-1, 1)
      }
      for (let j = 0; j < 6; j++) {
        const y = 120 + j * 240 + side * 35,
          w = 74 + sin(j * 5 + side) * 25
        if (j % 3 === 2 && zone === 0) continue
        coast(0, y, w + 15, 93, '#24777b', '#368887')
        coast(0, y, w + 8, 84, '#529795', '#92bcb0')
        coast(0, y, w, 78, '#253749', '#62948e')
        for (let h = 0; h < 40; h++) {
          const a = rand() * TAU,
            z = rand() * 0.86
          coast(
            w * z * cos(a),
            y + 72 * z * sin(a),
            rand() * 17 + 7,
            rand() * 11 + 6,
            '#172e3d',
            '#3c5b62',
          )
        }
        const d = w * 0.68
        rect(0, y - 36, d + 7, 83, '#102835')
        rect(0, y - 39, d + 4, 75, '#48575a')
        for (let i = 0; i < 8; i++) rect(d, y - 36 + i * 9, 3, 5, '#b28c52')
        if ((j + side) % 2) {
          for (let i = 0; i < 3; i++) {
            rect(3, y - 35 + i * 22, d - 8, 19, '#273b46')
            rect(3, y - 35 + i * 22, d - 8, 3, '#6c7365')
            for (let h = 0; h < 6; h++)
              rect(
                6 + h * 5,
                y - 30 + i * 22,
                3,
                11,
                i === 1 ? '#834e3a' : '#45595b',
              )
          }
          line(0, y, d + 34, y - 32, '#0b2232', 9)
          line(0, y, d + 34, y - 32, '#ad7143', 5)
          rect(d + 30, y - 35, 5, 6, '#ffd58a')
        } else {
          disk(24, y, 22, '#122737')
          disk(24, y, 19, '#697574')
          disk(24, y, 15, '#1f3644')
          for (let i = 0; i < 8; i++)
            line(
              24,
              y,
              24 + 14 * cos((i * PI) / 4),
              y + 14 * sin((i * PI) / 4),
              '#63868a',
              3,
            )
          disk(24, y, 6, '#314b50')
        }
      }
      g.restore()
    }
  }),
)
function ocean(f: number) {
  const d = read(11),
    zone = sim.f < 2400 ? 0 : sim.f < 4800 ? 1 : 2
  const loop = (img: HTMLCanvasElement, y: number, h: number) => {
    const top = y % h
    g.drawImage(img, 0, top - h, 480, h)
    g.drawImage(img, 0, top, 480, h)
  }
  loop(sea, d * 0.68 + f * 0.12, 1024)
  for (let i = 0; i < 35; i++) {
    const x = (i * 277.11) % 480,
      y = (i * 91 + d * 0.79 + f * 0.29) % 540
    rect(x, y, 3 + 5 * sin(i + f * 0.036), 1, '#94d1c56a')
  }
  loop(banks[zone], d, 1440)
  if (d > 950) {
    for (let k = 0; k < 6; k++) {
      const y = d - 1130 - k * 1140
      if (y < -95 || y > 565) continue
      rect(0, y + 14, 480, 44, '#05192396')
      rect(0, y, 480, 33, '#263844')
      for (let x = 0; x < 480; x += 35) {
        line(x, y + 2, x + 16, y + 30, '#536566', 5)
        line(x + 16, y + 30, x + 35, y + 2, '#536566', 5)
        rect(x, y - 3, 3, 38, '#132630')
      }
      rect(0, y, 480, 4, '#977653')
      rect(0, y + 29, 480, 4, '#79745f')
      for (let x of [8, 392]) {
        rect(x, y - 8, 80, 51, '#172a37')
        word('0' + (k + 1), x + 40, y + 25, 20, '#779198')
      }
    }
  }
  const darkness =
    clamp((f - 1800) / 1800, 0, 1) * 0.32 + clamp((f - 4450) / 900, 0, 1) * 0.23
  rect(0, 0, 480, 540, 'rgba(15,8,38,' + darkness + ')')
  for (let i = 0; i < 52; i++) {
    const x = (1000 + i * 97.2 - f * 0.4) % 480,
      y = (i * 137.7 + d * 1.36 + f * 1.65) % 543
    line(x, y, x - 1, y + 5, '#bddce641', 0.75)
  }
}
function pilot(p: Point, c: string, shadow = false) {
  g.save()
  g.translate(p.x, p.y)
  for (const d of [-1, 1]) {
    g.save()
    g.scale(d, 1)
    poly(dark, 0, -20, 6, -6, 19, 4, 19, 11, 6, 9, 7, 16, 0, 13)
    poly(c, 0, -16, 4, -5, 17, 5, 17, 8, 4, 6, 5, 13, 0, 10)
    rect(10, 2, 3, 6, shadow ? dark : '#de553c')
    poly(c, 2, 10, 6, 10, 4, 19 + sin(sim.f * 0.87) * 4)
    g.restore()
  }
  disk(0, 0, 6, dark)
  disk(0, 0, 3, shadow ? c : '#fff')
  g.restore()
}
function casing(x: number, y: number, w: number, h: number, c: string) {
  const a = w / 2,
    b = h / 2
  g.save()
  g.translate(x, y)
  poly(
    dark,
    -a,
    -b + 7,
    -a + 6,
    -b,
    a - 6,
    -b,
    a,
    -b + 7,
    a,
    b - 6,
    a - 6,
    b,
    -a + 6,
    b,
    -a,
    b - 6,
  )
  rect(2 - a, 7 - b, w - 4, h - 14, c)
  rect(6 - a, 2 - b, w - 12, h - 5, c)
  rect(6 - a, 2 - b, w - 12, 2, '#fff3c672')
  rect(6 - a, b - 6, w - 12, 3, '#120f2366')
  for (let d of [-1, 1])
    for (let s of [-1, 1]) disk(d * (a - 5), s * (b - 8), 1.4, dark)
  g.restore()
}
function vessel(u: Unit) {
  const f = sim.f,
    c = toneMap[u.ink],
    steel = '#567587',
    red = '#b44a36',
    lit = f - u.lastHit < 3,
    body = lit ? paper : steel
  g.save()
  g.translate(u.x, u.y)
  if (u.kind === 0) {
    g.rotate(0.55 * cos((f - u.at) * 0.015))
    poly('#cbf1ea6b', -6, -6, -13, -34, 0, -15, 12, -38, 6, -6)
    poly(dark, -10, -12, 10, -12, 10, 6, 0, 17, -10, 6)
    poly(lit ? paper : '#e88b4c', -8, -10, 8, -10, 7, 5, 0, 13, -7, 5)
    rect(-6, -4, 12, 6, dark)
    rect(-4, -3, 8, 2, paper)
  } else {
    if (u.kind === 6) {
      for (const v of sim.units)
        if (v?.kind === 4) {
          let x = v.x - u.x,
            y = v.y - u.y
          for (let [w, col] of [
            [29, dark],
            [24, steel],
            [14, '#293d51'],
            [3, brass],
          ] as const) {
            line(0, 0, x * 0.68, -20, col, w)
            line(x * 0.68, -20, x, y, col, w)
          }
          disk(x * 0.68, -20, 16, dark)
          disk(x * 0.68, -20, 12, steel)
          disk(x * 0.68, -20, 6, dark)
        }
      casing(0, -10, 143, 70, body)
      for (let sign of [-1, 1]) {
        casing(55 * sign, -6, 27, 97, red)
        for (let j = -3; j <= 3; j++)
          rect(55 * sign - 8, j * 8 - 6, 16, 4, dark)
      }
      casing(0, -12, 83, 130, body)
      casing(0, -55, 55, 30, '#364658')
      word('09', 0, -48, 21, paper)
      if (!u.active) {
        for (let d of [-1, 1]) {
          casing(d * 19, 3, 38, 84, '#889898')
          for (let j = 0; j < 4; j++)
            line(d * 10, j * 11 - 18, d * 27, j * 11 - 26, dark, 5)
        }
        g.restore()
        return
      }
    } else if (u.kind === 3) {
      casing(0, 0, 99, 49, red)
      for (let d of [-1, 1]) {
        casing(d * 43, 0, 23, 75, body)
        for (let j = -2; j <= 2; j++) rect(d * 43 - 6, j * 9, 12, 5, dark)
      }
    } else if (u.kind === 2 || u.kind === 4) {
      casing(0, -3, 43, 68, body)
      for (let d of [-1, 1]) casing(d * 21, 2, 13, 37, red)
    }
    const r = u.r
    disk(0, 0, r + 3, dark)
    disk(0, 0, r, body)
    disk(0, 0, r * 0.77, dark)
    for (let i = 0; i < 8; i++)
      disk(0, 0, r * 0.86, c, 3, (i * PI) / 4 + 0.02, (i * PI) / 4 + 0.42)
    g.save()
    g.rotate(f * 0.032)
    for (let j = 0; j < 5; j++) {
      g.rotate(TAU / 5)
      poly(
        lit ? paper : red,
        0,
        0,
        r * 0.26,
        -r * 0.7,
        -r * 0.23,
        -r * 0.65,
        -r * 0.33,
        -r * 0.32,
      )
    }
    g.restore()
    disk(0, 0, r * 0.36, dark)
    disk(0, 0, r * 0.23, lit ? paper : c)
    if (u.kind >= 3) {
      rect(-r - 1, r + 8, 2 * r + 2, 5, dark)
      rect(-r, r + 9, (2 * r * u.hp) / u.max, 3, c)
    }
  }
  g.restore()
}
const pellets = inks.map((ink) =>
  texture(14, 14, () => {
    disk(7, 7, 5.4, '#270f29')
    disk(7, 7, 4.3, toneMap[ink])
    disk(7, 7, 2.4, '#fffadd')
  }),
)
function scene() {
  const { p, f, mode, history: h } = sim
  const e = sim.ghost && { ...sim.ghost }
  const finish = sim.end < 0 ? 0 : f - sim.end
  if (finish) {
    p.x = blend(p.x, 265, finish / 110)
    p.y = blend(p.y, 345, finish / 110) - 400 * smooth((finish - 108) / 113)
    e.x = blend(e.x, 215, finish / 110)
    e.y = blend(e.y, 345, finish / 110) - 400 * smooth((finish - 108) / 113)
  }
  ocean(f)
  const shots = new Float32Array(core.memory.buffer, core.shots(), read(10) * 2)
  if (!finish)
    for (let j = 0; j < shots.length; j += 2) {
      rect(shots[j] - 2, shots[j + 1], 4, 19, '#66f8ec85')
      rect(shots[j] - 1, shots[j + 1], 2, 12, paper)
    }
  for (let u of sim.units) if (u) vessel(u)
  for (let b of sim.particles) {
    g.globalAlpha = b.ttl / b.max
    rect(b.x, b.y, 3, 3, b.ink)
  }
  g.globalAlpha = 1
  if (e && mode) {
    const c = mode === 1 ? '#ff8654' : aqua
    g.globalAlpha = mode === 3 ? 0.87 : 0.62
    if (!finish)
      for (let j = h.length - 121; j < h.length; j += 4)
        disk(h[j].x, h[j].y, 1.4, c)
    if (mode === 2 && sim.grace) {
      const r = hypot(p.x - e.x, p.y - e.y) < 47 ? 46 : 21
      disk(e.x, e.y, r, '#62ffcf46')
      disk(e.x, e.y, r, c, 2, -PI / 2, -PI / 2 + (TAU * sim.grace) / 100)
    }
    pilot(e, c, true)
    g.globalAlpha = 1
  }
  for (let b of sim.events) {
    const t = (f - b.f) / (b.size < 0 ? 49 : 36)
    if (b.size < 0 && mode === 1) {
      disk(b.x, b.y, 52 * (1 - t) + 4, b.color, 2)
      for (let d of [-1, 1]) {
        line(b.x + 7 * d, b.y, b.x + 19 * d, b.y, brass, 2)
        line(b.x, b.y + 7 * d, b.x, b.y + 19 * d, brass, 2)
      }
    } else if (b.size > 0) {
      g.globalAlpha = 1 - t
      disk(b.x, b.y, t * b.size, b.color, 2)
      g.globalAlpha = 1
    }
  }
  if (sim.count > 1) {
    const team = pilots()
    for (const q of team) {
      const c = crewColors[q.id],
        mine = q.id === net.slot
      const x = finish
        ? blend(q.x, 240 + (q.id - (team.length - 1) / 2) * 48, finish / 110)
        : q.x
      const y = finish
        ? blend(q.y, 345, finish / 110) - 400 * smooth((finish - 108) / 113)
        : q.y
      if (q.down && !finish) {
        disk(x, y, 25, '#0b1723bb')
        disk(x, y, 24, c, 2, -PI / 2, -PI / 2 + (TAU * q.down) / 360)
        word('+' + Math.ceil(q.down / 60), x, y + 5, 13, c)
        continue
      }
      if (f - sim.pulseStart < 110) disk(x, y, 56, aqua, 2)
      if (q.guard && !finish) disk(x, y, 22, c, 1.6)
      g.globalAlpha = mine ? 1 : 0.76
      pilot(pt(x, y), c)
      g.globalAlpha = 1
      if (!finish) {
        const tag = y > 497 ? y - 28 : y + 28
        rect(x - 10, tag - 7, 20, 14, mine ? c : dark)
        word('P' + (q.id + 1), x, tag + 4, 11, mine ? dark : c)
      }
    }
  } else {
    if (f - sim.pulseStart < 110) {
      disk(p.x, p.y, 56, '#8affee33')
      disk(p.x, p.y, 56, aqua, 2)
    }
    if (read(7) > 0 && !finish) {
      disk(p.x, p.y, 22 + sin(f * 0.15) * 2, aqua, 1.5)
      g.globalAlpha = f % 8 < 4 ? 0.55 : 1
    }
    pilot(p, paper)
    g.globalAlpha = 1
  }
  const balls = new Float32Array(
    core.memory.buffer,
    core.bullets(),
    read(9) * 14,
  )
  for (let i = 0; i < balls.length; i += 14)
    g.drawImage(pellets[balls[i + 4]], balls[i] - 7, balls[i + 1] - 7, 14, 14)
  if (sim.count > 1) {
    const q = localPilot()
    if (!q.down && !finish) {
      disk(q.x, q.y, 4, dark)
      disk(q.x, q.y, 2.8, 'white')
    }
  } else if (sim.input & 16) {
    disk(p.x, p.y, 4, dark)
    disk(p.x, p.y, 2.8, 'white')
  }
  if (f - sim.flash < 22 || f - sim.blast < 12) {
    g.globalAlpha = max(0, 0.39 - (f - max(sim.flash, sim.blast)) * 0.032)
    rect(0, 0, 480, 540, sim.flash > sim.blast ? paper : '#ff5050')
    g.globalAlpha = 1
  }
  rect(0, 0, 480, 24, '#061423dd')
  word('◆'.repeat(sim.lives), 10, 16, 12, brass, 'bold', 'left')
  word(pad(sim.score), 240, 17, 14, paper)
  word(
    sim.pulse >= 100 ? 'PULSE  ◆' : 'PULSE ' + floor(sim.pulse) + '%',
    470,
    16,
    11,
    aqua,
    'bold',
    'right',
  )
  if (f - sim.bannerAt < 135) {
    g.globalAlpha = min(1, (135 - f + sim.bannerAt) / 40)
    word(sim.banner, 240, 268, 15)
    g.globalAlpha = 1
  }
  if (sim.end >= 0) {
    g.globalAlpha = smooth((f - sim.end - 203) / 37)
    rect(0, 0, 480, 540, dark)
    g.globalAlpha = 1
  }
}
