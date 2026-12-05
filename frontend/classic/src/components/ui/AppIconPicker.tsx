import { Check } from 'lucide-react'
import { motion } from 'motion/react'
import { AppLogo } from '../../../../src/components/brand/AppLogo'
import { APP_ICON_VARIANTS, type AppIconId } from '../../../../src/lib/appIcon'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface AppIconPickerProps {
  value: AppIconId
  onChange: (value: AppIconId) => void
  className?: string
}

/**
 * Classic app icon choice: rounded-square icons on dark tiles; a white
 * outline slides to the selected one, like the segmented control's pill.
 */
export function AppIconPicker({ value, onChange, className }: AppIconPickerProps) {
  const { isEn } = useI18n()
  return (
    <div role="radiogroup" className={cn('grid grid-cols-3 gap-2', className)}>
      {APP_ICON_VARIANTS.map((variant) => {
        const selected = variant.id === value
        const label = isEn ? variant.labelEn : variant.label
        return (
          <motion.button
            key={variant.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={label}
            onClick={() => onChange(variant.id)}
            whileTap={{ scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="relative flex flex-col items-center gap-2 rounded-2xl bg-black/45 px-2 pt-3 pb-2.5"
          >
            {selected && (
              <motion.span
                layoutId="classic-app-icon-selection"
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="pointer-events-none absolute inset-0 rounded-2xl border border-white/80"
              />
            )}
            <span className="relative">
              <span className="block h-[52px] w-[52px] overflow-hidden rounded-[14px] ring-1 ring-white/10">
                <AppLogo icon={variant.id} className="h-full w-full" />
              </span>
              {selected && (
                <span className="absolute -right-1.5 -bottom-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-black shadow-[0_1px_4px_rgba(0,0,0,0.35)]">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              )}
            </span>
            <span
              className={cn(
                'max-w-full truncate text-[11px] font-semibold transition-colors',
                selected ? 'text-white' : 'text-zinc-500',
              )}
            >
              {label}
            </span>
          </motion.button>
        )
      })}
    </div>
  )
}
