/**
 * Where the session token and the server key are kept.
 *
 * Android: in a native file left out of Google's backup (SecretsPlugin.java), because the
 * WebView storage is backed up as a whole. The values are loaded once before the first
 * render, then read from memory. Web: localStorage, as before.
 *
 * Shared by both interfaces: relative imports only.
 */
import { Capacitor, registerPlugin } from '@capacitor/core'

const SECRET_KEYS = ['sdf_lift_auth_v1', 'sdf_lift_server_key_v1']
const LOAD_TIMEOUT_MS = 3000

interface SecretsPlugin {
  getAll(): Promise<{ values: Record<string, string> }>
  set(options: { key: string; value: string }): Promise<void>
  remove(options: { key: string }): Promise<void>
}

const plugin = registerPlugin<SecretsPlugin>('Secrets')

/** Values of the native file; null = not used (web, or the file could not be read). */
let native: Map<string, string> | null = null

export function usesNativeSecrets(): boolean {
  try {
    return Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('Secrets')
  } catch {
    return false
  }
}

/** Android: to call before the first render. Moves what older versions left in localStorage. */
export async function loadSecrets(source: SecretsPlugin = plugin): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const { values } = await Promise.race([
      source.getAll(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), LOAD_TIMEOUT_MS)
      }),
    ])
    const loaded = new Map(Object.entries(values))
    for (const key of SECRET_KEYS) {
      // Only an older version, or a start where the file was unreadable, writes here: it is newer.
      const old = localStorage.getItem(key)
      if (old === null) continue
      loaded.set(key, old)
      try {
        await source.set({ key, value: old })
        localStorage.removeItem(key)
      } catch {
        // Not written: the old copy stays, and is moved at the next start.
      }
    }
    native = loaded
  } catch {
    native = null // The app must open: localStorage is used, and moved at the next start.
  } finally {
    clearTimeout(timer)
  }
}

export function getSecret(key: string): string | null {
  return native ? (native.get(key) ?? null) : localStorage.getItem(key)
}

export function setSecret(key: string, value: string): void {
  if (!native) {
    localStorage.setItem(key, value)
    return
  }
  native.set(key, value)
  void plugin.set({ key, value }).catch(() => undefined)
}

export function removeSecret(key: string): void {
  localStorage.removeItem(key)
  native?.delete(key)
  // Even when the file could not be read: a sign-out must not come back at the next start.
  if (usesNativeSecrets()) void plugin.remove({ key }).catch(() => undefined)
}
