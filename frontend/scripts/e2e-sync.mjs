/**
 * Integration E2E: real FastAPI backend (temp SQLite DB) + built frontend preview.
 * register -> log a workout -> reaches the server -> a second browser context
 * logs in and sees the same data.   Usage: npm run build && node scripts/e2e-sync.mjs
 */
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = path.resolve(__dirname, '..')
const BACKEND_DIR = path.resolve(FRONTEND_DIR, '..', 'backend')
const WEB_PORT = 4175
const API_PORT = Number(process.env.E2E_API_PORT) || 8015
const BASE_URL = `http://127.0.0.1:${WEB_PORT}`
const API_URL = `http://127.0.0.1:${API_PORT}`
const STATE_KEY = 'sdf_lift_app_state_v2'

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

const browserPath = BROWSER_CANDIDATES.find((c) => fs.existsSync(c))
if (!browserPath) throw new Error('No Chromium-based browser found')

const results = []
function record(name, ok, detail = '') {
  results.push(ok)
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ` — ${detail}` : ''}`)
}

function waitForHttp(url, timeoutMs = 20000) {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume()
        if (res.statusCode && res.statusCode < 500) resolve()
        else retry()
      })
      req.on('error', retry)
      req.setTimeout(1500, () => req.destroy())
    }
    const retry = () =>
      Date.now() - start > timeoutMs ? reject(new Error(`Timeout ${url}`)) : setTimeout(attempt, 300)
    attempt()
  })
}

function killTree(child) {
  if (!child || child.killed || !child.pid) return
  spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function pollUntil(fn, timeoutMs = 15000, stepMs = 400) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const v = await fn()
    if (v) return v
    await sleep(stepMs)
  }
  return null
}

const SEED = {
  templates: [
    {
      id: 'tpl-seed',
      name: 'Seed Push',
      colorId: 'indigo',
      favorite: true,
      exerciseIds: ['bench-press'],
      targetSetsPerExercise: { 'bench-press': 2 },
    },
  ],
  logs: [
    {
      id: 'log-seed',
      title: 'Seed Log',
      colorId: 'indigo',
      startedAt: '2026-12-01T10:00:00',
      durationMinutes: 40,
      kcal: 200,
      entries: [
        { exerciseId: 'bench-press', sets: [{ id: 's1', reps: 5, weightKg: 100, setType: 'working' }] },
      ],
    },
  ],
  pinnedGraphs: [],
  bodyweightKg: 80,
  bodyweightLog: [],
  customExercises: [],
  programFolders: [],
  manual1RMs: {},
  exerciseNotes: {},
  activeSession: null,
  dataMode: 'real',
}

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sdf-sync-'))
  const env = {
    ...process.env,
    JWT_SECRET: 'e2e-test-secret-at-least-32-characters-long',
    SERVER_KEY: 'test',
    RATE_LIMIT_ENABLED: 'false',
    DATABASE_URL: `sqlite:///${path.join(tmp, 'e2e.db').replace(/\\/g, '/')}`,
  }
  const py = path.join(BACKEND_DIR, '.venv', 'Scripts', 'python.exe')
  const mig = spawnSync(py, ['-m', 'alembic', 'upgrade', 'head'], { cwd: BACKEND_DIR, env, encoding: 'utf8' })
  if (mig.status !== 0) throw new Error(`alembic failed: ${mig.stderr}`)

  const startApi = (apiEnv) =>
    spawn(py, ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', String(API_PORT)], {
      cwd: BACKEND_DIR,
      env: apiEnv,
      stdio: 'ignore',
    })
  let api = startApi(env)
  let apiRestarting = false
  const viteBin = path.join(FRONTEND_DIR, 'node_modules', 'vite', 'bin', 'vite.js')
  const web = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(WEB_PORT), '--strictPort'],
    { cwd: FRONTEND_DIR, env: { ...process.env, API_PROXY_TARGET: API_URL }, stdio: 'ignore' },
  )
  let browser
  try {
    await waitForHttp(`${API_URL}/api/health`)
    await waitForHttp(BASE_URL)
    browser = await chromium.launch({
      executablePath: browserPath,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
    })
    const ctxOpts = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
    const errorsOf = (page, bag) => {
      // 401/403 are expected here (wrong key, revoked tokens): the browser logs them.
      page.on(
        'console',
        (m) =>
          m.type() === 'error' &&
          !/status of (401|403)/.test(m.text()) &&
          !(apiRestarting && /status of 50\d/.test(m.text())) &&
          bag.push(m.text()),
      )
      page.on('pageerror', (e) => bag.push(String(e)))
      page.on('response', (r) => r.status() >= 500 && !apiRestarting && bag.push(`${r.status()} ${r.url()}`))
    }

    // ---------- Device A: real local data -> register -> log a workout ----------
    const errA = []
    const ctxA = await browser.newContext(ctxOpts)
    await ctxA.addInitScript(
      ([key, seed]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(seed))
      },
      [STATE_KEY, SEED],
    )
    const pageA = await ctxA.newPage()
    errorsOf(pageA, errA)
    await pageA.goto(BASE_URL, { waitUntil: 'networkidle' })
    await pageA.getByRole('button', { name: 'Profil' }).click()
    await pageA.getByRole('button', { name: 'Se connecter', exact: true }).click()
    // Step 2 (web: the server is this page): server key, wrong then right.
    await pageA.locator('#auth-key').fill('wrong-key')
    await pageA.getByRole('button', { name: 'Valider la clé' }).click()
    record(
      'Wrong server key is refused',
      Boolean(await pollUntil(async () => (await pageA.getByText('Clé incorrecte.').count()) > 0, 5000)),
    )
    await pageA.locator('#auth-key').fill('test')
    await pageA.getByRole('button', { name: 'Valider la clé' }).click()
    await pageA.getByRole('tab', { name: 'Créer un compte', exact: true }).click()
    await pageA.locator('input[autocomplete="username"]').fill('e2euser')
    await pageA.getByLabel('Mot de passe', { exact: true }).fill('password123')
    await pageA.getByLabel('Confirme le mot de passe', { exact: true }).fill('password124')
    record(
      'Register: different confirmation is flagged and blocks the button',
      (await pageA.getByText('Les deux mots de passe sont différents.').count()) > 0 &&
        (await pageA.getByRole('button', { name: 'Créer mon compte' }).isDisabled()),
    )
    await pageA.getByLabel('Confirme le mot de passe', { exact: true }).fill('password123')
    await pageA.getByRole('button', { name: 'Créer mon compte' }).click()
    const synced = await pollUntil(async () =>
      /Synchronisé/.test((await pageA.getByTestId('sync-status').textContent().catch(() => '')) || ''),
    )
    record('Register + first sync shows "Synchronisé"', Boolean(synced))

    // Log a new workout from the seeded template
    await pageA.getByRole('button', { name: 'Lancer une séance' }).click()
    await pageA.getByRole('button', { name: /Seed Push/i }).first().click()
    await sleep(500)
    await pageA.getByRole('button', { name: /Valider la série/i }).first().click()
    await pageA.getByRole('button', { name: 'Terminer la séance' }).click()
    await sleep(400)
    const skipUnchecked = pageA.getByRole('button', { name: 'Terminer sans les enregistrer' })
    if (await skipUnchecked.isVisible()) {
      await skipUnchecked.click()
      await sleep(400)
    }
    // Finish page: a comment and one slider travel with the workout (sanitized on pull)
    await pageA.locator('[data-finish-workout] textarea').fill('Sync note')
    await pageA.getByRole('slider', { name: 'Ressenti' }).focus()
    await pageA.keyboard.press('ArrowLeft')
    await pageA.getByRole('button', { name: 'Enregistrer la séance', exact: true }).click()
    await sleep(300)
    const localLogs = await pageA.evaluate(
      (k) => JSON.parse(localStorage.getItem(k)).logs.length,
      STATE_KEY,
    )
    record('Workout saved locally on device A', localLogs === 2, `logs=${localLogs}`)

    // Reaches the server (debounced ~3 s)
    const tokenRes = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Server-Key': 'test' },
      body: JSON.stringify({ username: 'e2euser', password: 'password123' }),
    })
    const { access_token } = await tokenRes.json()
    const serverDocs = await pollUntil(async () => {
      const r = await fetch(`${API_URL}/api/sync?since=0`, {
        headers: { Authorization: `Bearer ${access_token}` },
      })
      const j = await r.json()
      return j.docs.filter((d) => d.kind === 'workout_log' && !d.deleted).length === 2 ? j.docs : null
    }, 20000)
    record(
      'Both workouts + template + settings reach the server',
      Boolean(serverDocs) &&
        serverDocs.some((d) => d.kind === 'template' && d.id === 'tpl-seed') &&
        serverDocs.some((d) => d.kind === 'settings'),
      serverDocs ? serverDocs.map((d) => `${d.kind}`).join(',') : 'no docs',
    )

    // ---------- Device B: fresh install, "I already have an account" ----------
    const errB = []
    const ctxB = await browser.newContext(ctxOpts)
    const pageB = await ctxB.newPage()
    errorsOf(pageB, errB)
    await pageB.goto(BASE_URL, { waitUntil: 'networkidle' })
    await pageB.getByRole('button', { name: "J'ai déjà un compte" }).click()
    await pageB.locator('#auth-key').fill('test')
    await pageB.getByRole('button', { name: 'Valider la clé' }).click()
    await pageB.locator('input[autocomplete="username"]').fill('e2euser')
    await pageB.locator('input[autocomplete="current-password"]').fill('password123')
    await pageB.getByRole('button', { name: 'Se connecter', exact: true }).last().click()
    const bLogs = await pollUntil(async () => {
      const n = await pageB.evaluate(
        (k) => JSON.parse(localStorage.getItem(k) || '{"logs":[]}').logs.length,
        STATE_KEY,
      )
      return n === 2 ? n : null
    }, 20000)
    record('Device B logs in and receives both workouts', bLogs === 2)
    const bNote = await pageB.evaluate(
      (k) => JSON.parse(localStorage.getItem(k)).logs.find((l) => l.notes === 'Sync note'),
      STATE_KEY,
    )
    record('Workout comment and check-in sync to device B', bNote?.checkIn?.feeling === 49, JSON.stringify(bNote?.checkIn))
    const bState = await pageB.evaluate((k) => JSON.parse(localStorage.getItem(k)), STATE_KEY)
    record(
      'Device B enters the app in real mode with the synced template',
      bState.dataMode === 'real' && bState.templates.some((t) => t.id === 'tpl-seed'),
    )

    // ---------- Device C: phone data wins over the server on first login ----------
    const errC = []
    const ctxC = await browser.newContext(ctxOpts)
    const phoneSeed = {
      ...SEED,
      templates: [],
      logs: [{ ...SEED.logs[0], title: 'Phone Title' }],
    }
    await ctxC.addInitScript(
      ([key, seed]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(seed))
      },
      [STATE_KEY, phoneSeed],
    )
    const pageC = await ctxC.newPage()
    errorsOf(pageC, errC)
    await pageC.goto(BASE_URL, { waitUntil: 'networkidle' })
    await pageC.getByRole('button', { name: 'Profil' }).click()
    await pageC.getByRole('button', { name: 'Se connecter', exact: true }).click()
    await pageC.locator('#auth-key').fill('test')
    await pageC.getByRole('button', { name: 'Valider la clé' }).click()
    await pageC.locator('input[autocomplete="username"]').fill('e2euser')
    await pageC.locator('input[autocomplete="current-password"]').fill('password123')
    await pageC.getByRole('button', { name: 'Se connecter', exact: true }).last().click()
    const cState = await pollUntil(async () => {
      const s = await pageC.evaluate((k) => JSON.parse(localStorage.getItem(k)), STATE_KEY)
      return s.logs.length === 2 ? s : null
    }, 20000)
    record(
      'Device C keeps its own version and merges the server-only workout',
      Boolean(cState) &&
        cState.logs.find((l) => l.id === 'log-seed')?.title === 'Phone Title' &&
        cState.templates.some((t) => t.id === 'tpl-seed'),
    )
    const phoneWonOnServer = await pollUntil(async () => {
      const r = await fetch(`${API_URL}/api/sync?since=0`, {
        headers: { Authorization: `Bearer ${access_token}` },
      })
      const j = await r.json()
      return j.docs.some((d) => d.id === 'log-seed' && d.data?.title === 'Phone Title')
    }, 15000)
    record('The phone version replaces the server version', Boolean(phoneWonOnServer))
    await ctxC.close()

    // ---------- Friends: user B (API only) shares a workout, user A sees it ----------
    const jpost = async (url, body, token, method = 'POST') => {
      const r = await fetch(`${API_URL}${url}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Server-Key': 'test',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      })
      return { status: r.status, json: await r.json().catch(() => null) }
    }
    const reg = await jpost('/api/auth/register', {
      username: 'friendb',
      password: 'password123',
    })
    const tokB = reg.json.access_token
    await jpost('/api/me', { display_name: 'Bobby' }, tokB, 'PATCH')
    // 1×1 PNG: B's profile picture, uploaded before A opens the friends list.
    const PNG_1PX = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    await jpost('/api/me/avatar', { image: `data:image/png;base64,${PNG_1PX}` }, tokB, 'PUT')
    await jpost(
      '/api/sync',
      {
        docs: [
          {
            kind: 'workout_log',
            id: 'b-log-1',
            updated_at: Date.now(),
            deleted: false,
            data: {
              id: 'b-log-1',
              title: 'Bobby Pull Day',
              colorId: 'rose',
              startedAt: '2026-12-02T18:00:00',
              durationMinutes: 55,
              kcal: 300,
              entries: [
                {
                  exerciseId: 'bench-press',
                  sets: [{ id: 'b1', reps: 8, weightKg: 82.5, setType: 'working' }],
                },
              ],
            },
          },
        ],
      },
      tokB,
    )
    await pageA.getByRole('button', { name: 'Profil' }).click()
    await pageA.getByRole('button', { name: 'Amis', exact: true }).click()
    const sawFeed = await pollUntil(
      async () => (await pageA.getByText('Bobby Pull Day').count()) > 0,
      8000,
    )
    record('Friends feed on A shows B\'s shared workout', Boolean(sawFeed))
    record(
      'Friends list shows B with display name',
      (await pageA.getByTestId('friend-row').filter({ hasText: 'Bobby' }).count()) === 1,
    )
    record(
      "Friends list shows B's profile picture",
      Boolean(
        await pollUntil(
          async () => (await pageA.getByTestId('friend-row').filter({ hasText: 'Bobby' }).locator('img').count()) === 1,
          8000,
        ),
      ),
    )
    record(
      'Feed card shows best set (82,5 kg × 8)',
      (await pageA.getByText(/82,5 kg × 8/).count()) > 0,
    )
    await pageA.getByTestId('feed-card').first().click()
    record(
      'Feed card opens the workout detail',
      Boolean(await pollUntil(async () => (await pageA.getByText('Détail des séries').count()) > 0, 5000)),
    )
    await pageA.getByRole('button', { name: 'Retour' }).click()
    // A friend's page: week calendar on the week of their last workout (server filter ?user=).
    await pageA.getByTestId('friend-row').filter({ hasText: 'Bobby' }).click()
    const dayCard = pageA.getByTestId('friend-day-workout').filter({ hasText: 'Bobby Pull Day' })
    record(
      'Friend page calendar shows the workout of their last week',
      Boolean(await pollUntil(async () => (await dayCard.count()) === 1, 8000)),
    )
    await dayCard.click()
    record(
      'Calendar day opens the workout detail',
      Boolean(await pollUntil(async () => (await pageA.getByText('Détail des séries').count()) > 0, 5000)),
    )
    await pageA.getByRole('button', { name: 'Retour' }).click()
    record(
      'Back from the detail returns to the friend calendar',
      Boolean(await pollUntil(async () => (await pageA.getByText('Ses séances').count()) > 0, 5000)),
    )
    await pageA.getByRole('button', { name: 'Retour' }).click()
    await pageA.getByRole('button', { name: 'Retour' }).click()

    // ---------- Profile picture chosen on A: resized, shown, sent to the server ----------
    await pageA.getByTestId('my-avatar-input').setInputFiles({
      name: 'me.png',
      mimeType: 'image/png',
      buffer: Buffer.from(PNG_1PX, 'base64'),
    })
    record(
      'Chosen photo replaces the initial in the profile',
      Boolean(await pollUntil(async () => (await pageA.getByTestId('my-avatar-button').locator('img').count()) === 1, 5000)),
    )
    const tokA = await pageA.evaluate(() => JSON.parse(localStorage.getItem('sdf_lift_auth_v1') || '{}').token)
    const avatarOnServer = await pollUntil(async () => {
      const r = await fetch(`${API_URL}/api/users/e2euser/avatar`, { headers: { Authorization: `Bearer ${tokA}` } })
      if (r.status !== 200) return null
      const j = await r.json()
      return j.image.startsWith('data:image/jpeg;base64,') ? j : null
    }, 8000)
    record('Photo is sent to the server as a resized JPEG', Boolean(avatarOnServer))
    // ---------- Password change through the UI, token rotation + re-login ----------
    const oldTokenOnA = await pageA.evaluate(() => JSON.parse(localStorage.getItem('sdf_lift_auth_v1') || '{}').token)
    await pageA.getByRole('button', { name: 'Changer le mot de passe' }).click()
    await pageA.getByLabel('Mot de passe actuel').fill('password123')
    await pageA.getByLabel('Nouveau mot de passe', { exact: true }).fill('newpassword456')
    await pageA.getByLabel('Confirmer le mot de passe').fill('newpassword456')
    await pageA.getByRole('button', { name: 'Valider', exact: true }).click()
    const newTokenOnA = await pollUntil(async () => {
      const tok = await pageA.evaluate(() => JSON.parse(localStorage.getItem('sdf_lift_auth_v1') || '{}').token)
      return tok && tok !== oldTokenOnA ? tok : null
    }, 8000)
    const oldTokenCheck = await fetch(`${API_URL}/api/me`, {
      headers: { Authorization: `Bearer ${oldTokenOnA}` },
    })
    const newTokenCheck = newTokenOnA
      ? await fetch(`${API_URL}/api/me`, { headers: { Authorization: `Bearer ${newTokenOnA}` } })
      : null
    record(
      'Password change rotates token (old revoked, new stored & valid)',
      Boolean(newTokenOnA) && oldTokenCheck.status === 401 && newTokenCheck?.status === 200,
    )
    const newLogin = await jpost('/api/auth/login', { username: 'e2euser', password: 'newpassword456' })
    const oldLogin = await jpost('/api/auth/login', { username: 'e2euser', password: 'password123' })
    record('Password change works (new password logs in, old one rejected)', newLogin.status === 200 && oldLogin.status === 401)

    // ---------- Server key changed: everybody is signed out, local data kept ----------
    // While the API restarts, the preview proxy answers 500: expected, not an app error.
    apiRestarting = true
    killTree(api)
    await sleep(500)
    api = startApi({ ...env, SERVER_KEY: 'test-rotated' })
    await waitForHttp(`${API_URL}/api/health`)
    await pageA.reload({ waitUntil: 'networkidle' })
    apiRestarting = false
    const signedOut = await pollUntil(
      async () =>
        pageA.evaluate(
          () => !localStorage.getItem('sdf_lift_auth_v1') && !localStorage.getItem('sdf_lift_server_key_v1'),
        ),
      15000,
    )
    const keptLogs = await pageA.evaluate((k) => JSON.parse(localStorage.getItem(k)).logs.length, STATE_KEY)
    record('Key change signs device A out and forgets the key', Boolean(signedOut))
    record('Local data is kept after the key change', keptLogs >= 2, `logs=${keptLogs}`)
    await pageA.getByRole('button', { name: 'Profil' }).click()
    await pageA.getByRole('button', { name: 'Se connecter', exact: true }).click()
    await pageA.locator('#auth-key').fill('test-rotated')
    await pageA.getByRole('button', { name: 'Valider la clé' }).click()
    await pageA.locator('input[autocomplete="username"]').fill('e2euser')
    await pageA.locator('input[autocomplete="current-password"]').fill('newpassword456')
    await pageA.getByRole('button', { name: 'Se connecter', exact: true }).last().click()
    const resynced = await pollUntil(async () =>
      /Synchronisé/.test((await pageA.getByTestId('sync-status').textContent().catch(() => '')) || ''),
    )
    record('Re-login with the new key syncs again', Boolean(resynced))

    // ---------- Damaged local data while signed in: comes back, nothing erased on the server ----------
    const serverState = async () => {
      const token = await pageA.evaluate(() => JSON.parse(localStorage.getItem('sdf_lift_auth_v1') || '{}').token)
      const r = await fetch(`${API_URL}/api/sync?since=0`, { headers: { Authorization: `Bearer ${token}` } })
      const { docs } = await r.json()
      return {
        logs: docs.filter((d) => d.kind === 'workout_log' && !d.deleted).length,
        deleted: docs.filter((d) => d.deleted).length,
        sets: docs.find((d) => d.id === 'log-seed')?.data?.entries[0].sets.length,
        weight: docs.find((d) => d.kind === 'settings')?.data?.bodyweightKg,
      }
    }
    const localState = () =>
      pageA.evaluate((k) => {
        const s = JSON.parse(localStorage.getItem(k))
        return { logs: s.logs.length, templates: s.templates.length, weight: s.bodyweightKg }
      }, STATE_KEY)
    const isSynced = () =>
      pageA.evaluate(() => Boolean(JSON.parse(localStorage.getItem('sdf_lift_sync_v1') || '{}').lastSyncedAt))
    const before = { local: await localState(), server: await serverState() }
    const checkRestored = async (name) => {
      await pollUntil(async () => (await isSynced()) && (await localState()).logs === before.local.logs)
      await sleep(4000) // the delayed push after the merge must not erase anything either
      const after = { local: await localState(), server: await serverState() }
      record(name, before.local.logs >= 2 && JSON.stringify(after) === JSON.stringify(before), JSON.stringify({ before, after }))
    }
    await pageA.evaluate((k) => {
      const s = JSON.parse(localStorage.getItem(k))
      // One workout lost, the other one repaired without its sets
      for (const [i, l] of s.logs.entries()) {
        if (l.id === 'log-seed') delete l.entries[0].sets
        else s.logs[i] = null
      }
      s.templates = [null]
      localStorage.setItem(k, JSON.stringify(s))
    }, STATE_KEY)
    await pageA.reload({ waitUntil: 'networkidle' })
    await checkRestored('Damaged items come back from the server')

    await pageA.evaluate((k) => localStorage.setItem(k, localStorage.getItem(k).slice(0, -40)), STATE_KEY)
    await pageA.reload({ waitUntil: 'networkidle' })
    await checkRestored('Unreadable data comes back from the server without the welcome screen')
    // ---------- Same browser, second tab left behind: must not overwrite the first one ----------
    const tab2 = await ctxA.newPage()
    errorsOf(tab2, errA)
    await tab2.addInitScript(() => (document.hasFocus = () => false))
    await tab2.goto(BASE_URL, { waitUntil: 'networkidle' })
    const firstTitle = () => pageA.evaluate((k) => JSON.parse(localStorage.getItem(k)).logs[0].title, STATE_KEY)
    await pageA.evaluate((k) => {
      const s = JSON.parse(localStorage.getItem(k))
      s.logs[0].title = 'Saved by the first tab'
      localStorage.setItem(k, JSON.stringify(s))
    }, STATE_KEY)
    await sleep(300)
    // The outdated tab does not save or sync...
    await tab2.evaluate(() => window.dispatchEvent(new Event('online')))
    await sleep(1500)
    const keptTitle = await firstTitle()
    // ...and coming back to it loads what the first tab saved.
    await Promise.all([tab2.waitForEvent('load'), tab2.evaluate(() => void setTimeout(() => window.dispatchEvent(new Event('focus'))))])
    await sleep(1500)
    record(
      'A second tab left open does not overwrite the first one, and reloads on return',
      keptTitle === 'Saved by the first tab' && (await firstTitle()) === keptTitle,
      keptTitle,
    )
    await tab2.close()

    record(
      'No console errors / page errors on either device',
      errA.length === 0 && errB.length === 0 && errC.length === 0,
      [...errA, ...errB, ...errC].join(' | ').slice(0, 300),
    )
  } finally {
    if (browser) await browser.close().catch(() => {})
    killTree(web)
    killTree(api)
    await sleep(300)
    fs.rmSync(tmp, { recursive: true, force: true })
  }
  const passed = results.filter(Boolean).length
  console.log(`\n=== E2E SYNC : ${passed}/${results.length} PASS ===`)
  process.exit(passed === results.length ? 0 : 1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
