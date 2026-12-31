import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = path.resolve(__dirname, '..')
const PORT = 4174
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
  return spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
    {
      cwd: FRONTEND_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )
}

const results = []
let hasFailure = false

function record(name, ok, detail = '') {
  results.push({ name, ok, detail })
  if (!ok) hasFailure = true
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ` — ${detail}` : ''}`)
}

async function waitSettle(page, ms = 320) {
  await page.waitForTimeout(ms)
}

const consoleErrors = []
const pageErrors = []

/** Opens the app in its own context (own storage), so the flows below can run at the same time. */
async function openApp(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  const page = await context.newPage()
  // The demo is rebuilt around "today". On a Monday the home week strip has no
  // workout yet (its ⋮ menu is tested below), so the test runs on the last
  // Thursday, 18:00 (time keeps flowing from there).
  const thursday = new Date()
  thursday.setDate(thursday.getDate() - ((thursday.getDay() - 4 + 7) % 7))
  thursday.setHours(18, 0, 0, 0)
  await page.clock.install({ time: thursday })

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => pageErrors.push(String(err)))

  await page.goto(BASE_URL, { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await waitSettle(page, 450)

  return page
}

/** Home, launcher, settings, active workout, then editing and erasing the saved data. */
async function workoutFlow(browser) {
  const page = await openApp(browser)

  // -----------------------------------------------------------------------
  // 0. ONBOARDING: first launch shows the welcome screen -> explore the demo
  // -----------------------------------------------------------------------
  record(
    'First launch shows onboarding',
    await page.getByText('Bienvenue sur Motion').isVisible(),
  )
  await page.reload({ waitUntil: 'networkidle' })
  await waitSettle(page, 450)
  record(
    'Onboarding comes back when the app was closed before choosing',
    await page.getByText('Bienvenue sur Motion').isVisible(),
  )
  await page.locator('input[autocomplete="given-name"]').fill('Matt')
  await page.getByRole('button', { name: /Voir la démo/i }).click()
  await waitSettle(page, 500)
  record(
    'Onboarding demo -> Home greets by name',
    await page.getByText('Salut Matt').isVisible(),
  )

  // -----------------------------------------------------------------------
  // 1. HOME: WeekStrip ⋮ contextual menu + Share drawer + Home Customize
  // -----------------------------------------------------------------------
  const weekMenuBtn = page.getByRole('button', { name: 'Options de la séance' })
  await weekMenuBtn.click()
  await waitSettle(page, 250)

  const hasMenuItems =
    (await page.getByRole('button', { name: 'Voir le détail' }).isVisible()) &&
    (await page.getByRole('button', { name: 'Refaire cette séance' }).isVisible()) &&
    (await page.getByRole('button', { name: 'Partager le résumé' }).isVisible()) &&
    (await page.getByRole('button', { name: 'Supprimer du journal' }).isVisible())
  record('Home WeekStrip ⋮ contextual menu renders all 4 actions', hasMenuItems)

  await page.getByRole('button', { name: 'Partager le résumé' }).click()
  await waitSettle(page, 350)
  const shareVisible = await page.getByRole('heading', { name: 'Partager le résumé' }).isVisible()
  record('Home WeekStrip ⋮ Share drawer opens', shareVisible)
  await page.keyboard.press('Escape')
  await waitSettle(page, 300)

  // Customize Home widgets
  await page.getByRole('button', { name: "Personnaliser l'accueil" }).click()
  await waitSettle(page, 350)
  const customizeOpen = await page.getByText("Widgets de l'accueil").isVisible()
  record('Home customize widgets drawer opens', customizeOpen)
  await page.getByRole('button', { name: 'Valider' }).click()
  await waitSettle(page, 300)

  // Monthly dot calendar: tap a whole week row -> week summary (workouts only)
  // Pick a week that contains at least one trained day (white dot)
  await page.locator('[data-week-key]:has(span.bg-primary)').last().click()
  await waitSettle(page, 350)
  const weekSummaryVisible = await page.getByText(/^Semaine du /).first().isVisible()
  const weekSummaryRows = await page
    .getByRole('button', { name: 'Fermer le résumé' })
    .locator('xpath=ancestor::div[@data-week-summary][1]')
    .locator('button')
    .count()
  record(
    'Monthly calendar: tapping a week opens its summary',
    weekSummaryVisible && weekSummaryRows > 3,
    `buttons=${weekSummaryRows}`,
  )
  await page.getByRole('button', { name: 'Fermer le résumé' }).click()
  await waitSettle(page, 300)

  // -----------------------------------------------------------------------
  // 2. LAUNCHER: Quick Program preview + Follow program -> ProgramsView + Edit
  // -----------------------------------------------------------------------
  await page.getByRole('button', { name: 'Lancer une séance' }).click()
  await waitSettle(page, 350)
  await page.getByRole('button', { name: /Full Body Essentiel/i }).click()
  await waitSettle(page, 300)

  const followBtn = page.getByRole('button', { name: /Suivre ce programme/i })
  record('Launcher Quick Program preview opens with Follow CTA', await followBtn.isVisible())
  await followBtn.click()
  await waitSettle(page, 400)

  const progCountVisible = await page.getByText(/^Programmes\s*\(?1\)?$/i).isVisible()
  record('Following Quick Program adds folder in ProgramsView (1)', progCountVisible)

  // Open folder & test newly added Edit Program action
  await page.getByRole('button', { name: /Full Body Essentiel/i }).first().click()
  await waitSettle(page, 350)
  const editProgBtn = page.getByRole('button', { name: 'Modifier le programme' })
  record('Opened Program folder exposes Edit button', await editProgBtn.isVisible())
  await editProgBtn.click()
  await waitSettle(page, 350)
  const nameInput = page.locator('input[placeholder*="Nom du programme"]')
  await nameInput.fill('Full Body Essentiel Pro')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await waitSettle(page, 350)
  record(
    'Program folder edited & persisted',
    await page.getByText('Full Body Essentiel Pro').first().isVisible(),
  )

  // -----------------------------------------------------------------------
  // 3. SETTINGS: Warm-up Ramp preset + Timer per-exercise rest (bilingual search) + XL bar
  // -----------------------------------------------------------------------
  await page.getByRole('button', { name: 'Profil' }).click()
  await waitSettle(page, 300)
  await page.getByRole('button', { name: /Paramètres/i }).click()
  await waitSettle(page, 300)

  // Warm-up ramp config -> switch from default 3 steps to Force (4)
  await page.getByRole('button', { name: /Rampe d'échauffement/i }).click()
  await waitSettle(page, 300)
  await page.getByRole('button', { name: /Force \(4\)/i }).click()
  await waitSettle(page, 250)
  const rampPreviewVisible = await page.getByText(/90\s?%/).first().isVisible()
  record('Warm-up auto ramp preset (Force 4 steps) configurable in Settings', rampPreviewVisible)
  await page.getByRole('button', { name: 'Retour aux paramètres' }).click()
  await waitSettle(page, 250)

  // Timer settings: add per-exercise rest via bilingual search + numpad
  await page.getByRole('button', { name: /Chronomètre/i }).click()
  await waitSettle(page, 300)
  await page.getByRole('button', { name: /Ajouter un exercice/i }).click()
  await waitSettle(page, 300)
  const restSearchInput = page.locator('input[placeholder*="Rechercher un exercice"]')
  await restSearchInput.fill('Barbell Bench Press')
  await waitSettle(page, 250)
  const benchMatch = page.getByRole('button', { name: /Développé couché barre/i }).first()
  record('Timer per-exercise rest picker supports bilingual search (EN->FR)', await benchMatch.isVisible())
  await benchMatch.click()
  await waitSettle(page, 300)
  // Enter 02:00 on numpad (2, 0, 0, confirm)
  await page.getByRole('button', { name: '2', exact: true }).click()
  await page.getByRole('button', { name: '0', exact: true }).click()
  await page.getByRole('button', { name: '0', exact: true }).click()
  await page.getByRole('button', { name: /Valider la durée/i }).click()
  await waitSettle(page, 300)
  record(
    'Per-exercise rest time saved (02:00)',
    await page.getByText('02:00').first().isVisible(),
  )

  // Enable XL active workout bar
  const xlSwitch = page.getByRole('switch', { name: /Agrandir le compteur et la barre de séance active/i })
  await xlSwitch.click()
  await waitSettle(page, 200)
  record(
    'XL active workout bar toggle activates',
    (await xlSwitch.getAttribute('aria-checked')) === 'true',
  )

  // -----------------------------------------------------------------------
  // 4. ACTIVE WORKOUT: Warmup auto ramp + Set check + Rest Timer Keypad + ⚙ deep-link + Finish
  // -----------------------------------------------------------------------
  await page.getByRole('button', { name: 'Lancer une séance' }).click()
  await waitSettle(page, 350)
  await page.getByRole('button', { name: /Push V3/i }).first().click()
  await waitSettle(page, 400)

  // Click "+ Rampe auto" on first exercise (Bench Press)
  const rampBtn = page.getByRole('button', { name: /\+ Rampe auto/i }).first()
  await rampBtn.click()
  await waitSettle(page, 300)
  const warmupBadges = await page
    .getByRole('button', { name: 'Valider la série', exact: true })
    .filter({ hasText: /^W$/ })
    .count()
  record(
    'Active Workout "+ Rampe auto" inserts 4 warmup sets matching Settings Force (4) preset',
    warmupBadges === 4,
    `warmupBadges=${warmupBadges}`,
  )

  // Superset: link with next exercise, group appears; unlink removes it
  await page.getByRole('button', { name: 'Menu exercice' }).first().click()
  await page.getByRole('button', { name: /Créer un superset/i }).click()
  await waitSettle(page, 300)
  const groupLinked = (await page.locator('[data-superset-group]').count()) === 1
  await page.getByRole('button', { name: 'Menu exercice' }).first().click()
  await page.getByRole('button', { name: /Retirer du superset/i }).click()
  await waitSettle(page, 300)
  record(
    'Superset can be created and removed from the exercise menu',
    groupLinked && (await page.locator('[data-superset-group]').count()) === 0,
  )
  // Same exercise twice (raises, triceps, raises): the second one is its own card
  {
    const cards = page.locator('[id^="ex-card-"]')
    const cardsBefore = await cards.count()
    const firstName = ((await cards.first().locator('p').first().textContent()) || '').trim()
    const firstSetsBefore = await cards.first().locator('[data-haptic-category="setCheck"]').count()
    await page.getByRole('button', { name: 'Ajouter un exercice', exact: true }).click()
    await waitSettle(page, 350)
    await page.locator('input[placeholder="Rechercher…"]').fill(firstName)
    await waitSettle(page, 250)
    await page.getByRole('button', { name: new RegExp(`^${firstName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) }).first().click()
    await waitSettle(page, 400)
    const cardsAfter = await cards.count()
    await cards.last().getByRole('button', { name: /^Série$/ }).click()
    await waitSettle(page, 250)
    const firstSetsAfter = await cards.first().locator('[data-haptic-category="setCheck"]').count()
    const lastName = ((await cards.last().locator('p').first().textContent()) || '').trim()
    await cards.last().getByRole('button', { name: 'Menu exercice' }).click()
    await page.getByRole('button', { name: /Supprimer l'exercice/i }).click()
    await waitSettle(page, 350)
    record(
      'The same exercise can be added twice to a workout, each card on its own',
      cardsAfter === cardsBefore + 1 && lastName === firstName && firstSetsAfter === firstSetsBefore && (await cards.count()) === cardsBefore,
      `cards ${cardsBefore}->${cardsAfter} name="${firstName}"/"${lastName}" firstSets ${firstSetsBefore}->${firstSetsAfter}`,
    )
  }
  // In-app keypad: first key replaces the value, comma, backspace, step chips, OK closes
  const weightField = page.getByRole('button', { name: 'Charge (kg)' }).first()
  const weightBefore = ((await weightField.textContent()) || '').trim()
  const keypadKey = (k) => page.locator('[data-set-keypad] button', { hasText: new RegExp(`^${k}$`) }).first()
  await weightField.click()
  await waitSettle(page, 300)
  const keypadOpen = await page.locator('[data-set-keypad]').isVisible()
  for (const k of ['7', '5']) await keypadKey(k).click()
  const typedValue = ((await weightField.textContent()) || '').trim()
  await page.getByRole('button', { name: 'Effacer' }).click()
  await page.getByRole('button', { name: 'Effacer' }).click()
  for (const k of ['6', '2']) await keypadKey(k).click()
  await page.getByRole('button', { name: 'Virgule' }).click()
  await keypadKey('5').click()
  const commaValue = ((await weightField.textContent()) || '').trim()
  await page.getByRole('button', { name: /^Ajouter .* kg$/ }).click()
  const steppedValue = ((await weightField.textContent()) || '').trim()
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  const keypadClosed = await page
    .locator('[data-set-keypad]')
    .waitFor({ state: 'detached', timeout: 3000 })
    .then(() => true, () => false)
  record(
    'In-app keypad types weights (replace, backspace, comma, +step) and closes with OK',
    keypadOpen && typedValue === '75' && commaValue === '62,5' && steppedValue === '65' && keypadClosed,
    `open=${keypadOpen} typed="${typedValue}" comma="${commaValue}" stepped="${steppedValue}" closed=${keypadClosed}`,
  )
  // Put the original weight back
  await weightField.click()
  await waitSettle(page, 200)
  for (const ch of weightBefore.replace(/\s|kg/g, '')) {
    if (ch === ',') await page.getByRole('button', { name: 'Virgule' }).click()
    else if (/\d/.test(ch)) await keypadKey(ch).click()
  }
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await waitSettle(page, 300)
  // Check first set -> auto-starts rest timer
  const firstCheckBtn = page.getByRole('button', { name: /Valider la série/i }).first()
  await firstCheckBtn.click()
  await waitSettle(page, 350)
  const restPill = page.getByRole('button', { name: 'Régler le chronomètre de repos' })
  const timerTextAfterCheck = ((await restPill.textContent()) || '').trim()
  record(
    'Checking set auto-starts rest timer (using per-exercise 02:00 override!)',
    /^01:5\d|02:00$/.test(timerTextAfterCheck),
    `timer=${timerTextAfterCheck}`,
  )

  // Open RestTimerKeypadDrawer, enter 2-3-0 -> 02:30
  await restPill.click()
  await waitSettle(page, 300)
  await page.getByRole('button', { name: '2', exact: true }).click()
  await page.getByRole('button', { name: '3', exact: true }).click()
  await page.getByRole('button', { name: '0', exact: true }).click()
  await page.getByRole('button', { name: /Valider la durée/i }).click()
  await waitSettle(page, 350)
  const timerAfterKeypad = ((await restPill.textContent()) || '').trim()
  record(
    'RestTimerKeypadDrawer sets custom 02:30 duration',
    /^02:(2\d|30)$/.test(timerAfterKeypad),
    `timer=${timerAfterKeypad}`,
  )

  // Slow typing while the countdown runs: each tick used to erase the typed digits.
  await restPill.click()
  await waitSettle(page, 600)
  for (const digit of ['1', '4', '5']) {
    await page.getByRole('button', { name: digit, exact: true }).click()
    await page.waitForTimeout(1100)
  }
  await page.getByRole('button', { name: /Valider la durée/i }).click()
  await waitSettle(page, 350)
  const timerAfterSlowTyping = ((await restPill.textContent()) || '').trim()
  record(
    'Keypad keeps digits typed slowly while the timer runs (01:45)',
    /^01:(3\d|4[0-5])$/.test(timerAfterSlowTyping),
    `timer=${timerAfterSlowTyping}`,
  )

  // Running rest: the keypad shows where it started from, and can skip it
  await restPill.click()
  await waitSettle(page, 400)
  const startedFrom = ((await page.locator('[data-rest-started-from]').textContent()) || '').trim()
  await page.getByRole('button', { name: 'Passer le repos' }).click()
  await waitSettle(page, 400)
  const restStateAfterSkip = await page.locator('[data-active-workout-bar]').getAttribute('data-rest-state')
  record(
    'Rest keypad shows the starting time of a running rest and skips it',
    /^Lancé sur 01:45 · reste 01:[0-4]\d$/.test(startedFrom) && restStateAfterSkip === 'idle',
    `caption="${startedFrom}" state=${restStateAfterSkip}`,
  )

  // Tap timer again -> click ⚙ deep-link into Timer Settings
  await restPill.click()
  await waitSettle(page, 300)
  await page.getByRole('button', { name: /Paramètres du chronomètre/i }).click()
  await waitSettle(page, 350)
  const landedOnTimerSettings = await page
    .getByRole('heading', { name: 'Chronomètre', exact: true })
    .isVisible()
  record('Keypad ⚙ button deep-links straight into Timer Settings', landedOnTimerSettings)

  // Return to active workout via bottom bar and finish workout
  const activeBarReturn = page.getByRole('button', { name: /Push V3/i }).first()
  await activeBarReturn.click()
  await waitSettle(page, 350)

  // Comment under a done set: button on the row, then a tap on the comment edits it
  const doneSet = page.locator('[id^="ex-card-"] div').filter({ has: page.getByRole('button', { name: 'Décocher la série' }) }).last()
  await doneSet.getByRole('button', { name: 'Commenter la série' }).click()
  await waitSettle(page, 450)
  await page.getByRole('textbox', { name: 'Commentaire sur la série' }).fill('Tempo lent')
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await waitSettle(page, 450)
  await page.locator('[data-set-note]').click()
  await waitSettle(page, 450)
  const noteReopened = await page.getByRole('textbox', { name: 'Commentaire sur la série' }).inputValue()
  await page.getByRole('switch', { name: 'Garder pour les prochaines séances' }).click()
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await waitSettle(page, 450)
  const logsBefore = await page.evaluate(() => {
    const raw = localStorage.getItem('sdf_lift_app_state_v2')
    return raw ? JSON.parse(raw).logs.length : 0
  })
  await page.getByRole('button', { name: 'Terminer la séance' }).click()
  await waitSettle(page, 350)
  // Filled-in but unchecked sets: the app asks whether to complete or drop them.
  const skipUnchecked = page.getByRole('button', { name: 'Terminer sans les enregistrer' })
  const uncheckedPrompt = await skipUnchecked.isVisible()
  record(
    'Finishing with unchecked sets asks to complete or skip them',
    uncheckedPrompt &&
      (await page.getByRole('button', { name: /^Valider (la série|les \d+ séries) et terminer$/ }).isVisible()),
  )
  if (uncheckedPrompt) {
    await skipUnchecked.click()
    await waitSettle(page, 350)
  }
  // Finish page: start / end, comment and check-in sliders (only moved ones are saved)
  const finishPage = page.locator('[data-finish-workout]')
  const finishPageShown = await finishPage.isVisible()
  const durationShown = ((await page.locator('[data-finish-duration]').textContent()) || '').trim()
  await page.locator('[data-finish-workout] textarea').fill('Bonne séance test')
  await page.getByRole('slider', { name: 'Ressenti' }).focus()
  await page.keyboard.press('ArrowRight')
  await page.getByRole('button', { name: 'Enregistrer la séance', exact: true }).click()
  await waitSettle(page, 400)
  const savedLog = await page.evaluate(() => JSON.parse(localStorage.getItem('sdf_lift_app_state_v2')).logs[0])
  const savedSetNotes = savedLog?.entries.flatMap((e) => e.sets.map((x) => x.note).filter(Boolean))
  record(
    'Comment added under a set is editable and saved with the workout',
    noteReopened === 'Tempo lent' && savedSetNotes?.join() === 'Tempo lent',
    `reopened="${noteReopened}" saved=${savedSetNotes}`,
  )
  record(
    'Comment to keep is saved as such',
    savedLog?.entries.some((e) => e.sets.some((x) => x.note === 'Tempo lent' && x.noteKept === true)) ?? false,
  )
  record(
    'Finish page saves the comment and only the sliders that were moved',
    finishPageShown &&
      /min|h/.test(durationShown) &&
      savedLog?.notes === 'Bonne séance test' &&
      savedLog?.checkIn?.feeling === 51 &&
      savedLog?.checkIn?.sleep === undefined,
    `page=${finishPageShown} duration="${durationShown}" notes="${savedLog?.notes}" checkIn=${JSON.stringify(savedLog?.checkIn)}`,
  )
  const logsAfter = await page.evaluate(() => {
    const raw = localStorage.getItem('sdf_lift_app_state_v2')
    return raw ? JSON.parse(raw).logs.length : 0
  })
  record(
    'Finishing Active Workout persists new entry in Training Log',
    logsAfter === logsBefore + 1,
    `logs ${logsBefore} -> ${logsAfter}`,
  )

  // Programs: tapping a workout opens its preview (muscles, counts, start button), not the workout
  await page.getByRole('button', { name: /^Programmes$/ }).last().click()
  await waitSettle(page, 400)
  await page.getByText('Push V3', { exact: true }).first().click()
  await waitSettle(page, 400)
  const preview = page.locator('[data-template-preview]')
  const previewOk =
    (await preview.isVisible()) &&
    (await preview.locator('svg').count()) >= 2 &&
    (await page.getByRole('button', { name: 'Démarrer la séance' }).isVisible())
  const noSessionStarted = await page.evaluate(() => !JSON.parse(localStorage.getItem('sdf_lift_app_state_v2')).activeSession)
  record('Tapping a workout in Programs opens its preview without starting it', previewOk && noSessionStarted)
  await page.getByRole('button', { name: 'Retour' }).first().click()
  await waitSettle(page, 300)
  // -----------------------------------------------------------------------
  // 7. STEP 2: edit a saved workout, undo delete, erase all -> blank account
  // -----------------------------------------------------------------------
  const readLogs = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('sdf_lift_app_state_v2')).logs)

  await page.getByRole('button', { name: /^(Accueil|Home)$/ }).click()
  await waitSettle(page, 300)
  await page.getByRole('button', { name: "Ouvrir le journal d'entraînement" }).click()
  await waitSettle(page, 400)
  await page.locator('h3').first().click()
  await waitSettle(page, 400)
  record('Workout detail shows the comment from the finish page', (await page.locator('[data-workout-notes]').textContent())?.includes('Bonne séance test') ?? false)
  const logsBeforeEdit = await readLogs()
  await page.getByRole('button', { name: 'Modifier', exact: true }).click()
  await waitSettle(page, 400)
  // ✓ opens the finish page: start / end define the new duration (10:00 → 11:17 = 77 min)
  await page.getByRole('button', { name: 'Enregistrer les modifications' }).click()
  await waitSettle(page, 400)
  const editFinishShown = await page.locator('[data-finish-workout]').isVisible()
  record('Edit mode opens the finish page with start / end fields', editFinishShown && (await page.getByRole('button', { name: /^Fin :/ }).isVisible()))
  // Themed picker: same day kept, hour / minute wheels, OK applies
  const pickTime = async (field, hour, minute) => {
    await page.getByRole('button', { name: new RegExp(`^${field} :`) }).click()
    await waitSettle(page, 500)
    // Wheels accept typed digits (desktop); drag / fling is covered by the touch UI.
    await page.getByRole('listbox', { name: 'Heures' }).focus()
    await page.keyboard.type(hour)
    await page.getByRole('listbox', { name: 'Minutes' }).focus()
    await page.keyboard.type(minute)
    await waitSettle(page, 700)
    await page.getByRole('button', { name: 'OK', exact: true }).click()
    await waitSettle(page, 400)
  }
  await pickTime('Début', '10', '00')
  await pickTime('Fin', '11', '17')
  await page.getByRole('button', { name: 'Enregistrer les modifications' }).click()
  await waitSettle(page, 400)
  const logsAfterEdit = await readLogs()
  record(
    'Editing replaces the workout in place (same count, new duration)',
    logsAfterEdit.length === logsBeforeEdit.length &&
      logsAfterEdit.some((l) => l.durationMinutes === 77),
    `count ${logsBeforeEdit.length} -> ${logsAfterEdit.length}`,
  )

  await page.getByRole('button', { name: 'Supprimer la séance' }).click()
  await waitSettle(page, 300)
  await page.getByRole('button', { name: 'Annuler', exact: true }).click()
  await waitSettle(page, 300)
  record(
    'Deleting a workout can be undone from the toast',
    (await readLogs()).length === logsBeforeEdit.length,
  )

  await page.getByRole('button', { name: /^(Profil|Profile)$/ }).click()
  await waitSettle(page, 350)
  const eraseBtn = page.getByRole('button', { name: 'Tout effacer', exact: true })
  await eraseBtn.click()
  await page.getByRole('button', { name: 'Tout effacer ?', exact: true }).click()
  await waitSettle(page, 400)
  record('Erase all returns to onboarding', await page.getByText('Bienvenue sur Motion').isVisible())
  await page.getByRole('button', { name: /^Commencer/ }).click()
  await waitSettle(page, 400)
  record(
    'Blank account shows first-workout card and no logs',
    (await page.getByText('Prêt pour ta première séance ?').isVisible()) &&
      (await readLogs()).length === 0,
  )
  await page.context().close()
}

