import type { CSSProperties, ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'
import { springs } from '@/theme'
import { materialShapePath, type MaterialShapeName } from '@/theme/shapes/materialShapes'

export type { MaterialShapeName }

const maskCache = new Map<MaterialShapeName, string>()

/** CSS mask that crops any element (image, avatar, gradient…) to a Material shape. */
export function shapeMask(shape: MaterialShapeName): CSSProperties {
  let url = maskCache.get(shape)
  if (!url) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${materialShapePath(shape, 100)}"/></svg>`
    url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
    maskCache.set(shape, url)
  }
  return {
    maskImage: url,
    WebkitMaskImage: url,
    maskSize: '100% 100%',
    WebkitMaskSize: '100% 100%',
    maskRepeat: 'no-repeat',
    WebkitMaskRepeat: 'no-repeat',
  }
}

export interface MaterialShapeProps {
  shape: MaterialShapeName
  /** Fill color class of the shape, e.g. `fill-primary-container`. */
  fill?: string
  /** Fill as a CSS color (e.g. a workout color), instead of a class. */
  fillColor?: string
  /** Text color / layout classes of the wrapper (size, content color…). */
  className?: string
  /** Rotation of the shape (degrees). Animated with an Expressive spring. Content stays upright. */
  rotate?: number
  /** Slow continuous spin (decoration). */
  spin?: boolean
  children?: ReactNode
  style?: CSSProperties
}

/**
 * Material 3 Expressive shape container: the shape (cookie, clover, sunny…)
 * is drawn behind the content and can rotate while the content stays straight.
 */
export function MaterialShape({
  shape,
  fill = 'fill-primary-container',
  fillColor,
  className,
  rotate = 0,
  spin = false,
  children,
  style,
}: MaterialShapeProps) {
  const reduce = useReducedMotion()
  return (
    <span className={cn('relative inline-flex shrink-0 items-center justify-center', className)} style={style}>
      <motion.svg
        aria-hidden="true"
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
        initial={false}
        animate={spin && !reduce ? { rotate: [rotate, rotate + 360] } : { rotate }}
        transition={
          spin && !reduce
            ? { duration: 24, ease: 'linear', repeat: Infinity }
            : springs.defaultSpatial
        }
      >
        <path
          d={materialShapePath(shape)}
          className={fillColor ? undefined : fill}
          style={fillColor ? { fill: fillColor } : undefined}
        />
      </motion.svg>
      {children !== undefined && <span className="relative z-10 flex items-center justify-center">{children}</span>}
    </span>
  )
}
