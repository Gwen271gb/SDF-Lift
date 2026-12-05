import { useLayoutEffect, useRef, useState } from 'react'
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
 * The amplitude is flattened near 0 % and 100 %, like `indicatorAmplitude`.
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
  const amp = p <= 0.1 || p >= 0.95 ? 0 : amplitude
  const height = thickness + amplitude * 2
  const mid = height / 2
  const half = thickness / 2
  const gap = T.TrackActiveSpace
  const activeEnd = Math.max(0, p * width)
  const trackStart = Math.min(width, activeEnd + (p > 0 ? gap + thickness : 0))

  // Wave path longer than needed so it can travel one wavelength.
  let wave = `M${-wavelength} ${mid}`
  const steps = Math.ceil((width + 2 * wavelength) / (wavelength / 2))
  for (let i = 0; i < steps; i++) {
    const x0 = -wavelength + (i * wavelength) / 2
    const dir = i % 2 === 0 ? -1 : 1
    wave += ` Q${x0 + wavelength / 4} ${mid + dir * amp * 2} ${x0 + wavelength / 2} ${mid}`
  }
  const clipId = useRef(`wavy-${Math.random().toString(36).slice(2)}`).current

  return (
    <div ref={ref} className={cn('w-full', className)} style={{ height }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}>
      {width > 0 && (
        <svg width={width} height={height} className="block overflow-visible" fill="none">
          <defs>
            <clipPath id={clipId}>
              <rect x={-half} y={-amplitude * 2} width={Math.max(0, activeEnd)} height={height + amplitude * 4} />
            </clipPath>
          </defs>
          {/* Track */}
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
          {p > 0 && (
            <g clipPath={`url(#${clipId})`}>
              <path
                d={wave}
                strokeWidth={thickness}
                strokeLinecap="round"
                className={cn(indicatorClassName, animated && !reduce && amp > 0 && 'animate-wavy')}
                style={{ ['--wavy-wl' as string]: `${wavelength}px` }}
              />
            </g>
          )}
        </svg>
      )}
    </div>
  )
}