/** Exercise catalog, languages, calculators and statistics, on a fresh demo account. */
async function browseFlow(browser) {
  const page = await openApp(browser)
  await page.locator('input[autocomplete="given-name"]').fill('Matt')
  await page.getByRole('button', { name: /Voir la démo/i }).click()
  await waitSettle(page, 500)

  // -----------------------------------------------------------------------
  // 5. 398-EXERCISE CATALOG + BILINGUAL SEARCH + CUSTOM EXERCISE + FR/EN SWITCH
  // -----------------------------------------------------------------------
  await page.getByRole('button', { name: 'Profil' }).click()
  await waitSettle(page, 300)
  await page.getByRole('button', { name: /Mes exercices/i }).click()
  await waitSettle(page, 350)

  const catalogText = await page.locator('main').innerText()
  const has398 = catalogText.includes('398')
  record('398 StrengthLog exercises loaded in My Exercises', has398)

  // The list is drawn a part at a time: every exercise must still be reachable by scrolling.
  const exRows = page.locator('main').getByRole('button', { name: /^Options / })
  const rowsAtFirst = await exRows.count()
  for (let i = 0; i < 40 && (await page.locator('[data-list-sentinel]').count()) > 0; i += 1) {
    await exRows.last().scrollIntoViewIfNeeded()
    await waitSettle(page, 100)
  }
  const rowsScrolled = await exRows.count()
  record(
    'Long exercise list is drawn progressively and completes on scroll',
    rowsAtFirst < 398 && rowsScrolled === 398,
    `${rowsAtFirst} -> ${rowsScrolled}`,
  )

  const exSearch = page.locator('input[placeholder*="Rechercher"]')
  await exSearch.fill('Bulgarian')
  await waitSettle(page, 250)
  record(
    'Bilingual search finds "Bulgarian" in FR mode',
    await page.getByText(/Bulgarian Split Squat/i).first().isVisible(),
  )

  await exSearch.fill('')
  await waitSettle(page, 200)

  // Create custom exercise
  await page.getByRole('button', { name: /Créer un exercice/i }).click()
  await waitSettle(page, 300)
  await page.locator('input[placeholder*="Belt Squat"]').fill('Custom Cable Press E2E')
  await page.getByRole('button', { name: /Créer l'exercice/i }).click()
  await waitSettle(page, 350)
  record(
    'Custom exercise created & catalog incremented to 399',
    (await page.locator('main').innerText()).includes('399'),
  )

  // Switch language FR -> EN
  await page.getByRole('button', { name: /^(Profil|Profile)$/ }).click()
  await waitSettle(page, 250)
  await page.getByRole('button', { name: /Paramètres/i }).click()
  await waitSettle(page, 300)
  await page.getByRole('tab', { name: 'EN', exact: true }).click()
  await waitSettle(page, 350)
  record(
    'Language switches to EN in Settings',
    await page.getByRole('heading', { name: 'Settings', exact: true }).isVisible(),
  )

  // Verify EN across Home, My Exercises (with FR search!)
  await page.getByRole('button', { name: /^(Accueil|Home)$/ }).click()
  await waitSettle(page, 300)
  record('Home renders in EN ("Hi Matt")', await page.getByText('Hi Matt').isVisible())

  await page.getByRole('button', { name: /^(Profil|Profile)$/ }).click()
  await waitSettle(page, 250)
  await page.getByRole('button', { name: /My exercises/i }).click()
  await waitSettle(page, 300)
  const exSearchEn = page.locator('input[placeholder*="Search"]')
  await exSearchEn.fill('Développé couché')
  await waitSettle(page, 250)
  record(
    'Bilingual search finds FR query "Développé couché" -> "Bench Press" in EN mode',
    await page.getByText(/^Bench Press$/i).first().isVisible(),
  )

  // Switch back to FR
  await page.getByRole('button', { name: /^(Profil|Profile)$/ }).click()
  await waitSettle(page, 250)
  await page.getByRole('button', { name: /Paramètres|Settings/i }).first().click()
  await waitSettle(page, 250)
  await page.getByRole('tab', { name: 'FR', exact: true }).click()
  await waitSettle(page, 300)

  // -----------------------------------------------------------------------
  // 6. CALCULATORS HUB (all 6 tools) & STATS SUB-VIEWS
  // -----------------------------------------------------------------------
  await page.getByRole('button', { name: /^(Profil|Profile)$/ }).click()
  await waitSettle(page, 250)
  await page.getByRole('button', { name: /Calculateurs/i }).click()
  await waitSettle(page, 300)

  const calcButtons = [
    /Calculateur 1RM/i,
    /Disques/i,
    /RPE/i,
    /Échauffement/i,
    /DOTS/i,
    /TDEE/i,
  ]
  let calcsPassed = 0
  for (const pattern of calcButtons) {
    const btn = page.getByRole('button', { name: pattern }).first()
    if (await btn.isVisible()) {
      await btn.click()
      await waitSettle(page, 200)
      calcsPassed += 1
      await page.getByRole('button', { name: /Retour/i }).first().click()
      await waitSettle(page, 200)
    }
  }
  record(
    'All 6 Calculators open and return cleanly',
    calcsPassed === 6,
    `${calcsPassed}/6`,
  )

  // Stats drill-downs
  await page.getByRole('button', { name: 'Statistiques', exact: true }).click()
  await waitSettle(page, 350)
  const statsSubButtons = [
    /Tout mon historique/i,
    /Groupes musculaires/i,
    /^PR Hits/i,
    /Rapports \(Mensuel/i,
    /Records des exercices/i,
  ]
  let statsSubPassed = 0
  for (const pattern of statsSubButtons) {
    const btn = page.getByRole('button', { name: pattern }).first()
    if (await btn.isVisible()) {
      await btn.click()
      await waitSettle(page, 260)
      statsSubPassed += 1
      await page.getByRole('button', { name: /Retour/i }).first().click()
      await waitSettle(page, 240)
    }
  }
  record(
    'All 5 Stats sub-views drill down and return cleanly',
    statsSubPassed === 5,
    `${statsSubPassed}/5`,
  )

  // Exercise picker -> ExerciseDetailView tabs (Records, Stats, History, About)
  await page.getByRole('button', { name: /Stats par exercice/i }).first().click()
  await waitSettle(page, 300)
  await page.getByRole('button', { name: /Développé couché barre/i }).first().click()
  await waitSettle(page, 300)
  let detailTabsOk = 0
  const main = page.locator('main')
  for (const tabLabel of ['Records', 'Historique', 'À propos', 'Statistiques']) {
    const tab = main
      .getByRole('tab', { name: tabLabel, exact: true })
      .or(main.getByRole('button', { name: tabLabel, exact: true }))
      .first()
    if (await tab.isVisible()) {
      await tab.click()
      await waitSettle(page, 180)
      detailTabsOk += 1
    }
  }
  record('ExerciseDetailView all 4 tabs switch cleanly', detailTabsOk === 4, `${detailTabsOk}/4`)
  await page.context().close()
}

async function runE2E() {
  const browserPath = resolveBrowserPath()
  console.log(`Navigateur E2E : ${browserPath}`)

  const server = startPreviewServer()
  let browser

  try {
    await waitForHttpReady(BASE_URL)
    browser = await chromium.launch({
      executablePath: browserPath,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
    })

    // Both flows run to their end even if one breaks, so every result is shown.
    const flows = await Promise.allSettled([workoutFlow(browser), browseFlow(browser)])
    for (const flow of flows) if (flow.status === 'rejected') record('Flow runs to its end', false, String(flow.reason))

    // Final error checks
    record(
      'Zero console.error across full E2E suite',
      consoleErrors.length === 0,
      consoleErrors.join(' | '),
    )
    record(
      'Zero uncaught pageerror across full E2E suite',
      pageErrors.length === 0,
      pageErrors.join(' | '),
    )
  } finally {
    if (browser) await browser.close()
    server.kill('SIGTERM')
  }

  const passed = results.filter((r) => r.ok).length
  console.log(`\n=== RÉSUMÉ E2E FONCTIONNEL : ${passed}/${results.length} PASS ===`)
  if (hasFailure) {
    process.exitCode = 1
  }
}

runE2E().catch((err) => {
  console.error('Erreur fatale E2E:', err)
  process.exitCode = 1
})
