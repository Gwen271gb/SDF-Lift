/**
 * What a saved state holds: demo data, the user's own data, or nothing yet (null: the
 * onboarding is shown).
 *
 * Shared by both interfaces: relative imports only.
 */

/** Ids of the demo workouts (`log-2026-11-28`); the ones the user records end in a base 36 time. */
const DEMO_LOG_ID = /^log-\d{4}-\d{2}-\d{2}$/

export function restoreDataMode(saved: unknown, logs: ReadonlyArray<{ id: string }>): 'demo' | 'real' | null {
  if (saved === 'real') return 'real'
  if (saved === null) return null // closed during the onboarding: show it again
  // Closing the app during the onboarding used to label an empty account "demo". Its own
  // workouts were then never synced, and erased at sign-in like demo data: without any demo
  // workout, the data is the user's.
  return logs.some((log) => DEMO_LOG_ID.test(log.id)) ? 'demo' : 'real'
}
