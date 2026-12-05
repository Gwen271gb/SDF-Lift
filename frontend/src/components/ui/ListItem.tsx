import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface ListItemProps {
  /** Leading visual: icon on a shape, number, avatar… */
  leading?: ReactNode
  headline: ReactNode
  supporting?: ReactNode
  /** Right-hand content: value, badges, buttons (stay separately tappable). */
  trailing?: ReactNode
  /** Makes the main part (leading + text) tappable. */
  onClick?: () => void
  className?: string
}

/**
 * M3 list item (one item of an `m3-list` segmented list): leading visual,
 * headline, supporting text and trailing content. With `onClick`, the main
 * part is a button and the trailing buttons stay separate (no nested buttons).
 */
export function ListItem({ leading, headline, supporting, trailing, onClick, className }: ListItemProps) {
  const main = (
    <>
      {leading}
      <div className="min-w-0 flex-1">
        <div className="text-body-large text-on-surface">{headline}</div>
        {supporting && <div className="text-body-medium text-on-surface-variant">{supporting}</div>}
      </div>
    </>
  )
  return (
    <div className={cn('flex min-h-14 items-center', className)}>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="state-layer flex min-w-0 flex-1 items-center gap-4 self-stretch py-2.5 pl-4 text-left"
        >
          {main}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-4 py-2.5 pl-4">{main}</div>
      )}
      <div className={cn('flex shrink-0 items-center gap-1.5', trailing ? 'pr-2 pl-2' : 'pr-4')}>{trailing}</div>
    </div>
  )
}
