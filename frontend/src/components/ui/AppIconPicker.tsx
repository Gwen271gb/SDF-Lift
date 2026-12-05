import { Check } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { AppLogo } from '@/components/brand/AppLogo'
import { MaterialShape, shapeMask } from '@/components/ui/MaterialShape'
import { useI18n } from '@/lib/i18n'
import { APP_ICON_VARIANTS, getAppIconVariant, type AppIconId } from '@/lib/appIcon'
import { cn } from '@/lib/utils'
import { springs } from '@/theme'

export interface AppIconPickerProps {
  value: AppIconId
  onChange: (value: AppIconId) => void
  className?: string
}

/**
 * M3 Expressive app icon choice: round launcher icons; the selected one
 * morphs into a cookie shape, grows on a spring and gets a check badge.
 */
export function AppIconPicker({ value, onChange, className }: AppIconPickerProps) {
  const { isEn } = useI18n()
  return (
    <div role="radiogroup" className={cn('grid grid-cols-3 gap-x-2 gap-y-4', className)}>
      {APP_ICON_VARIANTS.map((variant) => {
        const selected = variant.id === value
        const label = isEn ? variant.labelEn : variant.label
        return (
          <button
            key={variant.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={label}
            onClick={() => onChange(variant.id)}
            data-haptic="select"
            className="flex min-w-0 flex-col items-center gap-2 py-1"
          >
            <motion.span
              className="relative h-16 w-16"
              initial={false}
              animate={{ scale: selected ? 1.08 : 1 }}
              whileTap={{ scale: 0.88 }}
              transition={springs.fastSpatial}
            >
              {/* Expressive selection ring: the same shape, slightly larger, behind the icon. */}
              <AnimatePresence initial={false}>
                {selected && (
                  <motion.span
                    key="ring"
                    className="absolute -inset-1.5"
                    initial={{ opacity: 0, scale: 0.7, rotate: -30 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.7 }}
                    transition={springs.defaultSpatial}
                  >
                    <MaterialShape shape="cookie12" fill="fill-primary" className="h-full w-full" />
                  </motion.span>
                )}
              </AnimatePresence>
              <span
                className="absolute inset-0 overflow-hidden"
                style={shapeMask(selected ? 'cookie12' : 'circle')}
              >
                <AppLogo icon={variant.id} className="h-full w-full" />
              </span>
              <AnimatePresence initial={false}>
                {selected && (
                  <motion.span
                    key="check"
                    className="absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-on-primary ring-2 ring-surface-container"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    transition={springs.fastSpatial}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.span>
            <span
              className={cn(
                'max-w-full truncate text-label-medium transition-colors duration-m3-short-4',
                selected ? 'text-primary' : 'text-on-surface-variant',
              )}
            >
              {label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** Large preview of the current icon on a slowly spinning Expressive shape. */
export function AppIconHero({ icon, name }: { icon: AppIconId; name: string }) {
  const { isEn } = useI18n()
  const variant = getAppIconVariant(icon)
  return (
    <div className="flex flex-col items-center gap-3 py-2">
      <span className="relative flex h-36 w-36 items-center justify-center">
        <MaterialShape shape="sunny" fill="fill-primary-container" spin className="absolute inset-0" />
        <motion.span
          key={variant.id}
          className="relative h-24 w-24 overflow-hidden"
          style={shapeMask('circle')}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={springs.defaultSpatial}
        >
          <AppLogo icon={variant.id} className="h-full w-full" title={name} />
        </motion.span>
      </span>
      <div className="text-center">
        <p className="text-title-large text-on-surface">{name}</p>
        <p className="text-body-medium text-on-surface-variant">
          {isEn ? variant.labelEn : variant.label}
        </p>
      </div>
    </div>
  )
}
