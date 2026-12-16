/**
 * In-app numeric keypad for a set's weight and reps (active workout).
 * Shared by both interfaces (the classic one imports it with a relative path),
 * so it must only use relative imports.
 *
 * - The fields (SetValueInput) open the keypad on the set they belong to.
 * - The keypad itself is drawn by each interface above the rest timer bar
 *   (src/components/workout/SetKeypad.tsx, classic/src/components/workout/SetKeypad.tsx)
 *   and uses `useSetKeypad` for the logic.
 * - Like a field whose text is all selected, the first key replaces the value;
 *   then keys are appended. Each key updates the set right away.
 */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

export type KeypadField = 'weight' | 'reps'

export interface KeypadTarget {
  /** Entry of the workout holding the set: its key, or its exercise id when it has none. */
  exerciseId: string
  setId: string
  field: KeypadField
}

export interface KeypadText {
  text: string
  /** True until the first key: that key replaces the whole value. */
  fresh: boolean
}

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'back'

const MAX_DIGITS = { weight: 4, reps: 3 } as const
const MAX_DECIMALS = 2

/** Text shown for a stored value (French decimal comma). */
export function formatKeypadValue(value: number): string {
  return String(Math.round(value * 100) / 100).replace('.', ',')
}

export function parseKeypadText(text: string): number | null {
  if (text === '' || text === ',') return null
  const n = Number(text.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/** One key on the current text. */
export function pressKeypadKey(state: KeypadText, key: KeypadKey, field: KeypadField): KeypadText {
  if (key === 'back') return { text: state.fresh ? '' : state.text.slice(0, -1), fresh: false }
  const base = state.fresh ? '' : state.text
  if (key === ',') {
    if (field === 'reps' || base.includes(',')) return { text: base, fresh: false }
    return { text: base === '' ? '0,' : `${base},`, fresh: false }
  }
  const [whole, decimals] = base.split(',')
  if (decimals !== undefined) {
    if (decimals.length >= MAX_DECIMALS) return { text: base, fresh: false }
    return { text: base + key, fresh: false }
  }
  if (whole === '0') return { text: key, fresh: false } // no leading zero
  if (whole.length >= MAX_DIGITS[field]) return { text: base, fresh: false }
  return { text: base + key, fresh: false }
}

/** -/+ step: never below 0, no float noise (62.5 + 2.5 = 65). */
export function stepKeypadValue(value: number, delta: number): number {
  return Math.max(0, Math.round((value + delta) * 100) / 100)
}

export interface KeypadEntry {
  exerciseId: string
  key?: string
  sets: Array<{ id: string }>
}

/** "Next": weight -> reps of the same set -> weight of the next set (then next exercise). */
export function nextKeypadTarget(entries: KeypadEntry[], target: KeypadTarget): KeypadTarget | null {
  if (target.field === 'weight') return { ...target, field: 'reps' }
  const order = entries.flatMap((e) => e.sets.map((s) => ({ exerciseId: e.key ?? e.exerciseId, setId: s.id })))
  const i = order.findIndex((o) => o.exerciseId === target.exerciseId && o.setId === target.setId)
  const next = i >= 0 ? order[i + 1] : undefined
  return next ? { ...next, field: 'weight' } : null
}

export function sameTarget(a: KeypadTarget | null, b: KeypadTarget | null): boolean {
  return Boolean(a && b && a.exerciseId === b.exerciseId && a.setId === b.setId && a.field === b.field)
}

// ---- Store (one keypad for the whole app) ----

interface KeypadState extends KeypadText {
  target: KeypadTarget | null
}

let state: KeypadState = { target: null, text: '', fresh: true }
const listeners = new Set<() => void>()

function setState(next: KeypadState) {
  state = next
  for (const l of listeners) l()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function openKeypad(target: KeypadTarget, value: number) {
  setState({ target, text: formatKeypadValue(value), fresh: true })
}

export function closeKeypad() {
  if (state.target) setState({ target: null, text: '', fresh: true })
}

/** Current keypad state (re-renders on change). */
export function useKeypadState(): KeypadState {
  return useSyncExternalStore(subscribe, () => state, () => state)
}

/** For a field: is it the one being typed, and what to show. */
export function useKeypadField(target: KeypadTarget) {
  const s = useKeypadState()
  const active = sameTarget(s.target, target)
  return { active, fresh: active && s.fresh, text: active ? s.text : null }
}

/**
 * While a set is typed on the keypad, the keypad takes the navigation's place.
 * The navigation comes back only once the keypad's closing animation is over
 * (`reveal`, given to the keypad's AnimatePresence `onExitComplete`): shown at
 * the same time, both were stacked for an instant and the whole bottom bar
 * jumped up then down (a "mini pop-up" when pressing OK).
 */
export function useNavHiddenWhileTyping() {
  const typing = Boolean(useKeypadState().target)
  const [hidden, setHidden] = useState(typing)
  if (typing && !hidden) setHidden(true)
  const reveal = useCallback(() => setHidden(false), [])

  // Fallback if the keypad closes without having been drawn (no exit animation).
  useEffect(() => {
    if (typing || !hidden) return
    const id = window.setTimeout(reveal, 400)
    return () => window.clearTimeout(id)
  }, [typing, hidden, reveal])

  return { hidden: hidden || typing, reveal }
}

interface Controller {
  entries: Array<{ exerciseId: string; key?: string; sets: Array<{ id: string; weightKg: number; reps: number }> }>
  /** Writes a value into the set. */
  commit: (target: KeypadTarget, value: number) => void
  /** -/+ step of each field. */
  steps: { weight: number; reps: number }
  /** The keypad can stay open (an active workout on screen). */
  enabled: boolean
}

/** Keypad logic for the interfaces' keypad components. */
export function useSetKeypad({ entries, commit, steps, enabled }: Controller) {
  const s = useKeypadState()
  const target = s.target

  // Closed when the workout is left, or when its set disappears (deleted).
  const exists = Boolean(
    target && entries.some((e) => (e.key ?? e.exerciseId) === target.exerciseId && e.sets.some((x) => x.id === target.setId)),
  )
  useEffect(() => {
    if (target && (!enabled || !exists)) closeKeypad()
  }, [target, enabled, exists])

  // A tap anywhere else than the keypad or a set field closes it.
  const isOpen = Boolean(target)
  useEffect(() => {
    if (!isOpen) return
    const onDown = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target : null
      if (el?.closest('[data-set-keypad],[data-keypad-field]')) return
      closeKeypad()
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [isOpen])

  const valueOf = useCallback(
    (t: KeypadTarget): number => {
      const set = entries.find((e) => (e.key ?? e.exerciseId) === t.exerciseId)?.sets.find((x) => x.id === t.setId)
      if (!set) return 0
      return t.field === 'weight' ? set.weightKg : set.reps
    },
    [entries],
  )

  const press = (key: KeypadKey) => {
    if (!target) return
    const next = pressKeypadKey(s, key, target.field)
    setState({ ...state, ...next })
    const n = parseKeypadText(next.text) ?? 0
    commit(target, target.field === 'reps' ? Math.round(n) : n)
  }

  const step = (direction: 1 | -1) => {
    if (!target) return
    const value = stepKeypadValue(valueOf(target), direction * steps[target.field])
    commit(target, value)
    setState({ ...state, text: formatKeypadValue(value), fresh: true })
  }

  const next = () => {
    if (!target) return
    const to = nextKeypadTarget(entries, target)
    if (to) openKeypad(to, valueOf(to))
    else closeKeypad()
  }

  return {
    target,
    open: Boolean(target) && enabled && exists,
    text: s.text,
    fresh: s.fresh,
    press,
    step,
    next,
    hasNext: Boolean(target && nextKeypadTarget(entries, target)),
    close: closeKeypad,
    stepLabel: target ? formatKeypadValue(steps[target.field]) : '',
  }
}
