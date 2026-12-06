/**
 * System "back" (Android back button / gesture, browser back, iOS PWA swipe)
 * closes the top layer of the app instead of leaving it.
 *
 * Open layers (sheet, active workout, sub-page, non-home tab) are kept in an
 * in-memory stack. While it isn't empty, a single "guard" history entry sits
 * on top of the app's entry: a system back pops it, the top layer (highest
 * priority, then most recent) is closed, and the guard is put back if layers
 * remain. When the last layer is closed from the UI, the guard is removed so
 * the next back leaves the app as usual (on Android, Capacitor closes the app
 * once the web history is empty).
 */
import { useEffect, useRef } from 'react'
import { App as CapacitorApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { markPageMotion } from '@/lib/pageMotion'

/** Higher closes first. */
export const BackPriority = {
  tab: 0,
  page: 1,
  workout: 2,
  sheet: 3,
} as const

interface Entry {
  id: number
  priority: number
  close: () => void
  /** False once the layer is closed or unmounted. */
  alive: boolean
}

const stack: Entry[] = []
let nextId = 1
/** The current history entry is our guard. */
let guarded = false
/** Pops caused by our own `history.back()`, to ignore. */
let ignoredPops = 0
let listening = false

function ensureGuard() {
  if (stack.length > 0 && !guarded) {
    window.history.pushState({ sdfBackGuard: true }, '')
    guarded = true
  }
}

function dropGuardIfIdle() {
  // Deferred: closing one layer often opens another in the same update.
  window.setTimeout(() => {
    if (stack.length === 0 && guarded) {
      guarded = false
      ignoredPops += 1
      window.history.back()
    }
  }, 80)
}

function onPopState() {
  if (ignoredPops > 0) {
    ignoredPops -= 1
    return
  }
  guarded = false
  if (stack.length === 0) return
  markPageMotion('back')
  let top = stack[0]
  for (const entry of stack) {
    if (entry.priority > top.priority || (entry.priority === top.priority && entry.id > top.id)) top = entry
  }
  stack.splice(stack.indexOf(top), 1)
  top.close()
  window.setTimeout(() => {
    // Some back actions keep the layer open (e.g. a settings page going back
    // from one of its sub-pages to its own root): it stays in the stack.
    if (top.alive && !stack.includes(top)) stack.push(top)
    ensureGuard()
  }, 60)
}

function add(priority: number, close: () => void): Entry {
  if (!listening) {
    window.addEventListener('popstate', onPopState)
    listening = true
  }
  const entry: Entry = { id: nextId++, priority, close, alive: true }
  stack.push(entry)
  ensureGuard()
  return entry
}

function remove(entry: Entry) {
  entry.alive = false
  const index = stack.indexOf(entry)
  if (index !== -1) stack.splice(index, 1)
  if (stack.length === 0) dropGuardIfIdle()
}

/** While `active`, system back calls `onBack` (which must close the layer). */
export function useBackHandler(active: boolean, onBack: () => void, priority: number = BackPriority.page) {
  const onBackRef = useRef(onBack)
  onBackRef.current = onBack
  useEffect(() => {
    if (!active) return
    const entry = add(priority, () => onBackRef.current())
    return () => remove(entry)
  }, [active, priority])
}

/**
 * Android (native app): the system back button / edge swipe doesn't go through
 * web history (predictive back closes the activity), so listen to it with
 * @capacitor/app. With a layer open, go back to our guard entry (which closes
 * the top layer); otherwise leave the app as usual.
 */
export function installNativeBackButton(): void {
  if (!Capacitor.isNativePlatform()) return
  void CapacitorApp.addListener('backButton', () => {
    if (stack.length > 0 && guarded) {
      window.history.back()
    } else if (stack.length > 0) {
      onPopState()
    } else {
      void CapacitorApp.exitApp()
    }
  })
}
