// Generates the PWA / iOS PNG icons in public/ from an inline SVG design.
// Usage: npm run icons  (needs a local Chromium-based browser, same as the audits)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public')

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

/**
 * @param {{ rounded: boolean, scale: number }} opts
 * rounded=false → full-bleed square (iOS / maskable apply their own mask).
 * scale → size of the monogram relative to the canvas (maskable needs a safe zone).
 */
function iconSvg({ rounded, scale }) {
  const fontSize = 24 * scale
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%">
  <rect width="64" height="64" rx="${rounded ? 16 : 0}" fill="#0d0d10"/>
  ${rounded ? '<rect x="1.5" y="1.5" width="61" height="61" rx="14.5" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="1.5"/>' : ''}
  <text x="32" y="${32 + fontSize * 0.34}" text-anchor="middle" font-family="Inter,Segoe UI,system-ui,sans-serif" font-size="${fontSize}" font-weight="800" letter-spacing="-0.5" fill="#ffffff">SL</text>
</svg>`
}

const TARGETS = [
  { file: 'pwa-192x192.png', size: 192, rounded: true, scale: 1 },
  { file: 'pwa-512x512.png', size: 512, rounded: true, scale: 1 },
  { file: 'maskable-512x512.png', size: 512, rounded: false, scale: 0.8 },
  { file: 'apple-touch-icon.png', size: 180, rounded: false, scale: 1 },
]

const browserPath = BROWSER_CANDIDATES.find((p) => fs.existsSync(p))
if (!browserPath) throw new Error('No Chromium-based browser found (set BROWSER_PATH).')

const browser = await chromium.launch({ executablePath: browserPath, headless: true })
try {
  for (const t of TARGETS) {
    const page = await browser.newPage({ viewport: { width: t.size, height: t.size } })
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${iconSvg(t)}</body></html>`,
    )
    await page.screenshot({
      path: path.join(PUBLIC_DIR, t.file),
      omitBackground: true,
      clip: { x: 0, y: 0, width: t.size, height: t.size },
    })
    await page.close()
    console.log(`✓ ${t.file}`)
  }
} finally {
  await browser.close()
}
