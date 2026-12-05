import { AnimatePresence, motion } from 'motion/react'
import { useSliderControl } from '@/lib/sliderControl'
import { cn } from '@/lib/utils'
import { springs } from '@/theme'

export interface SliderProps {
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  /** Called once the finger is lifted. */
  onChangeEnd?: (value: number) => void
  /** Accessible name. */
  label: string
  /** Text of the value indicator and of screen readers (default: the number). */
  formatValue?: (value: number) => string
  disabled?: boolean
  className?: string
}

const TRACK = 16
const HANDLE_H = 44
const GAP = 6

/**
 * Material 3 Expressive slider (XS): thick rounded track split by a thin
 * vertical handle with a gap on each side, a stop dot at the end of the
 * inactive track and a value bubble while dragging.
 */
export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  onChangeEnd,
  label,
  formatValue = (v) => String(v),
  disabled = false,
  className,
}: SliderProps) {
  const { ref, dragging, fraction, rootProps } = useSliderControl({
    value,
    min,
    max,
    step,
    disabled,
    onChange,
    onChangeEnd,
    ariaLabel: label,
    ariaValueText: formatValue(value),
  })
  const handleW = dragging ? 2 : 4
  // Handle centre, kept inside the track.
  const x = `(${fraction} * (100% - 4px) + 2px)`

  return (
    <div
      ref={ref}
      {...rootProps}
      className={cn(
        'relative w-full cursor-pointer rounded-lg select-none outline-none',
        'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary',
        disabled && 'pointer-events-none opacity-[0.38]',
        className,
      )}
      style={{ ...rootProps.style, height: HANDLE_H }}
    >
      {/* Active track */}
      <div
        className="absolute top-1/2 left-0 -translate-y-1/2 rounded-l-full rounded-r-[2px] bg-primary"
        style={{ height: TRACK, width: `max(0px, calc(${x} - ${handleW / 2 + GAP}px))` }}
      />
      {/* Inactive track + stop indicator */}
      <div
        className="absolute top-1/2 right-0 -translate-y-1/2 rounded-l-[2px] rounded-r-full bg-secondary-container"
        style={{ height: TRACK, left: `min(100%, calc(${x} + ${handleW / 2 + GAP}px))` }}
      >
        <span className="absolute top-1/2 right-[6px] h-1 w-1 -translate-y-1/2 rounded-full bg-on-secondary-container" />
      </div>
      {/* Handle */}
      <motion.div
        data-handle
        className="absolute top-0 rounded-full bg-primary"
        initial={false}
        animate={{ width: handleW }}
        transition={springs.fastSpatial}
        style={{ height: HANDLE_H, left: `calc(${x})`, translateX: '-50%' }}
      />
      {/* Value indicator */}
      <AnimatePresence>
        {dragging && (
          <motion.div
            initial={{ opacity: 0, scale: 0.6, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.6, y: 6 }}
            transition={springs.fastSpatial}
            className="pointer-events-none absolute bottom-full mb-1 rounded-full bg-inverse-surface px-3 py-1.5 text-label-large text-inverse-on-surface tabular-nums"
            style={{ left: `calc(${x})`, translateX: '-50%' }}
          >
            {formatValue(value)}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
