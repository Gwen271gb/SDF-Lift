import { motion } from 'motion/react'
import { cn } from '@/lib/utils'
import { springs } from '@/theme'
import { ConnectedButtonGroupSmall as T } from '@/theme/m3/tokens.generated'

interface SegmentedOption<T extends string> {
  value: T
  label: string
}

interface SegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>
  value: T
  onChange: (value: T) => void
  /** Kept for API compatibility (the old sliding pill); unused. */
  layoutId?: string
  className?: string
  /** 'equal' répartit en colonnes égales, 'fit' adapte chaque segment à son texte */
  sizing?: 'equal' | 'fit'
}

const HEIGHT = 36
const OUTER = HEIGHT / 2

/**
 * Material 3 Expressive connected button group (single selection): buttons
 * separated by 2px, outer corners round, inner corners small; the selected
 * button becomes fully round and inner corners tighten while pressed.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
  sizing = 'equal',
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      className={cn('inline-flex w-full items-center', className)}
      style={{ gap: T.BetweenSpace }}
    >
      {options.map((option, i) => {
        const active = option.value === value
        const first = i === 0
        const last = i === options.length - 1
        const inner = active ? OUTER : T.InnerCornerCornerSize
        const pressedInner = active ? OUTER : T.PressedInnerCornerCornerSize
        const corners = (r: number) => ({
          borderTopLeftRadius: first ? OUTER : r,
          borderBottomLeftRadius: first ? OUTER : r,
          borderTopRightRadius: last ? OUTER : r,
          borderBottomRightRadius: last ? OUTER : r,
        })
        return (
          <motion.button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            initial={false}
            animate={corners(inner)}
            whileTap={corners(pressedInner)}
            transition={springs.fastSpatial}
            style={{ height: HEIGHT }}
            className={cn(
              'state-layer px-3 whitespace-nowrap text-label-large transition-colors duration-m3-short-4',
              sizing === 'equal' ? 'flex-1 text-center' : 'flex-auto text-center',
              // ToggleButtonDefaults.toggleButtonColors(): checked = primary, unchecked = surface container
              active ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface-variant',
            )}
          >
            {option.label}
          </motion.button>
        )
      })}
    </div>
  )
}
