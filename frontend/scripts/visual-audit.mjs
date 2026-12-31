import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = path.resolve(__dirname, '..')
const DEFAULT_OUT_DIR = path.join(FRONTEND_DIR, '.audit', 'visual')
const OUT_DIR = process.env.AUDIT_OUT_DIR || DEFAULT_OUT_DIR
const PORT = 4173
const BASE_URL = `http://127.0.0.1:${PORT}`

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
  throw new Error(
    `Aucun navigateur Chromium trouvé parmi:\n${BROWSER_CANDIDATES.join('\n')}`,
  )
}

function waitForHttpReady(url, timeoutMs = 15000) {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume()
        if (res.statusCode && res.statusCode < 500) {
          resolve()
        } else {
          retry()
        }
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
  const child = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
    {
      cwd: FRONTEND_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )
  return child
}

async function waitSettle(page, ms = 420) {
  await page.waitForTimeout(ms)
}

const results = []
let hasFailure = false

function recordCheck(name, ok, detail = '') {
  results.push({ name, ok, detail })
  if (!ok) hasFailure = true
  const badge = ok ? 'PASS' : 'FAIL'
  console.log(`[${badge}] ${name}${detail ? ` — ${detail}` : ''}`)
}

async function checkNoHorizontalOverflow(page, label, selector = null) {
  const info = await page.evaluate((sel) => {
    const el = sel ? document.querySelector(sel) : document.documentElement
    if (!el) return { found: false, scrollWidth: 0, clientWidth: 0 }
    return {
      found: true,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }
  }, selector)
  recordCheck(
    `No overflow (${label})`,
    info.found && info.scrollWidth <= info.clientWidth + 1,
    `scrollWidth=${info.scrollWidth}, clientWidth=${info.clientWidth}`,
  )
}

async function checkRechartsRendered(page, label) {
  const info = await page.evaluate(() => {
    const svgs = Array.from(document.querySelectorAll('svg.recharts-surface'))
    const boxes = svgs.map((svg) => {
      const r = svg.getBoundingClientRect()
      return { w: Math.round(r.width), h: Math.round(r.height) }
    })
    return {
      count: svgs.length,
      valid: boxes.some((b) => b.w > 200 && b.h > 100),
      boxes,
    }
  })
  recordCheck(
    `Recharts visible (${label})`,
    info.valid,
    `surfaces=${info.count} ${JSON.stringify(info.boxes)}`,
  )
}

