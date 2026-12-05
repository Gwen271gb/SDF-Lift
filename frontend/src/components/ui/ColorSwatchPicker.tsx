import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { motion } from 'motion/react'
import { MaterialShape } from '@/components/ui/MaterialShape'
import { cn } from '@/lib/utils'
import { springs } from '@/theme'

export interface ColorSwatchOption<T extends string> {
  value: T
  color: string
  label: ReactNode
}

export interface ColorSwatchPickerProps<T extends string> {
  options: ColorSwatchOption<T>[]
  value: T | null
  onChange: (value: T) => void
  columns?: 4 | 5
  className?: string
}

/**
 * M3 Expressive color choice: round swatches; the selected one turns into a
 * cookie shape (spring rotation) with a check mark.
 */
export function ColorSwatchPicker<T extends string>({
  options,
  value,
  onChange,
  columns = 4,
  className,
}: ColorSwatchPickerProps<T>) {
  return (
    <div
      role="radiogroup"
      className={cn('grid gap-x-2 gap-y-4', columns === 4 ? 'grid-cols-4' : 'grid-cols-5', className)}
    >
      {options.map((o) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            data-haptic="select"
            className="flex min-w-0 flex-col items-center gap-1.5"
          >
            <motion.span whileTap={{ scale: 0.88 }} transition={springs.fastSpatial}>
              <ColorSwatch color={o.color} selected={selected} size={56} />
            </motion.span>
            <span
              className={cn(
                'max-w-full truncate text-label-medium',
                selected ? 'text-on-surface' : 'text-on-surface-variant',
              )}
            >
              {o.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** A color shown as a circle, or a cookie with a check when selected. */
export function ColorSwatch({
  color,
  selected = false,
  size = 40,
  className,
}: {
  color: string
  selected?: boolean
  size?: number
  className?: string
}) {
  return (
    <MaterialShape
      shape={selected ? 'cookie9' : 'circle'}
      rotate={selected ? 40 : 0}
      fillColor={color}
      className={cn('text-surface', className)}
      style={{ width: size, height: size }}
    >
      {selected && <Check className="h-1/2 w-1/2" style={{ width: size / 2.4, height: size / 2.4 }} strokeWidth={3} />}
    </MaterialShape>
  )
}
