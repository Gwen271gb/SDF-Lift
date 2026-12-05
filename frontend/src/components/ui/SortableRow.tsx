import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { MaterialShape, type MaterialShapeName } from '@/components/ui/MaterialShape'
import { cn } from '@/lib/utils'

export interface SortableRowProps {
  /** Leading icon, drawn on an Expressive shape. */
  icon?: LucideIcon
  shape?: MaterialShapeName
  label: ReactNode
  /** Supporting text under the label. */
  description?: ReactNode
  /** The handle given by `SortableList`'s `renderItem`. */
  dragHandle: ReactNode
  /** Controls before the handle (switch, button...). */
  trailing?: ReactNode
  /** Dimmed look, e.g. a hidden entry. */
  muted?: boolean
  className?: string
}

/**
 * Material 3 Expressive list item for a reorderable list (`SortableList` with
 * `segmented`): shaped leading icon, label and supporting text, trailing
 * controls and the drag handle at the end.
 */
export function SortableRow({
  icon: Icon,
  shape = 'cookie4',
  label,
  description,
  dragHandle,
  trailing,
  muted = false,
  className,
}: SortableRowProps) {
  return (
    <div className={cn('flex min-h-[72px] items-center gap-4 py-2 pr-2 pl-4', className)}>
      {Icon && (
        <MaterialShape
          shape={shape}
          rotate={muted ? -20 : 0}
          fill={muted ? 'fill-surface-container-highest' : 'fill-secondary-container'}
          className={cn(
            'h-10 w-10 transition-colors duration-m3-short-4',
            muted ? 'text-outline' : 'text-on-secondary-container',
          )}
        >
          <Icon className="h-5 w-5" />
        </MaterialShape>
      )}
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'line-clamp-2 text-body-large leading-snug transition-colors duration-m3-short-4',
            muted ? 'text-on-surface-variant' : 'text-on-surface',
          )}
        >
          {label}
        </p>
        {description && (
          <p className="truncate text-body-medium text-on-surface-variant">{description}</p>
        )}
      </div>
      {trailing && <div className="flex shrink-0 items-center">{trailing}</div>}
      {dragHandle}
    </div>
  )
}
