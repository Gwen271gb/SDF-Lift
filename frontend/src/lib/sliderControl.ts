/**
 * Pointer + keyboard logic of a horizontal slider, shared by the Material
 * and classic slider components (each draws its own visuals).
 */
import {
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react'

export interface SliderControlOptions {
  value: number
  min: number
  max: number
  step?: number
  disabled?: boolean
  onChange: (value: number) => void
  /** Called once the finger is lifted (or after a keyboard change). */
  onChangeEnd?: (value: number) => void
  ariaLabel: string
  /** Spoken value, e.g. "70 %". */
  ariaValueText?: string
}

export interface SliderControl {
  ref: RefObject<HTMLDivElement | null>
  dragging: boolean
  /** Position of the value between 0 and 1. */
  fraction: number
  rootProps: HTMLAttributes<HTMLDivElement>
}

export function snapSliderValue(raw: number, min: number, max: number, step: number): number {
  const snapped = Math.round((raw - min) / step) * step + min
  const decimals = (String(step).split('.')[1] ?? '').length
  return Math.min(max, Math.max(min, Number(snapped.toFixed(decimals))))
}

export function useSliderControl({
  value,
  min,
  max,
  step = 1,
  disabled = false,
  onChange,
  onChangeEnd,
  ariaLabel,
  ariaValueText,
}: SliderControlOptions): SliderControl {
  const ref = useRef<HTMLDivElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const lastRef = useRef(value)

  const update = (next: number) => {
    if (next === lastRef.current) return
    lastRef.current = next
    onChange(next)
  }

  const fromClientX = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return value
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    return snapSliderValue(min + ratio * (max - min), min, max, step)
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return
    e.currentTarget.setPointerCapture(e.pointerId)
    lastRef.current = value
    setDragging(true)
    update(fromClientX(e.clientX))
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    update(fromClientX(e.clientX))
  }
  const end = () => {
    if (!dragging) return
    setDragging(false)
    onChangeEnd?.(lastRef.current)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return
    const big = step * 10
    const map: Record<string, number> = {
      ArrowRight: value + step,
      ArrowUp: value + step,
      ArrowLeft: value - step,
      ArrowDown: value - step,
      PageUp: value + big,
      PageDown: value - big,
      Home: min,
      End: max,
    }
    if (!(e.key in map)) return
    e.preventDefault()
    const next = snapSliderValue(map[e.key], min, max, step)
    lastRef.current = value
    update(next)
    onChangeEnd?.(next)
  }

  return {
    ref,
    dragging,
    fraction: max === min ? 0 : (value - min) / (max - min),
    rootProps: {
      role: 'slider',
      tabIndex: disabled ? -1 : 0,
      'aria-label': ariaLabel,
      'aria-valuemin': min,
      'aria-valuemax': max,
      'aria-valuenow': value,
      'aria-valuetext': ariaValueText,
      'aria-disabled': disabled || undefined,
      onPointerDown,
      onPointerMove,
      onPointerUp: end,
      onPointerCancel: end,
      onLostPointerCapture: end,
      onKeyDown,
      // Vertical scrolling still works when the finger starts on the slider.
      style: { touchAction: 'pan-y' },
    },
  }
}
