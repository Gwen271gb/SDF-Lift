// Generates the PWA / iOS PNG icons in public/ from the app's logo (src/lib/appIcon.ts).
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

// Same drawing as the app's default icon ("original" Motion mark, src/lib/appIcon.ts;
// Node 24 imports the TypeScript file directly). The chevrons stay inside the
// central 45 % of the canvas, so the maskable icon's safe zone needs no scaling.
const { appIconSvg, DEFAULT_APP_ICON } = await import('../src/lib/appIcon.ts')

/** rounded=false → full-bleed square (iOS / maskable apply their own mask). */
function iconSvg({ rounded }) {
  return appIconSvg(DEFAULT_APP_ICON, { rounded }).replace('<svg ', '<svg width="100%" height="100%" ')
}

const TARGETS = [
  { file: 'pwa-192x192.png', size: 192, rounded: true },
  { file: 'pwa-512x512.png', size: 512, rounded: true },
  { file: 'maskable-512x512.png', size: 512, rounded: false },
  { file: 'apple-touch-icon.png', size: 180, rounded: false },
]
// Favicon (shown before the app applies the chosen icon).
fs.writeFileSync(path.join(PUBLIC_DIR, 'icon.svg'), appIconSvg(DEFAULT_APP_ICON, { rounded: true }) + '\n')
console.log('✓ icon.svg')

const browserPath = BROWSER_CANDIDATES.find((p) => fs.existsSync(p))
if (!browserPath) throw new Error('No Chromium-based browser found (set BROWSER_PATH).')

const browser = await chromium.launch({ executablePath: browserPath, headless: true })
try {
  for (const t of TARGETS) {
    const page = await browser.newPage({ viewport: { width: t.size, height: t.size } })
    await page.setContent(
      `<html><body style="margin:0;background:transparent;line-height:0">${iconSvg(t)}</body></html>`,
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