async function runAudit() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const browserPath = resolveBrowserPath()
  console.log(`Using browser: ${browserPath}`)
  console.log(`Output dir: ${OUT_DIR}`)

  const previewProc = startPreviewServer()
  let browser = null

  try {
    await waitForHttpReady(BASE_URL)
    browser = await chromium.launch({
      executablePath: browserPath,
      headless: true,
      args: [
        '--disable-gpu',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--font-render-hinting=none',
      ],
    })

    // =========================================================
    // 1. MOBILE SUITE (393x852 @2x — iPhone 15 Pro viewport)
    // =========================================================
    const mobileContext = await browser.newContext({
      viewport: { width: 393, height: 852 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      colorScheme: 'dark',
      locale: 'fr-FR',
    })
    const page = await mobileContext.newPage()
    const mobileErrors = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') mobileErrors.push(`console.error: ${msg.text()}`)
    })
    page.on('pageerror', (err) => {
      mobileErrors.push(`pageerror: ${err.message}`)
    })

    await page.goto(BASE_URL, { waitUntil: 'networkidle' })
    await waitSettle(page, 650)

    // 00. Onboarding (first launch) -> explore the demo
    await checkNoHorizontalOverflow(page, '00-onboarding')
    await page.screenshot({ path: path.join(OUT_DIR, '00-onboarding.png') })
    await page.getByRole('button', { name: /Voir la démo/i }).click()
    await waitSettle(page, 650)

    // 01. Home Top (Material 3: the greeting header sits at the very top, inside the 16 px page margins)
    const heroBox = await page.locator('[data-home-hero="true"]').boundingBox()
    recordCheck(
      'Home hero flush top (Mobile)',
      Boolean(heroBox && heroBox.y <= 1 && heroBox.width >= 393 - 2 * 16 - 1),
      heroBox ? `y=${Math.round(heroBox.y)}, w=${Math.round(heroBox.width)}, h=${Math.round(heroBox.height)}` : 'not found',
    )
    const homeWidgetCount = await page.evaluate(() => {
      const heatmapVisible = document.body.innerText.includes('Carte musculaire')
      return { heatmapVisible }
    })
    recordCheck(
      'Home default hides muscle heatmap',
      !homeWidgetCount.heatmapVisible,
      `heatmapVisible=${homeWidgetCount.heatmapVisible}`,
    )
    await checkNoHorizontalOverflow(page, '01-home-top')
    await page.screenshot({ path: path.join(OUT_DIR, '01-home-top.png') })

    // 02. Home Scroll (check Overview Recharts & bottom padding)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await waitSettle(page, 500)
    await checkRechartsRendered(page, '02-home-scroll')
    const bottomClearance = await page.evaluate(() => {
      const main = document.querySelector('main')
      const nav = document.querySelector('nav[aria-label="Navigation principale"]')
      if (!main || !nav) return { ok: false, detail: 'missing main/nav' }
      const mainRect = main.getBoundingClientRect()
      const navRect = nav.getBoundingClientRect()
      return {
        ok: mainRect.bottom >= navRect.top,
        detail: `main.bottom=${Math.round(mainRect.bottom)}, nav.top=${Math.round(navRect.top)}`,
      }
    })
    recordCheck('Home bottom clearance', bottomClearance.ok, bottomClearance.detail)
    await page.screenshot({ path: path.join(OUT_DIR, '02-home-scroll.png') })

    // 03. Home Customize Drawer
    await page.evaluate(() => window.scrollTo(0, 0))
    await waitSettle(page, 250)
    await page.locator('button[aria-label="Personnaliser l\'accueil"]').click()
    await waitSettle(page, 450)
    await checkNoHorizontalOverflow(page, '03-home-customize-drawer')
    await page.screenshot({ path: path.join(OUT_DIR, '03-home-customize-drawer.png') })
    await page.keyboard.press('Escape')
    await waitSettle(page, 350)

    // 04. Workout Launcher Drawer (+)
    await page.locator('button[aria-label="Lancer une séance"]').click()
    await waitSettle(page, 500)
    await checkNoHorizontalOverflow(page, '04-launcher-drawer')
    await page.screenshot({ path: path.join(OUT_DIR, '04-launcher-drawer.png') })

    // 05. Active Workout (launch favorite template)
    await page.getByText('Push V3').first().click()
    await waitSettle(page, 500)
    const firstCheckBtn = page.locator('button[aria-label="Valider la série"]').first()
    if ((await firstCheckBtn.count()) > 0) {
      await firstCheckBtn.click()
      await waitSettle(page, 300)
    }
    await checkNoHorizontalOverflow(page, '05-active-workout')
    await page.screenshot({ path: path.join(OUT_DIR, '05-active-workout.png') })

    // 05d. Superset: link first two exercises via the exercise menu
    await page.locator('button[aria-label="Menu exercice"]').first().click()
    await page.getByRole('button', { name: /Créer un superset/i }).click()
    await waitSettle(page, 400)
    recordCheck(
      'Superset group label visible after linking',
      (await page.locator('[data-superset-group]').count()) === 1,
    )
    await checkNoHorizontalOverflow(page, '05d-active-superset')
    await page.screenshot({ path: path.join(OUT_DIR, '05d-active-superset.png') })
    await page.locator('button[aria-label="Menu exercice"]').first().click()
    await page.getByRole('button', { name: /Retirer du superset/i }).click()
    await waitSettle(page, 300)

    // 05e. Exercise ⋮ menu (bottom sheet) and its settings page
    await page.locator('button[aria-label="Menu exercice"]').first().click()
    await waitSettle(page, 500)
    recordCheck(
      'Exercise menu opens as a sheet with its settings entry',
      await page.getByRole('button', { name: /Réglages de l'exercice/i }).isVisible(),
    )
    await page.screenshot({ path: path.join(OUT_DIR, '05e-exercise-menu.png') })
    await page.getByRole('button', { name: /Réglages de l'exercice/i }).click()
    await waitSettle(page, 400)
    await page.screenshot({ path: path.join(OUT_DIR, '05f-exercise-settings.png') })
    await page.keyboard.press('Escape')
    await waitSettle(page, 500)
    // The closing sheet hides the page from getByRole until it is gone (longer on a busy computer).
    await page.getByRole('button', { name: 'Réordonner' }).first().waitFor({ timeout: 5000 }).catch(() => {})
    recordCheck(
      'Drag handles are always visible on exercise cards',
      (await page.getByRole('button', { name: 'Réordonner' }).count()) >= 2,
    )

    // 06. Active Workout Minimized (ActiveWorkoutBar above FloatingNavBar)
    await page.locator('button[aria-label="Réduire la séance"]').click()
    await waitSettle(page, 400)
    const barGeometry = await page.evaluate(() => {
      const nav = document.querySelector('nav[aria-label="Navigation principale"]')
      const bar = Array.from(document.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Push V3'),
      )
      if (!nav || !bar) return { ok: false, detail: 'nav or bar not found' }
      const navRect = nav.getBoundingClientRect()
      const barRect = bar.getBoundingClientRect()
      return {
        ok: barRect.bottom <= navRect.top + 2,
        detail: `bar.bottom=${Math.round(barRect.bottom)}, nav.top=${Math.round(navRect.top)}`,
      }
    })
    recordCheck('ActiveWorkoutBar clears FloatingNavBar', barGeometry.ok, barGeometry.detail)
    await page.screenshot({ path: path.join(OUT_DIR, '06-active-workout-minimized.png') })

    // 06b & 05b. Enable "Barre chrono / séance agrandie" in Settings and verify both states
    await page.locator('button[aria-label="Profil"]').click()
    await waitSettle(page, 300)
    await page.locator('button[aria-label="Paramètres globaux"]').click()
    await waitSettle(page, 350)
    const largeToggle = page.locator(
      'button[aria-label="Agrandir le compteur et la barre de séance active"]',
    )
    await largeToggle.scrollIntoViewIfNeeded()
    await largeToggle.click()
    await waitSettle(page, 250)
    await page.locator('button[aria-label="Accueil"]').click()
    await waitSettle(page, 350)
    const largeBarCheck = await page.evaluate(() => {
      const bar = document.querySelector('[data-active-workout-bar="minimized"]')
      if (!bar) return { ok: false, detail: 'minimized bar missing' }
      const r = bar.getBoundingClientRect()
      return {
        ok: bar.getAttribute('data-bar-size') === 'large' && r.height >= 56,
        detail: `size=${bar.getAttribute('data-bar-size')}, h=${Math.round(r.height)}px`,
      }
    })
    recordCheck('Large ActiveWorkoutBar (Home minimized)', largeBarCheck.ok, largeBarCheck.detail)
    await page.screenshot({ path: path.join(OUT_DIR, '06b-active-workout-minimized-large.png') })

    // Re-open active workout to verify large timer bar during training
    await page.getByText('Push V3').first().click()
    await waitSettle(page, 350)
    const largeOpenCheck = await page.evaluate(() => {
      const bar = document.querySelector('[data-active-workout-bar="open"]')
      if (!bar) return { ok: false, detail: 'open bar missing' }
      const r = bar.getBoundingClientRect()
      return {
        ok: bar.getAttribute('data-bar-size') === 'large' && r.height >= 56,
        detail: `size=${bar.getAttribute('data-bar-size')}, h=${Math.round(r.height)}px`,
      }
    })
    recordCheck('Large ActiveWorkoutBar (Active workout)', largeOpenCheck.ok, largeOpenCheck.detail)
    await page.screenshot({ path: path.join(OUT_DIR, '05b-active-workout-large-bar.png') })

    // 05c. Open Rest Timer Numpad Drawer from active workout bar
    await page.locator('button[aria-label="Régler le chronomètre de repos"]').click()
    await waitSettle(page, 450)
    const keypadVisible = await page.locator('[data-rest-keypad="true"]').isVisible()
    recordCheck('RestTimerKeypadDrawer opens cleanly', keypadVisible, `visible=${keypadVisible}`)
    await checkNoHorizontalOverflow(page, '05c-rest-timer-keypad')
    await page.screenshot({ path: path.join(OUT_DIR, '05c-rest-timer-keypad.png') })
    await page.locator('button[aria-label="Fermer le clavier chronomètre"]').click()
    await waitSettle(page, 350)

    // 05e. In-app keypad for weight / reps (replaces the phone keyboard)
    await page.getByRole('button', { name: 'Charge (kg)' }).first().click()
    await waitSettle(page, 400)
    const setKeypadVisible = await page.locator('[data-set-keypad]').isVisible()
    recordCheck('Set keypad opens on a weight field', setKeypadVisible, `visible=${setKeypadVisible}`)
    await checkNoHorizontalOverflow(page, '05e-set-keypad')
    await page.screenshot({ path: path.join(OUT_DIR, '05e-set-keypad.png') })
    await page.getByRole('button', { name: 'OK', exact: true }).click()
    await waitSettle(page, 400)

    // 05f. Finish page (start / end, comment, check-in sliders), then back to the workout
    await page.getByRole('button', { name: 'Terminer la séance' }).first().click()
    await waitSettle(page, 400)
    const completeAll = page.getByRole('button', { name: /^Valider .* et terminer$/ })
    if (await completeAll.isVisible()) await completeAll.click()
    await waitSettle(page, 500)
    const finishVisible = await page.locator('[data-finish-workout]').isVisible()
    recordCheck('Finish page opens from ✓', finishVisible, `visible=${finishVisible}`)
    await checkNoHorizontalOverflow(page, '05f-finish-page')
    await page.screenshot({ path: path.join(OUT_DIR, '05f-finish-page.png') })
    await page.getByRole('button', { name: 'Retour' }).first().click()
    await waitSettle(page, 400)
    // Abandon active workout so remaining screens show clean state
    await page.locator('button[aria-label="Annuler la séance"]').click()
    await waitSettle(page, 250)
    await page.getByRole('button', { name: 'Abandonner', exact: true }).click()
    await waitSettle(page, 350)

    // 07. Stats General
    await page.locator('button[aria-label="Statistiques"]').click()
    await waitSettle(page, 550)
    await checkNoHorizontalOverflow(page, '07-stats-general')
    await checkRechartsRendered(page, '07-stats-general')
    await page.screenshot({ path: path.join(OUT_DIR, '07-stats-general.png') })

    // 08. Stats Scroll (Muscle Heatmap & Averages)
    await page.evaluate(() => window.scrollTo(0, 620))
    await waitSettle(page, 450)
    await page.screenshot({ path: path.join(OUT_DIR, '08-stats-scroll.png') })

    // 09. Stats My Graphs (segmented tab inside StatsView)
    await page.evaluate(() => window.scrollTo(0, 0))
    await waitSettle(page, 250)
    await page.getByText('Mes graphiques').first().click()
    await waitSettle(page, 850)
    await checkNoHorizontalOverflow(page, '09-stats-my-graphs')
    await checkRechartsRendered(page, '09-stats-my-graphs')
    await page.screenshot({ path: path.join(OUT_DIR, '09-stats-my-graphs.png') })

    // 10. Programs / Workouts
    await page.locator('button[aria-label="Programmes"]').click()
    await waitSettle(page, 450)
    await checkNoHorizontalOverflow(page, '10-programs-workouts')
    await page.screenshot({ path: path.join(OUT_DIR, '10-programs-workouts.png') })

    // 10b. Workout preview (tap on a workout in Programs)
    await page.getByText('Push V3', { exact: true }).first().click()
    await waitSettle(page, 500)
    const previewVisible = await page.locator('[data-template-preview]').isVisible()
    recordCheck('Workout preview opens from Programs', previewVisible, `visible=${previewVisible}`)
    await checkNoHorizontalOverflow(page, '10b-workout-preview')
    await page.screenshot({ path: path.join(OUT_DIR, '10b-workout-preview.png') })
    await page.getByRole('button', { name: 'Retour' }).first().click()
    await waitSettle(page, 400)
    // 11. Workout Builder Drawer
    await page.getByRole('button', { name: 'Créer' }).first().click()
    await waitSettle(page, 250)
    await page.getByText('Nouvelle séance', { exact: true }).click()
    await waitSettle(page, 500)
    await checkNoHorizontalOverflow(page, '11-workout-builder')
    await page.screenshot({ path: path.join(OUT_DIR, '11-workout-builder.png') })
    await page.keyboard.press('Escape')
    await waitSettle(page, 350)

    // 12. Training Log
    await page.locator('button[aria-label="Accueil"]').click()
    await waitSettle(page, 350)
    await page.locator('button[aria-label="Ouvrir le journal d\'entraînement"]').click()
    await waitSettle(page, 450)
    await checkNoHorizontalOverflow(page, '12-training-log')
    await page.screenshot({ path: path.join(OUT_DIR, '12-training-log.png') })

    // 13. Workout Detail (click first workout card inside November)
    const firstWorkoutCard = page.locator('h3').first()
    await firstWorkoutCard.click()
    await waitSettle(page, 450)
    await checkNoHorizontalOverflow(page, '13-workout-detail')
    await page.screenshot({ path: path.join(OUT_DIR, '13-workout-detail.png') })

    // 13b. Edit mode of a saved workout, then save -> back on the detail (+ toast)
    await page.getByRole('button', { name: /^Modifier$/ }).first().click()
    await waitSettle(page, 500)
    await checkNoHorizontalOverflow(page, '13b-workout-edit-mode')
    await page.screenshot({ path: path.join(OUT_DIR, '13b-workout-edit-mode.png') })
    await page.locator('button[aria-label="Enregistrer les modifications"]').click()
    await waitSettle(page, 500)
    await checkNoHorizontalOverflow(page, '13c-workout-edit-finish')
    await page.screenshot({ path: path.join(OUT_DIR, '13c-workout-edit-finish.png') })
    await page.getByRole('button', { name: 'Enregistrer les modifications' }).click()
    await waitSettle(page, 500)
    await page.screenshot({ path: path.join(OUT_DIR, '13d-workout-after-edit.png') })

    // 14. Profile Root
    await page.locator('button[aria-label="Profil"]').click()
    await waitSettle(page, 450)
    await checkNoHorizontalOverflow(page, '14-profile-root')
    await page.screenshot({ path: path.join(OUT_DIR, '14-profile-root.png') })

    // 14b. Bodyweight drawer
    await page.getByText('Poids de corps').first().click()
    await waitSettle(page, 500)
    await checkNoHorizontalOverflow(page, '14b-bodyweight-drawer')
    await page.screenshot({ path: path.join(OUT_DIR, '14b-bodyweight-drawer.png') })
    await page.keyboard.press('Escape')
    await waitSettle(page, 400)

    // 15. My Exercises (Anatomical Filter Strip)
    await page.getByText('Mes exercices').first().click()
    await waitSettle(page, 500)
    await checkNoHorizontalOverflow(page, '15-my-exercises')
    await page.screenshot({ path: path.join(OUT_DIR, '15-my-exercises.png') })
    await page.locator('button[aria-label="Retour"]').first().click()
    await waitSettle(page, 300)

    // 16. Calculators Hub
    await page.getByText('Calculateurs').first().click()
    await waitSettle(page, 450)
    await checkNoHorizontalOverflow(page, '16-calculators-hub')
    await page.screenshot({ path: path.join(OUT_DIR, '16-calculators-hub.png') })
    await page.locator('button[aria-label="Retour"]').first().click()
    await waitSettle(page, 300)

    // 17. Settings & Warmup Ramp sub-page
    await page.locator('button[aria-label="Paramètres globaux"]').click()
    await waitSettle(page, 450)
    await checkNoHorizontalOverflow(page, '17-settings')
    await page.screenshot({ path: path.join(OUT_DIR, '17-settings.png') })

    await page.getByText("Rampe d'échauffement").first().click()
    await waitSettle(page, 400)
    await checkNoHorizontalOverflow(page, '17b-settings-warmup-ramp')
    await page.screenshot({ path: path.join(OUT_DIR, '17b-settings-warmup-ramp.png') })

    await page.locator('button[aria-label="Retour aux paramètres"]').click()
    await waitSettle(page, 300)
    await page.getByText('Chronomètre').first().click()
    await waitSettle(page, 400)
    await checkNoHorizontalOverflow(page, '17c-settings-timer')
    await page.screenshot({ path: path.join(OUT_DIR, '17c-settings-timer.png') })

    // 17d & 15b. Switch language to English (EN) and verify bilingual UI & 398-exercise catalog
    await page.locator('button[aria-label="Retour aux paramètres"]').click()
    await waitSettle(page, 300)
    await page.getByRole('tab', { name: 'EN', exact: true }).click()
    await waitSettle(page, 300)
    const settingsEnOk = await page.evaluate(() =>
      document.body.innerText.includes('Settings') &&
      document.body.innerText.includes('Language'),
    )
    recordCheck('English language switch (Settings)', settingsEnOk, `ok=${settingsEnOk}`)
    await page.locator('button[aria-label="Retour"], button[aria-label="Back"]').first().click()
    await waitSettle(page, 300)
    await page.getByText('My Exercises').first().click()
    await waitSettle(page, 450)
    const exercisesEnInfo = await page.evaluate(() => ({
      hasBenchPress: document.body.innerText.includes('Bench Press'),
      hasTotalCount: /39[0-9]\s+exercises/i.test(document.body.innerText),
    }))
    recordCheck(
      'English 398-exercise StrengthLog catalog',
      exercisesEnInfo.hasBenchPress && exercisesEnInfo.hasTotalCount,
      JSON.stringify(exercisesEnInfo),
    )
    await checkNoHorizontalOverflow(page, '15b-my-exercises-en')
    await page.screenshot({ path: path.join(OUT_DIR, '15b-my-exercises-en.png') })

    // Verify Home in English too
    await page.locator('button[aria-label="Accueil"], button[aria-label="Home"]').click()
    await waitSettle(page, 500)
    await page.screenshot({ path: path.join(OUT_DIR, '01b-home-en.png') })

    recordCheck(
      'Zero console/page errors (Mobile)',
      mobileErrors.length === 0,
      mobileErrors.length ? mobileErrors.join(' | ') : 'clean',
    )
    await mobileContext.close()

    // =========================================================
    // 1b. BLANK ACCOUNT SUITE (onboarding -> "Commencer")
    // =========================================================
    const blankContext = await browser.newContext({
      viewport: { width: 393, height: 852 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      colorScheme: 'dark',
      locale: 'fr-FR',
    })
    const blankPage = await blankContext.newPage()
    const blankErrors = []
    blankPage.on('console', (msg) => {
      if (msg.type() === 'error') blankErrors.push(`console.error: ${msg.text()}`)
    })
    blankPage.on('pageerror', (err) => blankErrors.push(`pageerror: ${err.message}`))
    await blankPage.goto(BASE_URL, { waitUntil: 'networkidle' })
    await waitSettle(blankPage, 500)
    await blankPage.getByRole('button', { name: /Commencer/ }).first().click()
    await waitSettle(blankPage, 650)
    const blankShots = [
      ['30-blank-home', null],
      ['31-blank-stats', 'Statistiques'],
      ['32-blank-programs', 'Programmes'],
      ['33-blank-profile', 'Profil'],
    ]
    for (const [name, tab] of blankShots) {
      if (tab) {
        await blankPage.locator(`button[aria-label="${tab}"]`).click()
        await waitSettle(blankPage, 500)
      }
      await checkNoHorizontalOverflow(blankPage, name)
      await blankPage.screenshot({ path: path.join(OUT_DIR, `${name}.png`) })
    }
    await blankPage.locator('button[aria-label="Accueil"], button[aria-label="Home"]').click()
    await waitSettle(blankPage, 350)
    await blankPage
      .locator('button[aria-label="Ouvrir le journal d\'entraînement"]')
      .click()
      .catch(() => {})
    await waitSettle(blankPage, 450)
    await blankPage.screenshot({ path: path.join(OUT_DIR, '34-blank-log.png') })
    recordCheck(
      'Zero console/page errors (Blank account)',
      blankErrors.length === 0,
      blankErrors.length ? blankErrors.join(' | ') : 'clean',
    )
    await blankContext.close()

    // =========================================================
    // 2. DESKTOP PC PHONE FRAME SUITE (1440x900)
    // =========================================================
    const desktopContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      colorScheme: 'dark',
      locale: 'fr-FR',
    })
    const desktopPage = await desktopContext.newPage()
    const desktopErrors = []
    desktopPage.on('console', (msg) => {
      if (msg.type() === 'error') desktopErrors.push(`console.error: ${msg.text()}`)
    })
    desktopPage.on('pageerror', (err) => {
      desktopErrors.push(`pageerror: ${err.message}`)
    })

    await desktopPage.goto(BASE_URL, { waitUntil: 'networkidle' })
    await waitSettle(desktopPage, 650)
    await desktopPage.getByRole('button', { name: /Voir la démo/i }).click()
    await waitSettle(desktopPage, 650)

    const pcGeometry = await desktopPage.evaluate(() => {
      const frame = document.querySelector('[data-phone-frame="true"]')
      const statusBar = document.querySelector('[data-phone-status-bar="true"]')
      const scrollEl = document.querySelector('[data-phone-scroll="true"]')
      const hero = document.querySelector('[data-home-hero="true"]')
      if (!frame || !statusBar || !scrollEl || !hero) {
        return { ok: false, detail: 'missing phone frame/statusBar/scroll/hero' }
      }
      const statusRect = statusBar.getBoundingClientRect()
      const heroRect = hero.getBoundingClientRect()
      const gap = Math.abs(heroRect.top - statusRect.bottom)
      return {
        ok: gap <= 2 && scrollEl.scrollWidth <= scrollEl.clientWidth + 1,
        detail: `gap=${Math.round(gap)}px, scroll.scrollWidth=${scrollEl.scrollWidth}/${scrollEl.clientWidth}`,
      }
    })
    recordCheck('Desktop PC phone frame & hero bleed', pcGeometry.ok, pcGeometry.detail)
    await desktopPage.screenshot({
      path: path.join(OUT_DIR, '18-desktop-pc-frame.png'),
    })

    // 19. Desktop Drawer Containment inside Phone Frame
    await desktopPage.locator('button[aria-label="Lancer une séance"]').click()
    await waitSettle(desktopPage, 500)
    const drawerBounds = await desktopPage.evaluate(() => {
      const frame = document.querySelector('[data-phone-frame="true"]')
      const dialog = document.querySelector('[role="dialog"]')
      if (!frame || !dialog) return { ok: false, detail: 'missing frame/dialog' }
      const f = frame.getBoundingClientRect()
      const d = dialog.getBoundingClientRect()
      return {
        ok: d.top >= f.top + 38 && d.left >= f.left - 2 && d.right <= f.right + 2,
        detail: `drawer.top=${Math.round(d.top)} (frame.top+38=${Math.round(f.top + 38)}), left=${Math.round(d.left)}/${Math.round(f.left)}, right=${Math.round(d.right)}/${Math.round(f.right)}`,
      }
    })
    recordCheck('Desktop drawer stays inside phone bezel', drawerBounds.ok, drawerBounds.detail)
    await desktopPage.screenshot({
      path: path.join(OUT_DIR, '19-desktop-pc-drawer.png'),
    })

    recordCheck(
      'Zero console/page errors (Desktop)',
      desktopErrors.length === 0,
      desktopErrors.length ? desktopErrors.join(' | ') : 'clean',
    )
    await desktopContext.close()
  } finally {
    if (browser) await browser.close()
    previewProc.kill()
  }

  const passed = results.filter((r) => r.ok).length
  console.log(`\nSummary: ${passed}/${results.length} checks passed.`)
  if (hasFailure) {
    process.exit(1)
  }
}

runAudit().catch((err) => {
  console.error('Visual audit fatal error:', err)
  process.exit(1)
})
