import { Check } from 'lucide-react'
import { motion } from 'motion/react'
import { MaterialShape } from '@/components/ui/MaterialShape'
import { cn } from '@/lib/utils'
import { springs } from '@/theme'

export interface StepIndicatorProps {
  /** Step names, in order. */
  steps: string[]
  /** Index of the current step. */
  current: number
  /** Accessible name of the list. */
  label?: string
  /** Makes done steps tappable (go back to them). */
  onStepClick?: (index: number) => void
  className?: string
}

/**
 * Expressive step progress: done steps are primary circles with a check, the
 * current step sits on a cookie shape that turns as it moves, the tracks
 * between steps fill with primary as the flow advances.
 */
export function StepIndicator({ steps, current, label, onStepClick, className }: StepIndicatorProps) {
  return (
    <ol aria-label={label} className={cn('flex items-start', className)}>
      {steps.map((name, i) => {
        const done = i < current
        const active = i === current
        const dot = (
          <>
            {active ? (
              <MaterialShape
                shape="cookie9"
                rotate={current * 40}
                fill="fill-primary"
                className="h-10 w-10 text-title-medium-emphasized text-on-primary tabular-nums"
              >
                {i + 1}
              </MaterialShape>
            ) : (
              <span
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-full text-title-small tabular-nums',
                  done ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container-highest text-on-surface-variant',
                )}
              >
                {done ? <Check className="h-5 w-5" strokeWidth={2.5} /> : i + 1}
              </span>
            )}
            <span
              className={cn(
                'text-label-medium',
                active ? 'text-on-surface' : done ? 'text-on-surface-variant' : 'text-outline',
              )}
            >
              {name}
            </span>
          </>
        )
        return (
          <li key={name} className={cn('flex items-start', i < steps.length - 1 && 'flex-1')}>
            {done && onStepClick ? (
              <button
                type="button"
                onClick={() => onStepClick(i)}
                className="flex w-14 flex-col items-center gap-1.5 rounded-m3-large active:opacity-70"
              >
                {dot}
              </button>
            ) : (
              <div className="flex w-14 flex-col items-center gap-1.5" aria-current={active ? 'step' : undefined}>
                {dot}
              </div>
            )}
            {i < steps.length - 1 && (
              <span className="mt-[18px] h-1 flex-1 overflow-hidden rounded-full bg-surface-container-highest">
                <motion.span
                  className="block h-full rounded-full bg-primary"
                  initial={false}
                  animate={{ width: done ? '100%' : '0%' }}
                  transition={springs.defaultSpatial}
                />
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
