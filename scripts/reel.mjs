import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

/*
 * The lab in use, as the README shows it: a plate flies from the index to the device, the view moves
 * from one paradigm to the next through the bare core, a tool opens in four of them, and the plate is
 * screened back onto the index. Recorded from the running app, frame by frame as the page presents
 * them, and set as a GIF by ffmpeg, which has to be on the PATH.
 */
const OUTPUT = resolve(process.argv[2] ?? 'docs/lab-reel.gif')
// Vite's default host is localhost, which macOS resolves to ::1 first; pin IPv4 so the server
// listens on the address the browser opens.
const HOST = '127.0.0.1'
const PORT = 5184
const ORIGIN = `http://${HOST}:${PORT}/`
// Tall enough for the whole device beside its Design DNA.
const VIEW = { width: 1280, height: 880 }
// What the GIF is set at: wide enough to read the plates, 20 frames a second, 160 colours. About 3.5 MB.
const GIF = { width: 900, fps: 20, colours: 160 }

if (spawnSync('ffmpeg', ['-version']).status !== 0) {
  console.error('npm run reel needs ffmpeg on the PATH to set the frames as a GIF.')
  process.exit(1)
}

const server = await createServer({ server: { host: HOST, port: PORT, strictPort: true }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch()
const frames = await mkdtemp(join(tmpdir(), 'broke-glass-reel-'))

try {
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1 })
  const page = await context.newPage()
  await page.goto(ORIGIN)
  // Engine settings persist across reloads; the reel starts from the registry defaults.
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1500)

  // The index is still and presents no frames of its own: it opens the reel as a shot of the page, held for a second.
  await page.screenshot({ path: join(frames, 'opening.png') })
  const shown = []
  const writes = []
  const session = await context.newCDPSession(page)
  session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    session.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    const name = `${String(shown.length).padStart(5, '0')}.png`
    shown.push({ name, at: metadata.timestamp })
    writes.push(writeFile(join(frames, name), Buffer.from(data, 'base64')))
  })
  await session.send('Page.startScreencast', { format: 'png', everyNthFrame: 2 })

  const hold = (ms) => page.waitForTimeout(ms)
  const key = (name) => page.keyboard.press(name)
  await hold(300)
  await page.locator('.plate[data-plate="field"]').click()
  await hold(1500)
  await page.locator('.field-node').nth(1).click()
  await hold(1400)
  await key('Escape')
  await hold(700)
  await key('5')
  await hold(1100)
  await page.locator('.spatial-plane').nth(1).click()
  await hold(1400)
  await key('Escape')
  await hold(700)
  await key('7')
  await hold(1100)
  await page.locator('.infinity-orb').first().click()
  await hold(1300)
  await key('Escape')
  await hold(600)
  await key('8')
  await hold(1400)
  await key('2')
  await hold(1200)
  await key('6')
  await hold(1000)
  await page.locator('.strata-bed').nth(1).click()
  await hold(1300)
  await key('Escape')
  await hold(600)
  await key('Escape')
  await hold(1100)
  await session.send('Page.stopScreencast')
  await Promise.all(writes)

  // Each frame is shown until the next one was presented; the index it ends on is held before the loop.
  const list = ['ffconcat version 1.0', 'file opening.png', 'duration 1.0000']
  shown.forEach((frame, index) => {
    const next = shown[index + 1]
    list.push(`file ${frame.name}`, `duration ${(next ? next.at - frame.at : 1.4).toFixed(4)}`)
  })
  list.push(`file ${shown.at(-1).name}`)
  await writeFile(join(frames, 'frames.txt'), `${list.join('\n')}\n`)

  const filter = `fps=${GIF.fps},scale=${GIF.width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=${GIF.colours}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`
  const set = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'frames.txt', '-vf', filter, OUTPUT], { cwd: frames, stdio: 'inherit' })
  if (set.status !== 0) process.exitCode = 1
  else console.log(`${OUTPUT}: ${shown.length + 1} frames`)
} finally {
  await browser.close()
  await server.close()
  await rm(frames, { recursive: true, force: true })
}
