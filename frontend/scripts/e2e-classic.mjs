import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = path.resolve(__dirname, '..')
const PORT = 4177
const BASE_URL = `http://127.0.0.1:${PORT}`
const CLASSIC_URL = `${BASE_URL}/classic/index.html`

const BROWSER_CANDIDATES = [
  process.env.BROWSER_PATH,
  process.env.CHROME_PATH,
  process.env.LOCALAPPDATA &&
    path.join(process.env.LOCALAPPDATA, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
  process.env.PROGRAMFILES &&
    path.join(process.env.PROGRAMFILES, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
  process.env.PROGRAMFILES &&
    path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe'),
  process.env.LOCALAPPDATA &&
    path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe'),
  process.env['PROGRAMFILES(X86)'] &&
    path.join(process.env['PROGRAMFILES(X86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  process.env.PROGRAMFILES &&
    path.join(process.env.PROGRAMFILES, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
].filter(Boolean)

function resolveBrowserPath() {
  for (const candidate of BROWSER_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate
  }
  throw new Error(`Aucun navigateur Chromium trouvé parmi:\n${BROWSER_CANDIDATES.join('\n')}`)
}

function waitForHttpReady(url, timeoutMs = 15000) {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume()
        if (res.statusCode && res.statusCode < 500) resolve()
        else retry()
      })
      req.on('error', retry)
      req.setTimeout(1500, () => {
        req.destroy()
        retry()
      })
    }
    const retry = () => {
      if (Date.now() - start > timeoutMs) {
        reject(new Error(`Serveur preview injoignable sur ${url}`))
        return
      }
      setTimeout(attempt, 250)
    }
    attempt()
  })
}

function startPreviewServer() {
  const viteBin = path.join(FRONTEND_DIR, 'node_modules', 'vite', 'bin', 'vite.js')
  return spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
    { cwd: FRONTEND_DIR, stdio: ['ignore', 'pipe', 'pipe'] },
  )
}

const results = []
let hasFailure = false

