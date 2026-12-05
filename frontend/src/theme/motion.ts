/**
 * Material 3 Expressive motion scheme for the `motion` library.
 *
 * Values come from the official tokens (ExpressiveMotionTokens /
 * StandardMotionTokens). Compose describes springs with a damping *ratio*;
 * `motion` wants the absolute damping coefficient: c = ratio * 2 * sqrt(k * m).
 *
 * - spatial springs: position, size, shape (they may overshoot = "bouncy")
 * - effects springs: color, opacity (never overshoot)
 */
import type { Transition } from 'motion/react'
import { ExpressiveMotion, StandardMotion, Motion } from '@/theme/m3/tokens.generated'

type Speed = 'Fast' | 'Default' | 'Slow'
type Kind = 'Spatial' | 'Effects'
type Tokens = Record<keyof typeof ExpressiveMotion, number>

function spring(tokens: Tokens, speed: Speed, kind: Kind): Transition {
  const stiffness = tokens[`Spring${speed}${kind}Stiffness`]
  const ratio = tokens[`Spring${speed}${kind}Damping`]
  return { type: 'spring', stiffness, damping: ratio * 2 * Math.sqrt(stiffness), mass: 1 }
}

function scheme(tokens: Tokens) {
  return {
    fastSpatial: spring(tokens, 'Fast', 'Spatial'),
    defaultSpatial: spring(tokens, 'Default', 'Spatial'),
    slowSpatial: spring(tokens, 'Slow', 'Spatial'),
    fastEffects: spring(tokens, 'Fast', 'Effects'),
    defaultEffects: spring(tokens, 'Default', 'Effects'),
    slowEffects: spring(tokens, 'Slow', 'Effects'),
  }
}

/** Expressive springs (bouncy): the default for the app. */
export const springs = scheme(ExpressiveMotion)
/** Standard springs (no visible bounce), for utilitarian transitions. */
export const standardSprings = scheme(StandardMotion)

/** Emphasized easing curves and durations, for CSS-like tweens. */
export const easing = {
  emphasized: Motion.EasingEmphasizedCubicBezier,
  emphasizedDecelerate: Motion.EasingEmphasizedDecelerateCubicBezier,
  emphasizedAccelerate: Motion.EasingEmphasizedAccelerateCubicBezier,
  standard: Motion.EasingStandardCubicBezier,
} as const
