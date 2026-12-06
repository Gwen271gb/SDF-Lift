import { useId, type CSSProperties } from 'react'
import {
  getAppIconVariant,
  LOGO_BOTTOM_PATH,
  LOGO_GRADIENT,
  LOGO_TOP_PATH,
  type AppIconId,
} from '../../lib/appIcon'

export interface AppLogoProps {
  /** Icon variant to draw (default: the original logo). */
  icon?: AppIconId
  /** Drawn as a full-bleed square: the parent crops it (shape mask, rounded corners…). */
  className?: string
  style?: CSSProperties
  /** Accessible name; decorative when omitted. */
  title?: string
}

/**
 * The Motion app icon as inline SVG. Theme-agnostic (no design tokens), so
 * both the Material and the classic interfaces use it.
 */
export function AppLogo({ icon, className, style, title }: AppLogoProps) {
  // useId may contain characters that break `url(#…)` references.
  const gradientId = `app-logo-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const variant = getAppIconVariant(icon)
  const a11y = title
    ? { role: 'img' as const, 'aria-label': title }
    : { 'aria-hidden': true as const }

  if (variant.shapes) {
    return (
      <svg viewBox="0 0 108 108" className={className} style={style} {...a11y}>
        <rect width="108" height="108" fill={variant.shapes.background} />
        {variant.shapes.paths.map((p) => (
          <path key={p.d} d={p.d} fill={p.fill} />
        ))}
      </svg>
    )
  }

  if (!variant.mark) {
    return (
      <svg viewBox="0 0 108 108" className={className} style={style} {...a11y}>
        <rect width="108" height="108" fill="#0D0D10" />
        <text
          x="54"
          y="67.5"
          textAnchor="middle"
          fontFamily="Inter, Segoe UI, system-ui, sans-serif"
          fontSize="40"
          fontWeight="800"
          letterSpacing="-1"
          fill="#FFFFFF"
        >
          SL
        </text>
      </svg>
    )
  }

  const { background, top, topOpacity, bottom } = variant.mark
  return (
    <svg viewBox="0 0 108 108" className={className} style={style} {...a11y}>
      {Array.isArray(top) && (
        <defs>
          <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" {...LOGO_GRADIENT}>
            <stop offset="0" stopColor={top[0]} />
            <stop offset="1" stopColor={top[1]} />
          </linearGradient>
        </defs>
      )}
      <rect width="108" height="108" fill={background} />
      <path
        d={LOGO_TOP_PATH}
        fill={Array.isArray(top) ? `url(#${gradientId})` : (top as string)}
        fillOpacity={topOpacity}
      />
      <path d={LOGO_BOTTOM_PATH} fill={bottom} />
    </svg>
  )
}