function record(name, ok, detail = '') {
  results.push({ name, ok, detail })
  if (!ok) hasFailure = true
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ` — ${detail}` : ''}`)
}

async function waitSettle(page, ms = 260) {
  await page.waitForTimeout(ms)
}

/** Verifies a manual overlay is open ([role="dialog"]), then closes on Escape. */
async function checkOverlayEscape(page, name) {
  const dialog = page.locator('[role="dialog"]').last()
  const opened = await dialog.isVisible().catch(() => false)
  if (!opened) {
    record(name, false, 'dialog not visible after trigger')
    return false
  }
  await page.keyboard.press('Escape')
  await waitSettle(page, 220)
  const closed = !(await dialog.isVisible().catch(() => false))
  record(name, opened && closed, closed ? 'opened + closed on Escape' : 'still visible after Escape')
  return opened && closed
}

function parseClockSeconds(text) {
  const hms = text.match(/(\d{1,2}):(\d{2}):(\d{2})/)
  if (hms) return Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3])
  const ms = text.match(/(\d{1,2}):(\d{2})/)
  if (ms) return Number(ms[1]) * 60 + Number(ms[2])
  return null
}

async function run() {
  const t0 = Date.now()
  const browserPath = resolveBrowserPath()
  const server = startPreviewServer()
  let browser
  const consoleErrors = []
  const pageErrors = []

  try {
    await waitForHttpReady(CLASSIC_URL)
    browser = await chromium.launch({ executablePath: browserPath, headless: true })
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    })
    const page = await context.newPage()

    // Anchor demo on last Thursday 18:00 so WeekStrip always has a workout this week.
    const thursday = new Date()
    thursday.setDate(thursday.getDate() - ((thursday.getDay() - 4 + 7) % 7))
    thursday.setHours(18, 0, 0, 0)
    await page.clock.install({ time: thursday })

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => pageErrors.push(String(err)))

    // Pre-set classic UI variant before first load so uiVariant never redirects to /.
    await page.addInitScript(() => {
      if (!localStorage.getItem('sdf_lift_ui')) {
        localStorage.setItem('sdf_lift_ui', 'classic')
      }
    })

    await page.goto(CLASSIC_URL, { waitUntil: 'networkidle' })
    await page.evaluate(() => {
      localStorage.clear()
      localStorage.setItem('sdf_lift_ui', 'classic')
    })
    await page.reload({ waitUntil: 'networkidle' })
    await waitSettle(page, 400)

    // -----------------------------------------------------------------------
    // 1. DEMO ONBOARDING
    // -----------------------------------------------------------------------
    record(
      'Classic onboarding visible',
      await page.getByText('Bienvenue sur Motion').isVisible(),
      page.url(),
    )
    await page.getByRole('button', { name: /Voir la démo/i }).click()
    await waitSettle(page, 450)
    record(
      'Demo mode opens Home',
      await page.getByRole('navigation', { name: 'Navigation principale' }).isVisible(),
    )

    // -----------------------------------------------------------------------
    // 2. OVERLAY 1/10: Home WeekStrip ⋮ menu
    // -----------------------------------------------------------------------
    await page.getByRole('button', { name: 'Options de la séance' }).first().click()
    await waitSettle(page, 220)
    await checkOverlayEscape(page, 'Overlay 1/10: WeekStrip ⋮ menu closes on Escape')

    // -----------------------------------------------------------------------
    // 3. TRAINING LOG: Search + OVERLAY 2/10 (color breakdown popup)
    // -----------------------------------------------------------------------
    await page.getByRole('button', { name: /Journal/i }).first().click()
    await waitSettle(page, 350)

    const logSearch = page.locator('input[placeholder*="Rechercher"]').first()
    await logSearch.fill('Push')
    await waitSettle(page, 250)
    const filteredText = await page.locator('body').innerText()
    const searchHasPush = /Push/i.test(filteredText)
    await logSearch.fill('zzzz-introuvable-xyz')
    await waitSettle(page, 200)
    const hasResetBtn = await page.getByRole('button', { name: /Réinitialiser les filtres/i }).isVisible()
    if (hasResetBtn) {
      await page.getByRole('button', { name: /Réinitialiser les filtres/i }).click()
      await waitSettle(page, 250)
    } else {
      await logSearch.fill('')
      await waitSettle(page, 250)
    }
    record('Logbook search filters and resets', searchHasPush && hasResetBtn)

    await page.locator('button[aria-label^="Répartition couleurs"]').first().click()
    await waitSettle(page, 220)
    await checkOverlayEscape(page, 'Overlay 2/10: TrainingLog color popup closes on Escape')

    // Back to Home from Logbook
    await page.getByRole('button', { name: /Retour/i }).first().click()
    await waitSettle(page, 250)

    // -----------------------------------------------------------------------
    // 4. OVERLAY 3/10: Stats period dropdown
    // -----------------------------------------------------------------------
    await page.getByRole('button', { name: 'Statistiques' }).click()
    await waitSettle(page, 350)
    await page.locator('button[aria-expanded]').first().click()
    await waitSettle(page, 220)
    await checkOverlayEscape(page, 'Overlay 3/10: StatsView period menu closes on Escape')

    // -----------------------------------------------------------------------
    // 5. OVERLAYS 4 & 5/10: ProgramsView create menu + template ⋮ menu
    // -----------------------------------------------------------------------
    await page.getByRole('button', { name: 'Programmes' }).click()
    await waitSettle(page, 350)
    await page.getByRole('button', { name: /Créer/i }).first().click()
    await waitSettle(page, 220)
    await checkOverlayEscape(page, 'Overlay 4/10: ProgramsView create menu closes on Escape')

    await page.locator('button[aria-label^="Options pour "]').first().click()
    await waitSettle(page, 220)
    await checkOverlayEscape(page, 'Overlay 5/10: ProgramsView template ⋮ menu closes on Escape')

    // -----------------------------------------------------------------------
    // 6. PROFILE -> MY EXERCISES: scroll to load all 398 + OVERLAY 6/10
    // -----------------------------------------------------------------------
    await page.getByRole('button', { name: 'Profil' }).click()
    await waitSettle(page, 350)
    await page.getByRole('button', { name: /Mes exercices/i }).click()
    await waitSettle(page, 350)

    // Overlay 6/10: exercise ⋮ menu
    await page.locator('button[aria-label^="Options "]').first().click()
    await waitSettle(page, 220)
    await checkOverlayEscape(page, 'Overlay 6/10: MyExercises ⋮ menu closes on Escape')

    // Scroll until all 398 exercises are rendered
    let loadedCount = 0
    for (let step = 0; step < 30; step++) {
      loadedCount = await page.locator('button[aria-label^="Options "]').count()
      if (loadedCount >= 398) break
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await page.waitForTimeout(120)
    }
    record('MyExercises loads all 398 exercises on scroll', loadedCount >= 398, `loaded=${loadedCount}`)

    // -----------------------------------------------------------------------
    // 7. ACTIVE WORKOUT: start, pause/resume clock, overlays 7-10, check set, finish
    // -----------------------------------------------------------------------
    await page.getByRole('button', { name: 'Lancer une séance' }).click()
    await waitSettle(page, 350)
    // Start a template from the launcher so there are pre-filled exercises & sets
    await page.getByRole('button', { name: /Push/i }).first().click()
    await waitSettle(page, 450)

    const finishBtn = page.getByRole('button', { name: 'Terminer la séance' })
    await finishBtn.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {})
    record('Active workout started', await finishBtn.isVisible())

    // Helper to read the live session clock in the header (HH:MM:SS or MM:SS)
    const readClock = async () => {
      const clockText = await page.getByRole('button', { name: 'Réduire la séance' }).innerText()
      return parseClockSeconds(clockText)
    }

    const tStart = await readClock()
    await page.waitForTimeout(2100)
    const tRunning = await readClock()

    // Pause the workout clock
    const pauseBtn = page.getByRole('button', { name: 'Pause', exact: true })
    await pauseBtn.click()
    await waitSettle(page, 200)
    const tPaused1 = await readClock()
    await page.waitForTimeout(2100)
    const tPaused2 = await readClock()

    // Resume the workout clock
    const resumeBtn = page.getByRole('button', { name: 'Reprendre', exact: true })
    await resumeBtn.click()
    await waitSettle(page, 200)
    await page.waitForTimeout(2100)
    const tResumed = await readClock()

    const clockWorks =
      tStart !== null &&
      tRunning !== null &&
      tPaused1 !== null &&
      tPaused2 !== null &&
      tResumed !== null &&
      tRunning > tStart &&
      tPaused2 === tPaused1 &&
      tResumed > tPaused2
    record(
      'Workout clock runs, pauses, and resumes',
      clockWorks,
      `start=${tStart}s run=${tRunning}s paused=${tPaused1}s->${tPaused2}s resumed=${tResumed}s`,
    )

    // Overlay 7/10: Exercise ⋮ menu
    await page.getByRole('button', { name: 'Menu exercice' }).first().click()
    await waitSettle(page, 220)
    await checkOverlayEscape(page, 'Overlay 7/10: ActiveWorkout exercise ⋮ menu closes on Escape')

    // Overlay 8/10: Set ⋮ menu
    await page.getByRole('button', { name: 'Options de la série' }).first().click()
    await waitSettle(page, 220)
    await checkOverlayEscape(page, 'Overlay 8/10: ActiveWorkout set ⋮ menu closes on Escape')

    // Overlay 9/10: Cancel confirm dialog
    await page.getByRole('button', { name: 'Annuler la séance' }).first().click()
    await waitSettle(page, 220)
    await checkOverlayEscape(page, 'Overlay 9/10: ActiveWorkout cancel confirm closes on Escape')

    // Check first set
    const checkSetBtn = page.locator('button[aria-label^="Valider la série"]').first()
    await checkSetBtn.click()
    await waitSettle(page, 250)
    const setChecked = (await page.locator('button[aria-label^="Décocher la série"]').count()) >= 1
    record('Check a set marks it completed', setChecked)

    // Comment under a set, straight from its row
    await page.getByRole('button', { name: 'Commenter la série' }).first().click()
    await waitSettle(page, 220)
    await page.getByPlaceholder(/Pause en bas/).fill('Tempo lent')
    await page.getByRole('switch', { name: 'Garder pour les prochaines séances' }).click()
    await page.getByRole('button', { name: 'Copier partout' }).click()
    await waitSettle(page, 220)
    const copied = await page.locator('[data-set-note]').count()
    await page.keyboard.press('Escape')
    await waitSettle(page, 220)
    record(
      'Comment shows under its set, is copied to the others, and Escape closes the editor',
      copied > 1 && (await page.locator('[data-set-note]').first().innerText()) === 'Tempo lent' && (await page.getByRole('dialog').count()) === 0,
    )
    // Overlay 10/10: Unchecked sets prompt on Finish -> Escape closes it
    await finishBtn.click()
    await waitSettle(page, 250)
    await checkOverlayEscape(page, 'Overlay 10/10: ActiveWorkout unchecked sets dialog closes on Escape')

    // Finish the workout for real
    await finishBtn.click()
    await waitSettle(page, 250)
    const ignoreBtn = page.getByRole('button', { name: /Terminer sans les enregistrer/i })
    if (await ignoreBtn.isVisible().catch(() => false)) {
      await ignoreBtn.click()
      await waitSettle(page, 350)
    }
    const saveBtn = page.getByRole('button', { name: /Enregistrer la séance/i }).first()
    await saveBtn.click()
    await waitSettle(page, 450)
    const workoutFinished = !(await finishBtn.isVisible().catch(() => false))
    record('Finish and save workout', workoutFinished)

    // The kept comment comes back when the same workout is started again
    await page.getByRole('button', { name: 'Lancer une séance' }).click()
    await waitSettle(page, 350)
    await page.getByRole('button', { name: /Push/i }).first().click()
    await waitSettle(page, 450)
    const carried = await page.locator('[data-set-note]').allInnerTexts()
    record('Kept comment comes back in the next workout', carried.join() === 'Tempo lent', carried.join())

    // -----------------------------------------------------------------------
    // 8. ZERO CONSOLE / PAGE ERRORS
    // -----------------------------------------------------------------------
    record(
      'Zero console or page errors',
      consoleErrors.length === 0 && pageErrors.length === 0,
      consoleErrors.length || pageErrors.length
        ? `console=${consoleErrors.length} page=${pageErrors.length}`
        : 'clean',
    )
    if (consoleErrors.length) console.error('Console errors:', consoleErrors)
    if (pageErrors.length) console.error('Page errors:', pageErrors)
  } finally {
    if (browser) await browser.close()
    server.kill()
  }

  const elapsedSec = ((Date.now() - t0) / 1000).toFixed(1)
  const passed = results.filter((r) => r.ok).length
  console.log(`\nSummary: ${passed}/${results.length} passed in ${elapsedSec}s`)
  if (hasFailure) process.exit(1)
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
