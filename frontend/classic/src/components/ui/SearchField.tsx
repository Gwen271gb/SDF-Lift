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
        'bento-surface flex items-center gap-2 rounded-full',
        sm ? 'px-3 py-2' : 'px-3.5 py-2.5',
        className,
      )}
    >
      <Search className={cn('shrink-0 text-zinc-400', sm ? 'h-3.5 w-3.5' : 'h-4 w-4')} />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={inputProps['aria-label'] ?? inputProps.placeholder ?? t('Rechercher', 'Search')}
        className={cn(
          'w-full bg-transparent text-white outline-none placeholder:text-zinc-500',
          sm ? 'text-xs' : 'text-sm',
        )}
        {...inputProps}
      />
      {clearable && value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={t('Effacer', 'Clear')}
          className="-my-2 -mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:text-white"
        >
          <X className={sm ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        </button>
      )}
    </div>
  )
}
