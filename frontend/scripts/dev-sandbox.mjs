/**
 * Local sandbox to try the app for real without pushing or releasing:
 *  - FastAPI backend on a sandbox SQLite DB (frontend/.audit/sandbox/, kept between runs),
 *  - test accounts (one admin granted with the server CLI, two regular ones),
 *  - Vite dev servers for both themes (live reload on every save), open on the local network
 *    so the phone can use them too (same Wi-Fi).
 *
 * Usage: npm run sandbox            (keeps the sandbox data)
 *        npm run sandbox -- --reset (starts again from an empty server)
 * Stop with Ctrl+C.
 */
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = path.resolve(__dirname, '..')
const BACKEND_DIR = path.resolve(FRONTEND_DIR, '..', 'backend')
const SANDBOX_DIR = path.join(FRONTEND_DIR, '.audit', 'sandbox')

const API_PORT = Number(process.env.SANDBOX_API_PORT) || 8018
const MATERIAL_PORT = Number(process.env.SANDBOX_PORT) || 5173
const CLASSIC_PORT = MATERIAL_PORT + 1
const API_URL = `http://127.0.0.1:${API_PORT}`
const SERVER_KEY = 'sandbox-key-0123456789'
const PASSWORD = 'password123'
const ACCOUNTS = [
  { username: 'admin', display: 'Admin', admin: true },
  { username: 'alex', display: 'Alex' },
  { username: 'sam', display: 'Sam' },
]

function waitForHttp(url, timeoutMs = 30000) {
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

async function api(pathname, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json', 'X-Server-Key': SERVER_KEY }
  if (token) headers.Authorization = `Bearer ${token}`
  const r = await fetch(`${API_URL}/api${pathname}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const text = await r.text()
  return { status: r.status, json: text ? JSON.parse(text) : null }
}

function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal)
    .map((a) => a.address)
}

async function main() {
  const py = path.join(BACKEND_DIR, '.venv', 'Scripts', 'python.exe')
  if (!fs.existsSync(py)) throw new Error(`Backend venv not found: ${py}`)

  if (process.argv.includes('--reset')) fs.rmSync(SANDBOX_DIR, { recursive: true, force: true })
  fs.mkdirSync(SANDBOX_DIR, { recursive: true })

  const env = {
    ...process.env,
    JWT_SECRET: 'sandbox-secret-at-least-32-characters-long',
    SERVER_KEY,
    RATE_LIMIT_ENABLED: 'false',
    DATABASE_URL: `sqlite:///${path.join(SANDBOX_DIR, 'sandbox.db').replace(/\\/g, '/')}`,
  }
  const mig = spawnSync(py, ['-m', 'alembic', 'upgrade', 'head'], { cwd: BACKEND_DIR, env, encoding: 'utf8' })
  if (mig.status !== 0) throw new Error(`alembic failed: ${mig.stderr}`)

  const apiProc = spawn(py, ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', String(API_PORT)], {
    cwd: BACKEND_DIR,
    env,
    stdio: 'ignore',
  })
  const stop = () => {
    if (apiProc.pid) spawnSync('taskkill', ['/pid', String(apiProc.pid), '/T', '/F'], { stdio: 'ignore' })
    process.exit(0)
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)

  await waitForHttp(`${API_URL}/api/health`)

  // Test accounts (already there after the first run: register answers 409, that is fine).
  for (const a of ACCOUNTS) {
    const reg = await api('/auth/register', { method: 'POST', body: { username: a.username, password: PASSWORD } })
    if (reg.status === 200 || reg.status === 201) {
      await api('/me', { method: 'PATCH', token: reg.json.access_token, body: { display_name: a.display } })
    }
    if (a.admin) spawnSync(py, ['-m', 'app.cli', 'make-admin', a.username], { cwd: BACKEND_DIR, env, encoding: 'utf8' })
  }

  // Both themes on one origin, like in production (/ and /classic/): they share localStorage and
  // the theme switch in Settings works. The classic dev server sits behind the Material one.
  const apiProxy = { '/api': { target: API_URL, changeOrigin: true } }
  const classic = await createServer({
    configFile: path.join(FRONTEND_DIR, 'classic', 'vite.config.ts'),
    server: { host: '127.0.0.1', port: CLASSIC_PORT, strictPort: true, proxy: apiProxy },
  })
  await classic.listen()
  const material = await createServer({
    configFile: path.join(FRONTEND_DIR, 'vite.config.ts'),
    root: FRONTEND_DIR,
    server: {
      host: true,
      port: MATERIAL_PORT,
      strictPort: true,
      proxy: { ...apiProxy, '/classic': { target: `http://127.0.0.1:${CLASSIC_PORT}`, ws: true } },
    },
  })
  await material.listen()

  const hosts = ['localhost', ...lanAddresses()]
  const line = '─'.repeat(64)
  console.log(`\n${line}\n  Motion — bac à sable local (Ctrl+C pour arrêter)\n${line}`)
  console.log('  Adresse (PC, ou téléphone sur le même Wi-Fi) :')
  for (const h of hosts) console.log(`    http://${h}:${MATERIAL_PORT}/`)
  console.log('  Thème classique : Paramètres › Interface, ou directement /classic/')
  console.log(`\n  Clé du serveur : ${SERVER_KEY}`)
  console.log(`  Comptes (mot de passe « ${PASSWORD} ») : ${ACCOUNTS.map((a) => a.username + (a.admin ? ' (admin)' : '')).join(', ')}`)
  console.log('  Dans l’app : Profil › Se connecter (pas d’adresse à saisir, la clé suffit).')
  console.log('  Les fichiers modifiés se rechargent tout seuls. Données du serveur : frontend/.audit/sandbox/')
  console.log(`${line}\n`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
