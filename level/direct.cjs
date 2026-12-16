const { chromium } = require('playwright-core'),
  http = require('node:http'),
  assert = require('node:assert/strict'),
  fs = require('node:fs')
const page = fs.readFileSync('target/Breakwater.html')
const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html')
  res.end(page)
})
;(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const url =
    process.env.GAME_URL || 'http://127.0.0.1:' + server.address().port + '/'
  const b = await chromium.launch({
    executablePath:
      process.env.CHROME ||
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: [
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ],
  })
  let pages = [],
    errors = []
  const each = (fn) => Promise.all(pages.map(fn))
  const visit = async (link) => {
    const p = await (
      await b.newContext({
        viewport:
          pages.length === 1
            ? { width: 390, height: 844 }
            : { width: 1140, height: 780 },
      })
    ).newPage()
    p.setDefaultTimeout(7000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('websocket', () => errors.push('unexpected websocket'))
    await p.goto(link)
    await p.waitForFunction(() => ready)
    return p
  }
  try {
    const h = await visit(url)
    pages.push(h)
    await h.screenshot({ path: 'target/solo.png' })
    const bounds = await h.locator('canvas').boundingBox()
    await h.mouse.click(
      bounds.x + bounds.width / 2,
      bounds.y + (bounds.height * 515) / 572,
    )
    await h.screenshot({ path: 'target/crew.png' })
    for (let i = 1; i <= 3; i++) {
      await h.click('#invite')
      await h.waitForFunction(() => outgoing.value.length > 0)
      const invite = await h.inputValue('#outLink')
      const g = await visit(invite)
      pages.push(g)
      await g.click('#useLink')
      await g.waitForFunction(() => outgoing.value.length > 0)
      const answer = await g.inputValue('#outLink')
      if (i === 1) {
        await h.fill('#inLink', invite)
        await h.click('#useLink')
        await h.waitForFunction(() =>
          document.querySelector('#notice').textContent.includes('match'),
        )
        const extra = await h.context().newPage()
        await extra.goto(answer)
        await h.waitForFunction(() => net.allowed)
        await extra.close()
      } else {
        await h.fill('#inLink', answer)
        await h.click('#useLink')
      }
      await each((p) => p.waitForFunction((n) => net.seats.length === n, i + 1))
      console.log('joined', i + 1, 'link lengths', invite.length, answer.length)
    }
    await h.keyboard.press('Enter')
    await each((p) => p.waitForFunction(() => net.launched))
    await each((p, i) =>
      p.keyboard.down(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'][i]),
    )
    await h.waitForFunction(() => sim.f >= 135)
    await h.keyboard.press('Escape')
    await each((p) => p.waitForFunction(() => paused))
    const states = await each((p) =>
      p.evaluate(() => [sim.f, runDigest(), pilots().map((q) => [q.x, q.y])]),
    )
    assert(states.every((s) => s[1] === states[0][1]))
    console.log(states[0])
    assert(states[0][2][0][0] < 30 && states[0][2][1][0] > 440)
    await h.keyboard.press('q')
    await each((p) => p.waitForFunction(() => menu))
    await pages.pop().close()
    await each((p) => p.waitForFunction(() => net.seats.length === 3))
    await h.keyboard.press('Enter')
    await each((p) => p.waitForFunction(() => net.launched && sim.f > 15))
    assert.deepEqual(errors, [])
    console.log('Manual direct test passed')
  } catch (e) {
    console.log(
      errors,
      await each((p) =>
        p.evaluate(() => [
          net.seats,
          net.reason,
          net.running,
          net.launched,
          document.querySelector('#notice').textContent,
          manual.pending?.link.pc?.connectionState,
        ]),
      ),
    )
    throw e
  } finally {
    await b.close()
    server.close()
  }
})()
