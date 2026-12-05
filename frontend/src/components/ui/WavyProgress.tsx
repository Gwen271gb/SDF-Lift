import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'
import { LinearProgressIndicator as T } from '@/theme/m3/tokens.generated'

export interface WavyProgressProps {
  /** 0..1 */
  progress: number
  /** Stroke thickness in px (token: 4). */
  thickness?: number
  /** Wave amplitude in px (token: 3). */
  amplitude?: number
  /** Wavelength in px (token: 40). */
  wavelength?: number
  /** Animate the wave (it travels while active, e.g. a running timer). */
  animated?: boolean
  /** Color classes: indicator `stroke-*`, track `stroke-*`. */
  indicatorClassName?: string
  trackClassName?: string
  className?: string
}

/**
 * Material 3 Expressive linear wavy progress indicator (WavyProgressIndicator.kt):
 * a wavy active indicator, a gap, a flat track and a stop dot at the end.
 * The wave amplitude eases in at the start and eases out before the gap, so
 * the indicator lands smoothly on the track line instead of being cut mid-wave.
 */
export function WavyProgress({
  progress,
  thickness = T.ActiveThickness,
  amplitude = T.ActiveWaveAmplitude,
  wavelength = T.ActiveWaveWavelength,
  animated = true,
  indicatorClassName = 'stroke-primary',
  trackClassName = 'stroke-secondary-container',
  className,
}: WavyProgressProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [phase, setPhase] = useState(0)
  const reduce = useReducedMotion()

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(el)
    setWidth(el.getBoundingClientRect().width)
    return () => ro.disconnect()
  }, [])

  const p = Math.min(1, Math.max(0, progress))
  const height = thickness + amplitude * 2
  const mid = height / 2
  const half = thickness / 2
  const gap = T.TrackActiveSpace
  const activeEnd = Math.max(0, p * width)
  const trackStart = Math.min(width, activeEnd + (p > 0 ? gap + thickness : 0))
  const moving = animated && !reduce && p > 0 && p < 1

  // Travelling wave: one wavelength every ~1.2 s while active.
  useEffect(() => {
    if (!moving) return
    let raf = 0
    const start = performance.now()
    const loop = (now: number) => {
      setPhase(((now - start) / 1200) % 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [moving])

  // Sampled sine; the envelope tapers the amplitude over ~3/4 wavelength at both ends.
  const ease = wavelength * 0.75
  let wave = ''
  if (activeEnd > half) {
    const from = half
    const to = activeEnd - half
    const n = Math.max(2, Math.ceil((to - from) / 2))
    for (let i = 0; i <= n; i++) {
      const x = from + ((to - from) * i) / n
      const env = Math.max(0, Math.min(1, (x - from) / ease, (to - x) / ease))
      const y = mid + amplitude * env * Math.sin((x / wavelength - phase) * Math.PI * 2)
      wave += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(2)}`
    }
  }

  return (
    <div ref={ref} className={cn('w-full', className)} style={{ height }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}>
      {width > 0 && (
        <svg width={width} height={height} className="block overflow-visible" fill="none">
          {/* Flat track */}
          {trackStart < width - half && (
            <line
              x1={trackStart + half}
              x2={width - half}
              y1={mid}
              y2={mid}
              strokeWidth={thickness}
              strokeLinecap="round"
              className={trackClassName}
            />
          )}
          {/* Stop indicator */}
          <circle cx={width - half} cy={mid} r={T.StopSize / 2} className={indicatorClassName.replace(/stroke-/g, 'fill-')} />
          {/* Active wavy indicator */}
          {wave && (
            <path
              d={wave}
              strokeWidth={thickness}
              strokeLinecap="round"
              strokeLinejoin="round"
              className={indicatorClassName}
            />
          )}
        </svg>
      )}
    </div>
  )
}
