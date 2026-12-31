/**
 * The app open in two tabs or windows: each one saves the whole state, so a tab left
 * behind would overwrite the workouts saved by the other (and a later sync would take
 * them for deletions). When another tab saves, the tab that is not being used becomes
 * outdated: it stops saving and syncing, then reloads when the user comes back to it.
 *
 * Shared by both interfaces: relative imports only.
 */
const AUTH_KEY = 'sdf_lift_auth_v1'

let outdated = false

/** True when another tab saved newer data: nothing may be saved from this one. */
export function isTabOutdated(): boolean {
  return outdated
}

export function watchOtherTabs(storageKey: string): () => void {
  outdated = false
  const inUse = () => document.visibilityState === 'visible' && document.hasFocus()
  const onStorage = (e: StorageEvent) => {
    // The tab in use keeps the lead: its next save makes the other one outdated.
    // Erased data (null key = everything) and a sign-in or sign-out count too.
    const concerned = e.key === null || e.key === storageKey || e.key === AUTH_KEY
    if (concerned && !inUse()) outdated = true
  }
  const onReturn = () => {
    if (outdated && document.visibilityState === 'visible') window.location.reload()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener('focus', onReturn)
  document.addEventListener('visibilitychange', onReturn)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('focus', onReturn)
    document.removeEventListener('visibilitychange', onReturn)
  }
}
