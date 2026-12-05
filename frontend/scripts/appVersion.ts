/**
 * App version baked into the web bundle as `__APP_VERSION__` (both interfaces).
 * CI sets APP_VERSION from the release tag (v1.2.3 → 1.2.3); otherwise the
 * package.json version is used. The Android app reads its real versionName
 * natively, this is the fallback and the web version.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export function appVersionDefine(): Record<string, string> {
  const pkgPath = fileURLToPath(new URL('../package.json', import.meta.url))
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { version?: string }
  const version = (process.env.APP_VERSION || pkg.version || '0.0.0').replace(/^v/i, '')
  return { __APP_VERSION__: JSON.stringify(version) }
}
