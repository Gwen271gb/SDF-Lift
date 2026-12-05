import { useReducedMotion } from 'motion/react'
import { radius, springs, type ShapeKey } from '@/theme'

interface PressShapeOptions {
  /** Component height in px (resolves `corner-full`). */
  height: number
  rest: ShapeKey | { shape: string }
  pressed: ShapeKey | { shape: string }
  disabled?: boolean
}

/**
 * M3 Expressive "shape morph on press": the container corner radius springs
 * from its rest shape to the (squarer) pressed shape while it is held.
 * Returns props for a `motion.*` element.
 */
export function usePressShape({ height, rest, pressed, disabled }: PressShapeOptions) {
  const reduceMotion = useReducedMotion()
  const restRadius = radius(rest, height)
  return {
    initial: false,
    animate: { borderRadius: restRadius },
    whileTap: disabled || reduceMotion ? undefined : { borderRadius: radius(pressed, height) },
    transition: springs.fastSpatial,
    style: { borderRadius: restRadius },
  } as const
}
