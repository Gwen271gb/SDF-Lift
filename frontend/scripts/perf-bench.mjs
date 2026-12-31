/**
 * Performance bench of a production build, with a long history (500 workouts) and
 * a CPU slowed down 4x (about a mid-range phone). Needs a build.
 *
 *   node scripts/perf-bench.mjs [--dist <dir>] [--ui material|classic] [--port 4181] [--logs 500]
 *
 * Prints one JSON line: startup, idle cost of a running workout (per second),
 * cost of checking sets, tab changes. Compare two builds with --dist.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : fallback
}
const DIST = path.resolve(FRONTEND, arg('dist', 'dist'))
const UI = arg('ui', 'material')
const PORT = Number(arg('port', '4181'))
const LOGS = Number(arg('logs', '500'))
const BASE = `http://127.0.0.1:${PORT}`
const STATE_KEY = 'sdf_lift_app_state_v2'
const IDLE_MS = 8000

const pf = process.env.PROGRAMFILES ?? ''
const browserPath = [
  process.env.BROWSER_PATH,
  process.env.CHROME_PATH,
  path.join(process.env.LOCALAPPDATA ?? '', 'BraveSoftware/Brave-Browser/Application/brave.exe'),
  path.join(pf, 'BraveSoftware/Brave-Browser/Application/brave.exe'),
  path.join(pf, 'Google/Chrome/Application/chrome.exe'),
  path.join(process.env['PROGRAMFILES(X86)'] ?? '', 'Microsoft/Edge/Application/msedge.exe'),
].find((p) => p && fs.existsSync(p))

const ready = () =>
  new Promise((resolve, reject) => {
    const end = Date.now() + 15000
    const go = () =>
      http
        .get(BASE, (r) => (r.resume(), resolve()))
        .on('error', () => (Date.now() > end ? reject(new Error('preview not ready')) : setTimeout(go, 200)))
    go()
  })

const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
const round = (n) => Math.round(n * 10) / 10

const server = spawn(
  process.execPath,
  [path.join(FRONTEND, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', DIST, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
  { cwd: FRONTEND, stdio: 'ignore' },
)
let browser
try {
  await ready()
  browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-sandbox'] })
  // No service worker: startup is measured from the server files each time.
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const cdp = await context.newCDPSession(page)
  await cdp.send('Performance.enable')
  const metrics = async () =>
    Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))

  // Demo data, then its workouts repeated back in time up to LOGS.
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Voir la démo/i }).click()
  await page.waitForFunction((k) => (JSON.parse(localStorage.getItem(k) ?? '{}').logs ?? []).length > 0, STATE_KEY)
  const seed = await page.evaluate(
    ({ k, count, ui }) => {
      const state = JSON.parse(localStorage.getItem(k))
      const base = state.logs
      const logs = []
      for (let i = 0; logs.length < count; i += 1) {
        for (const l of base) {
          if (logs.length >= count) break
          const d = new Date(l.startedAt)
          d.setDate(d.getDate() - i * 70)
          const p = (n) => String(n).padStart(2, '0')
          const iso = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`
          logs.push({ ...l, id: `${l.id}-${i}`, startedAt: iso })
        }
      }
      return { state: JSON.stringify({ ...state, logs, dataMode: 'real' }), ui }
    },
    { k: STATE_KEY, count: LOGS, ui: UI },
  )
  // Seeded before any app code runs, once (later loads keep the app's own state).
  await context.addInitScript(
    ({ k, seed: s }) => {
      if (location.protocol === 'about:') return
      if (!localStorage.getItem('bench_seeded')) {
        localStorage.setItem('bench_seeded', '1')
        localStorage.setItem('sdf_lift_ui', s.ui)
        localStorage.setItem(k, s.state)
      }
      window.__writes = { n: 0, chars: 0 }
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        window.__writes.n += 1
        window.__writes.chars += String(value).length
        return set.call(this, key, value)
      }
    },
    { k: STATE_KEY, seed },
  )

  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const url = UI === 'classic' ? `${BASE}/classic/index.html` : BASE
  const launch = page.getByRole('button', { name: 'Lancer une séance' })
  const starts = []
  for (let i = 0; i < 6; i += 1) {
    await page.goto('about:blank')
    await page.goto(url, { waitUntil: 'commit' })
    await launch.waitFor()
    const ms = await page.evaluate(() => performance.now())
    if (i > 0) starts.push(ms) // the first load warms the code cache
  }


  // Tab changes: tap -> next frame painted.
  await page.waitForTimeout(1500)
  const tap = (locator) =>
    locator.evaluate(async (el) => {
      const t = performance.now()
      el.click()
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
      return performance.now() - t
    })
  const tabs = {}
  for (const name of ['Statistiques', 'Accueil']) {
    const list = []
    for (let i = 0; i < 5; i += 1) {
      if (name === 'Accueil') await tap(page.getByRole('button', { name: 'Statistiques', exact: true }))
      else await tap(page.getByRole('button', { name: 'Accueil', exact: true }))
      await page.waitForTimeout(350)
      list.push(await tap(page.getByRole('button', { name, exact: true })))
      await page.waitForTimeout(350)
    }
    tabs[name] = round(median(list))
  }

  // Running workout, nobody touching the phone.
  await launch.click()
  await page.getByRole('button', { name: /Push V3/i }).first().click()
  await page.getByRole('button', { name: 'Terminer la séance' }).waitFor()
  await page.waitForTimeout(2500)
  await page.evaluate(() => { window.__writes = { n: 0, chars: 0 } })
  const m0 = await metrics()
  await page.waitForTimeout(IDLE_MS)
  const m1 = await metrics()
  const writes = await page.evaluate(() => window.__writes)
  const sec = m1.Timestamp - m0.Timestamp

  // Checking sets.
  const checks = []
  for (let i = 0; i < 6; i += 1) {
    checks.push(await tap(page.getByRole('button', { name: 'Valider la série', exact: true }).first()))
    await page.waitForTimeout(500)
  }
  console.log(JSON.stringify({
    ui: UI, dist: path.basename(DIST), logs: LOGS,
    startupMs: round(median(starts)),
    toStatsMs: tabs.Statistiques, toHomeMs: tabs.Accueil,
    idleCpuMsPerSec: round(((m1.TaskDuration - m0.TaskDuration) * 1000) / sec),
    idleScriptMsPerSec: round(((m1.ScriptDuration - m0.ScriptDuration) * 1000) / sec),
    idleWritesPerSec: round(writes.n / sec),
    idleWrittenKbPerSec: Math.round(writes.chars / 1024 / sec),
    checkSetMs: round(median(checks)),
    pageErrors: errors.length,
  }))
  if (errors.length) console.error(errors.join('\n'))
} finally {
  await browser?.close()
  server.kill()
}
