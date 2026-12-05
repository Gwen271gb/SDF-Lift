/** Material 3 shape scale (corner radii in px) from the official tokens. */
import { Shape } from '@/theme/m3/tokens.generated'

export type ShapeKey =
  | 'corner-none'
  | 'corner-extra-small'
  | 'corner-small'
  | 'corner-medium'
  | 'corner-large'
  | 'corner-large-increased'
  | 'corner-extra-large'
  | 'corner-extra-large-increased'
  | 'corner-extra-extra-large'
  | 'corner-full'

const RADIUS: Record<ShapeKey, number> = {
  'corner-none': 0,
  'corner-extra-small': Shape.CornerValueExtraSmall,
  'corner-small': Shape.CornerValueSmall,
  'corner-medium': Shape.CornerValueMedium,
  'corner-large': Shape.CornerValueLarge,
  'corner-large-increased': Shape.CornerValueLargeIncreased,
  'corner-extra-large': Shape.CornerValueExtraLarge,
  'corner-extra-large-increased': Shape.CornerValueExtraLargeIncreased,
  'corner-extra-extra-large': Shape.CornerValueExtraExtraLarge,
  // A "full" corner is half the component height; callers pass that height.
  'corner-full': Number.POSITIVE_INFINITY,
}

/**
 * Corner radius in px for a token shape. `corner-full` needs the component
 * height to return a finite, animatable value.
 */
export function radius(shape: ShapeKey | { shape: string }, height = 0): number {
  const key = (typeof shape === 'string' ? shape : shape.shape) as ShapeKey
  const r = RADIUS[key] ?? 0
  return Number.isFinite(r) ? r : height / 2
}
