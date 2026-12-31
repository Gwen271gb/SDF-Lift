import type { InputHTMLAttributes } from 'react'
import { Search, X } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export interface SearchFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'size' | 'type'> {
  value: string
  onChange: (value: string) => void
  /** `md` for page-level search, `sm` for compact search inside cards and sheets. */
  size?: 'sm' | 'md'
  /** Shows a clear button when the field is not empty (default `true`). */
  clearable?: boolean
  className?: string
}

/** Rounded search input with a magnifier icon and an optional clear button. */
export function SearchField({
  value,
  onChange,
  size = 'md',
  clearable = true,
  className,
  ...inputProps
}: SearchFieldProps) {
  const { t } = useI18n()
  const sm = size === 'sm'
  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-full bg-surface-container-high',
        sm ? 'h-10 px-3' : 'h-12 px-4',
        className,
      )}
    >
      <Search className={cn('shrink-0 text-on-surface-variant', sm ? 'h-4 w-4' : 'h-5 w-5')} />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={inputProps['aria-label'] ?? inputProps.placeholder ?? t('Rechercher', 'Search')}
        className={cn(
          'w-full bg-transparent text-on-surface outline-none placeholder:text-outline',
          sm ? 'text-body-medium' : 'text-body-large',
        )}
        {...inputProps}
      />
      {clearable && value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={t('Effacer', 'Clear')}
          className={cn(
            'state-layer flex shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface',
            sm ? '-mr-2 h-9 w-9' : '-mr-2.5 h-10 w-10',
          )}
        >
          <X className={sm ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        </button>
      )}
    </div>
  )
}
