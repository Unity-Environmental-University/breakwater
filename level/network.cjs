const { chromium } = require('playwright-core'),
  { spawn } = require('node:child_process'),
  assert = require('node:assert/strict')
;(async () => {
  const server = spawn(process.execPath, ['lan.mjs', '--local'], {
    env: { ...process.env, PORT: process.env.PORT || '7599' },
  })
  server.stderr.pipe(process.stderr)
  const stream = server.stdout
  let urls = []
  stream.on('data', (b) =>
    urls.push(...(b.toString().match(/http:\S+/g) || [])),
  )
  let b
  try {
    b = await chromium.launch({
      executablePath:
        process.env.CHROME ||
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      args: [
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        '--disable-backgrounding-occluded-windows',
      ],
    })
    for (let n = 0; n < 80 && urls.length < 2; n++)
      await new Promise((resolve) => setTimeout(resolve, 50))
    assert(urls.length >= 2)
    const pages = [],
      each = (fn) => Promise.all(pages.map(fn))
    const count = Number(process.argv[2] || 4),
      relay = !!process.argv[3]
    for (let i = 0; i < count; i++) {
      const p = await b.newPage({ viewport: { width: 1000, height: 680 } })
      p.on('pageerror', (e) => {
        throw e
      })
      p.on('console', (m) => {
        if (m.type() === 'error') console.error(m.text())
      })
      await p.goto(urls[+!!i].replace('#', relay ? '?relay#' : '#'))
      await p.waitForFunction(() => net.id >= 0, null, { timeout: 4000 })
      pages.push(p)
    }
    const h = pages[0]
    await h.waitForFunction(
      (n) => net.allowed && net.seats.length === n,
      count,
      { timeout: 4000 },
    )
    await h.waitForTimeout(1400)

    if (count === 4) {
      const excess = await b.newPage()
      await excess.goto(urls[1])
      await excess.waitForFunction(
        () => net.reason === 'Seat unavailable',
        null,
        { timeout: 3500 },
      )
      await excess.close()
    }
    await h.screenshot({ path: 'target/lobby.png' })
    await h.keyboard.press('Enter')
    await each((p) =>
      p.waitForFunction(() => net.launched, null, { timeout: 4000 }),
    )
    await each((p, i) =>
      p.keyboard.down(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'][i]),
    )
    await h.waitForFunction(() => sim.f >= 55, null, { timeout: 5000 })
    await each((p, i) =>
      p.keyboard.up(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'][i]),
    )
    await h.screenshot({ path: 'target/lanplay.png' })
    await h.waitForFunction(() => sim.f >= 135, null, { timeout: 6000 })
    await h.keyboard.press('Escape')
    await each((p) => p.waitForFunction(() => paused, null, { timeout: 3000 }))

    const states = await each((p) =>
      p.evaluate(() => [sim.f, runDigest(), pilots().map((q) => [q.x, q.y])]),
    )
    console.log(JSON.stringify(states))
    assert(states.every((s) => s[1] === states[0][1]))
    assert(await h.evaluate(() => pilots()[0].x < 100 && pilots()[1].x > 350))
    assert(
      await h.evaluate(
        (r) => Array.from(net.peers.values()).every((l) => l.viaRTC !== r),
        relay,
      ),
    )
    await h.keyboard.press('Escape')
    await h.waitForFunction((f) => sim.f > f + 10, states[0][0])
    if (process.env.FULL) {
      await each((p) =>
        p.evaluate(() => {
          mute = true
        }),
      )
      for (let i = 0; i < 350; i++) {
        const status = await h.evaluate(() => {
          if (!net.running) throw Error('room closed')
          if (sim.status === 1) action()
          for (let j = 0; j < 45 && !sim.status; j++) {
            const u = sim.units.find((v) => v?.active)
            keys.clear()
            if (u) keys.add(u.x > pilots()[0].x ? 'ArrowRight' : 'ArrowLeft')
            if (sim.f % 300 === 0) edge = true
            tick()
          }
          return sim.status
        })
        if (status === 2) break
        await h.waitForTimeout(25)
      }
      await each((p) =>
        p.waitForFunction(() => sim.status === 2, null, { timeout: 5000 }),
      )
      const finished = await each((p) =>
        p.evaluate(() => [sim.f, sim.continues, runDigest(), last.digest]),
      )
      console.log('CLEAR', finished)
      assert(finished.every((s) => s[2] === finished[0][2] && s[2] === s[3]))
      const rec = await h.evaluate(() => last)
      const solo = await b.newPage()
      await solo.goto(urls[0].split('#')[0])
      await solo.waitForFunction(() => ready)
      const r = await solo.evaluate((t) => {
        mute = true
        start(t)
        for (let f = 0; f < t.inputs.length; f++) tick()
        return result
      }, rec)
      assert.equal(r, 'Replay verified')
      console.log(r)
      await solo.close()
    }
    await pages.pop().close()
    await each((p) =>
      p.waitForFunction(() => menu && !net.running, null, { timeout: 3000 }),
    )
    if (pages.length >= 2) {
      await h.keyboard.press('Enter')
      await each((p) =>
        p.waitForFunction(() => net.launched && sim.f > 15, null, {
          timeout: 3500,
        }),
      )
    }
    console.log('PASS', count, relay ? 'relay' : 'direct')
  } finally {
    server.kill()
    await b?.close()
  }
})()
