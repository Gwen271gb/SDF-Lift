/**
 * Weight / reps field of a set (active workout). Shared by both interfaces
 * (classic/src imports this file directly, so no `@/` imports): each passes
 * its own classes.
 *
 * With the in-app keypad (setting on, default) the field is a button that opens
 * the keypad; the value is highlighted until the first key replaces it.
 * Without it, a normal number field (the phone keyboard; its text is selected
 * on focus too).
 */
import { useEffect, useRef } from 'react'
import { openKeypad, useKeypadField, type KeypadField } from '../../lib/setKeypad'
import { NumberInput } from './NumberInput'

interface Props {
  exerciseId: string
  setId: string
  field: KeypadField
  value: number
  onValueChange: (value: number) => void
  keypad: boolean
  ariaLabel: string
  className?: string
  /** Classes of the value while it is highlighted (before the first key). */
  selectedClassName?: string
  /** Classes of the field while it is being typed. */
  activeClassName?: string
}

export function SetValueInput({
  exerciseId,
  setId,
  field,
  value,
  onValueChange,
  keypad,
  ariaLabel,
  className,
  selectedClassName,
  activeClassName,
}: Props) {
  const target = { exerciseId, setId, field }
  const { active, fresh, text } = useKeypadField(target)
  const ref = useRef<HTMLButtonElement>(null)

  // Keeps the field being typed in view above the keypad.
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [active])

  if (!keypad) {
    return field === 'reps' ? (
      <NumberInput
        min={0}
        integer
        emptyValue={0}
        value={value}
        aria-label={ariaLabel}
        onValueChange={onValueChange}
        className={className}
      />
    ) : (
      <NumberInput
        min={0}
        emptyValue={0}
        value={value}
        aria-label={ariaLabel}
        onValueChange={onValueChange}
        className={className}
      />
    )
  }

  const shown = text ?? String(value).replace('.', ',')
  return (
    <button
      ref={ref}
      type="button"
      aria-label={ariaLabel}
      aria-pressed={active}
      data-keypad-field="true"
      data-haptic-category="buttons"
      onClick={() => openKeypad(target, value)}
      className={className}
    >
      <span className={active ? (fresh ? selectedClassName : activeClassName) : undefined}>
        {shown === '' ? '0' : shown}
      </span>
    </button>
  )
}
