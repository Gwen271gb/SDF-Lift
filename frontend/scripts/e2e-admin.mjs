/**
 * Admin panel E2E: real FastAPI backend (temp SQLite DB) + built frontend preview.
 * An admin (granted with the server CLI) unlocks the panel, resets a password, suspends an
 * account, reads the log and changes the server key.   Usage: npm run build && node scripts/e2e-admin.mjs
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
const WEB_PORT = 4176
const API_PORT = Number(process.env.E2E_API_PORT) || 8016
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

const KEY = 'test-admin-key-0123'

async function api(pathname, { method = 'GET', body, token, key } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  if (key) headers['X-Server-Key'] = key
  const r = await fetch(`${API_URL}/api${pathname}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const text = await r.text()
  return { status: r.status, json: text ? JSON.parse(text) : null }
}

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'motion-admin-'))
  const env = {
    ...process.env,
    JWT_SECRET: 'e2e-test-secret-at-least-32-characters-long',
    SERVER_KEY: KEY,
    RATE_LIMIT_ENABLED: 'false',
    DATABASE_URL: `sqlite:///${path.join(tmp, 'e2e.db').replace(/\\/g, '/')}`,
  }
  const py = path.join(BACKEND_DIR, '.venv', 'Scripts', 'python.exe')
  const mig = spawnSync(py, ['-m', 'alembic', 'upgrade', 'head'], { cwd: BACKEND_DIR, env, encoding: 'utf8' })
  if (mig.status !== 0) throw new Error(`alembic failed: ${mig.stderr}`)
  const apiProc = spawn(py, ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', String(API_PORT)], {
    cwd: BACKEND_DIR,
    env,
    stdio: 'ignore',
  })
  const viteBin = path.join(FRONTEND_DIR, 'node_modules', 'vite', 'bin', 'vite.js')
  const web = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(WEB_PORT), '--strictPort'], {
    cwd: FRONTEND_DIR,
    env: { ...process.env, API_PROXY_TARGET: API_URL },
    stdio: 'ignore',
  })
  const shots = path.join(FRONTEND_DIR, '.audit', 'admin')
  fs.mkdirSync(shots, { recursive: true })
  let browser
  try {
    await waitForHttp(`${API_URL}/api/health`)
    await waitForHttp(BASE_URL)

    // Accounts: "boss" becomes admin through the server CLI only.
    await api('/auth/register', { method: 'POST', key: KEY, body: { username: 'boss', password: 'password123' } })
    const friend = await api('/auth/register', { method: 'POST', key: KEY, body: { username: 'friend', password: 'password123' } })
    await api('/sync', {
      method: 'POST',
      token: friend.json.access_token,
      body: { docs: [{ kind: 'workout_log', id: 'w1', updated_at: 1, data: { title: 'Private title' } }] },
    })
    const cli = spawnSync(py, ['-m', 'app.cli', 'make-admin', 'boss'], { cwd: BACKEND_DIR, env, encoding: 'utf8' })
    record('CLI make-admin grants the role', cli.status === 0, cli.stdout.trim())
    const friendMe = await api('/me', { token: friend.json.access_token })
    record('A regular account is not admin', friendMe.json.is_admin === false)

    browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-sandbox', '--disable-gpu'] })
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
    await ctx.addInitScript(([k, seed]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(seed))
    }, [STATE_KEY, SEED])
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => m.type() === 'error' && !/status of (400|401|403)/.test(m.text()) && errors.push(m.text()))

    await page.goto(BASE_URL, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Profil' }).click()
    await page.getByRole('button', { name: 'Se connecter', exact: true }).click()
    await page.locator('#auth-key').fill(KEY)
    await page.getByRole('button', { name: 'Valider la clé' }).click()
    await page.locator('input[autocomplete="username"]').fill('boss')
    await page.locator('input[autocomplete="current-password"]').fill('password123')
    await page.getByRole('button', { name: 'Se connecter', exact: true }).last().click()

    const adminRow = page.getByRole('button', { name: /Administration/ })
    record('Admin sees "Administration" in Profile', Boolean(await pollUntil(async () => (await adminRow.count()) > 0, 15000)))
    await adminRow.first().click()
    await page.getByLabel('Mot de passe', { exact: true }).fill('wrong-password')
    await page.getByRole('button', { name: 'Déverrouiller' }).click()
    record('Wrong password keeps the panel locked', Boolean(await pollUntil(async () => (await page.getByText('Mot de passe incorrect').count()) > 0, 5000)))
    await page.getByLabel('Mot de passe', { exact: true }).fill('password123')
    await page.getByRole('button', { name: 'Déverrouiller' }).click()
    const listed = await pollUntil(async () => (await page.getByText('@friend', { exact: false }).count()) > 0, 8000)
    record('Unlocked panel lists the accounts', Boolean(listed))
    record('Workout content of other accounts is not shown', (await page.getByText('Private title').count()) === 0)
    await sleep(500)
    await page.screenshot({ path: path.join(shots, '01-accounts.png') })

    // Reset friend's password
    await page.getByRole('button', { name: /friend/ }).first().click()
    await page.getByRole('button', { name: 'Réinitialiser le mot de passe' }).click()
    const tempEl = page.locator('p.font-mono')
    await pollUntil(async () => (await tempEl.count()) > 0, 5000)
    const temp = (await tempEl.first().textContent())?.trim() ?? ''
    await page.screenshot({ path: path.join(shots, '02-temp-password.png') })
    const loginTemp = await api('/auth/login', { method: 'POST', key: KEY, body: { username: 'friend', password: temp } })
    record('Temporary password works and the old one is revoked', loginTemp.status === 200 && (await api('/me', { token: friend.json.access_token })).status === 401)

    // Suspend friend
    await page.getByRole('button', { name: /friend/ }).first().click()
    await page.getByRole('button', { name: 'Suspendre' }).click()
    const suspended = await pollUntil(async () => (await page.getByText('Suspendu', { exact: true }).count()) > 0, 5000)
    const loginSuspended = await api('/auth/login', { method: 'POST', key: KEY, body: { username: 'friend', password: temp } })
    record('Suspended account cannot sign in', Boolean(suspended) && loginSuspended.status === 403, `status=${loginSuspended.status}`)
    await page.screenshot({ path: path.join(shots, '03-suspended.png') })

    // Log
    await page.getByRole('radio', { name: 'Journal' }).or(page.getByRole('tab', { name: 'Journal' })).or(page.getByRole('button', { name: 'Journal', exact: true })).first().click()
    const logged = await pollUntil(async () => (await page.getByText('Compte suspendu').count()) > 0 && (await page.getByText('Mot de passe réinitialisé').count()) > 0, 5000)
    record('Log shows the actions', Boolean(logged))
    await page.screenshot({ path: path.join(shots, '04-log.png') })

    // Server key
    await page.getByRole('radio', { name: 'Serveur' }).or(page.getByRole('tab', { name: 'Serveur' })).or(page.getByRole('button', { name: 'Serveur', exact: true })).first().click()
    await page.getByLabel('Ton mot de passe', { exact: true }).fill('password123')
    await page.getByRole('button', { name: 'Changer la clé du serveur' }).click()
    const newKeyEl = page.locator('p.font-mono')
    await pollUntil(async () => (await newKeyEl.count()) > 0, 5000)
    const newKey = (await newKeyEl.first().textContent())?.trim() ?? ''
    await page.screenshot({ path: path.join(shots, '05-server-key.png') })
    const oldKey = await fetch(`${API_URL}/api/server/unlock`, { method: 'POST', headers: { 'X-Server-Key': KEY } })
    const nextKey = await fetch(`${API_URL}/api/server/unlock`, { method: 'POST', headers: { 'X-Server-Key': newKey } })
    record('Server key changed (old refused, new accepted)', newKey.length >= 16 && oldKey.status === 403 && nextKey.status === 204)
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('sdf_lift_server_key_v1') || '{}').key)
    const meAfter = await page.evaluate(async () => {
      const token = JSON.parse(localStorage.getItem('sdf_lift_auth_v1')).token
      return (await fetch('/api/me', { headers: { Authorization: `Bearer ${token}` } })).status
    })
    record('This device keeps its session and stores the new key', stored === newKey && meAfter === 200, `me=${meAfter}`)
    record('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
  } finally {
    await browser?.close()
    killTree(apiProc)
    killTree(web)
  }
  const failed = results.filter((ok) => !ok).length
  console.log(`\n${results.length - failed}/${results.length} checks passed`)
  process.exit(failed ? 1 : 0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})