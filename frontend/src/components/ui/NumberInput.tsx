import { useState, type InputHTMLAttributes } from 'react'

/**
 * Number field that can be emptied while typing (shared by both interfaces: classic/src
 * imports this file directly, so no `@/` imports).
 *
 * A plain controlled `<input type="number">` writes 0 back as soon as it is emptied,
 * so changing "60" into "75" meant typing around a 0. Here the field shows exactly
 * what is typed; each valid number is sent right away, and the value is settled when
 * the field is left (or Enter): empty becomes `emptyValue`, out of range is clamped.
 * Both "62.5" and "62,5" are understood.
 */
type BaseProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'defaultValue' | 'onChange' | 'type' | 'min' | 'max' | 'step'
> & {
  value: number | null | undefined
  min?: number
  max?: number
  /** Whole numbers only (reps, seconds...). */
  integer?: boolean
}

export type NumberInputProps = BaseProps &
  (
    | {
        /** Value given to an emptied field once it is left. */
        emptyValue: number
        onValueChange: (value: number) => void
      }
    | {
        /** No `emptyValue`: the field is optional, emptied it gives `undefined`. */
        emptyValue?: undefined
        onValueChange: (value: number | undefined) => void
      }
  )

function parse(text: string, integer: boolean): number | null {
  const clean = text.replace(',', '.')
  if (clean === '' || clean === '.') return null
  const n = integer ? parseInt(clean, 10) : Number(clean)
  return Number.isFinite(n) ? n : null
}

export function NumberInput({
  value,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  integer = false,
  emptyValue,
  onValueChange,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}: NumberInputProps) {
  /** What is being typed; null when the field is not being edited (shows `value`). */
  const [draft, setDraft] = useState<string | null>(null)
  const send = onValueChange as (value: number | undefined) => void
  const inRange = (n: number) => n >= min && n <= max

  const settle = () => {
    if (draft === null) return
    const n = parse(draft, integer)
    const next = n === null ? emptyValue : Math.min(max, Math.max(min, n))
    if (next !== value) send(next)
    setDraft(null)
  }

  return (
    <input
      {...props}
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      autoComplete="off"
      value={draft ?? (value == null ? '' : String(value))}
      onFocus={(e) => {
        setDraft(e.target.value)
        // Whole value selected: typing replaces it (no fiddling with the caret
        // mid-workout). Deferred, or the tap that focused the field moves the caret.
        const input = e.currentTarget
        window.setTimeout(() => {
          if (document.activeElement === input) input.select()
        }, 0)
        onFocus?.(e)
      }}
      onChange={(e) => {
        // Digits, and one separator for decimals.
        let text = e.target.value.replace(integer ? /\D/g : /[^\d.,]/g, '')
        if (!integer) text = text.replace(/(?<=[.,].*)[.,]/g, '')
        setDraft(text)
        const n = parse(text, integer)
        if (n === null) {
          // Emptied: optional fields clear now, others wait for the field to be left.
          if (emptyValue === undefined && value != null) send(undefined)
        } else if (inRange(n) && n !== value) {
          send(n)
        }
      }}
      onBlur={(e) => {
        settle()
        onBlur?.(e)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        onKeyDown?.(e)
      }}
    />
  )
}
