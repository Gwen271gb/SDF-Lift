import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Eye, EyeOff, type LucideIcon } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'size' | 'placeholder'> {
  /** Floating label: inside the field when empty, moves up on focus or when filled. */
  label: string
  value: string
  onChange: (value: string) => void
  /** Hint shown under the field when the label is floated (e.g. an example value). */
  placeholder?: string
  /** Helper text under the field. */
  supportingText?: ReactNode
  /** Error state; a string replaces the supporting text. */
  error?: boolean | string
  leadingIcon?: LucideIcon
  /** Custom content at the right of the field (unit, button…). */
  trailing?: ReactNode
  /** Password field with a show / hide button. */
  revealable?: boolean
  className?: string
}

/**
 * Material 3 filled text field, Expressive shape: surface-container-highest
 * container with large rounded corners, floating label, primary focus ring,
 * supporting / error text below.
 */
export function TextField({
  label,
  value,
  onChange,
  placeholder,
  supportingText,
  error,
  leadingIcon: Icon,
  trailing,
  revealable = false,
  type = 'text',
  id,
  disabled,
  className,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const { t } = useI18n()
  const autoId = useId()
  const inputId = id ?? autoId
  const helpId = `${inputId}-help`
  const [focused, setFocused] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const floated = focused || value.length > 0
  const invalid = Boolean(error)
  const help = typeof error === 'string' ? error : supportingText

  return (
    <div className={cn('space-y-1', className)}>
      <div
        className={cn(
          'relative flex h-14 items-center gap-3 rounded-m3-large bg-surface-container-highest px-4 transition-shadow duration-m3-short-4',
          focused && !invalid && 'shadow-[inset_0_0_0_2px_var(--md-sys-color-primary)]',
          invalid && 'shadow-[inset_0_0_0_2px_var(--md-sys-color-error)]',
          disabled && 'opacity-[0.38]',
        )}
      >
        {Icon && (
          <Icon className={cn('h-5 w-5 shrink-0', invalid ? 'text-error' : 'text-on-surface-variant')} />
        )}
        <div className="relative h-full min-w-0 flex-1">
          <label
            htmlFor={inputId}
            className={cn(
              'pointer-events-none absolute left-0 origin-left truncate transition-all duration-m3-short-4',
              floated ? 'top-2 text-body-small' : 'top-1/2 -translate-y-1/2 text-body-large',
              invalid ? 'text-error' : focused ? 'text-primary' : 'text-on-surface-variant',
            )}
          >
            {label}
          </label>
          <input
            id={inputId}
            type={revealable ? (revealed ? 'text' : 'password') : type}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={(e) => {
              setFocused(true)
              onFocus?.(e)
            }}
            onBlur={(e) => {
              setFocused(false)
              onBlur?.(e)
            }}
            placeholder={floated ? placeholder : undefined}
            disabled={disabled}
            aria-invalid={invalid || undefined}
            aria-describedby={help ? helpId : undefined}
            className="absolute inset-x-0 bottom-2 h-6 w-full bg-transparent text-body-large text-on-surface caret-primary outline-none placeholder:text-on-surface-variant/60"
            {...inputProps}
          />
        </div>
        {revealable && (
          <button
            type="button"
            onClick={() => setRevealed((v) => !v)}
            aria-label={revealed ? t('Masquer', 'Hide') : t('Afficher', 'Show')}
            className="state-layer -mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant"
          >
            {revealed ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        )}
        {trailing}
      </div>
      {help && (
        <p
          id={helpId}
          role={typeof error === 'string' ? 'alert' : undefined}
          className={cn('px-4 text-body-small', invalid ? 'text-error' : 'text-on-surface-variant')}
        >
          {help}
        </p>
      )}
    </div>
  )
}
