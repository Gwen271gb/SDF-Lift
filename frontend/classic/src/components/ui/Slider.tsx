import { useSliderControl } from '../../../../src/lib/sliderControl'
import { cn } from '@/lib/utils'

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
  /** Text of the value bubble and of screen readers (default: the number). */
  formatValue?: (value: number) => string
  disabled?: boolean
  className?: string
}

/** Bento slider: thin track, white fill and a round white thumb that grows while dragged. */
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
  // Thumb centre, kept inside the track (thumb = 22px).
  const x = `calc(${fraction} * (100% - 22px) + 11px)`

  return (
    <div
      ref={ref}
      {...rootProps}
      className={cn(
        'group relative h-9 w-full cursor-pointer rounded-full select-none outline-none',
        'focus-visible:ring-2 focus-visible:ring-white/30',
        disabled && 'pointer-events-none opacity-40',
        className,
      )}
    >
      <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-white/[0.08]">
        <div className="h-full rounded-full bg-white" style={{ width: x }} />
      </div>
      <div
        className={cn(
          'absolute top-1/2 h-[22px] w-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_1px_6px_rgba(0,0,0,0.5)] transition-transform',
          dragging && 'scale-110',
        )}
        style={{ left: x }}
      />
      {dragging && (
        <div
          className="pointer-events-none absolute bottom-full mb-1 -translate-x-1/2 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-black tabular-nums"
          style={{ left: x }}
        >
          {formatValue(value)}
        </div>
      )}
    </div>
  )
}
