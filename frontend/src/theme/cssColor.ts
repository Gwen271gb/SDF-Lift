/**
 * Color roles for places that need a color *value* instead of a Tailwind class
 * (SVG / chart props, inline styles, canvas).
 */
export type ColorRole =
  | 'surface'
  | 'surface-container-lowest'
  | 'surface-container-low'
  | 'surface-container'
  | 'surface-container-high'
  | 'surface-container-highest'
  | 'on-surface'
  | 'on-surface-variant'
  | 'outline'
  | 'outline-variant'
  | 'primary'
  | 'on-primary'
  | 'secondary'
  | 'tertiary'
  | 'error'
  | 'success'
  | 'warning'
  | 'scrim'
  | 'inverse-surface'
  | 'inverse-on-surface'
  | 'inverse-primary'

/** CSS value for a role, optionally translucent: `themeColor('on-surface', 0.12)`. */
export function themeColor(role: ColorRole, alpha = 1): string {
  const v = `var(--md-sys-color-${role})`
  return alpha >= 1 ? v : `color-mix(in srgb, ${v} ${+(alpha * 100).toFixed(2)}%, transparent)`
}

/** Resolved color (e.g. `#e6e0e9`) for APIs that cannot read CSS variables, like canvas. */
export function resolveThemeColor(role: ColorRole, alpha = 1): string {
  const hex = getComputedStyle(document.documentElement)
    .getPropertyValue(`--md-sys-color-${role}`)
    .trim()
  if (alpha >= 1 || !/^#[0-9a-f]{6}$/i.test(hex)) return hex
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}
