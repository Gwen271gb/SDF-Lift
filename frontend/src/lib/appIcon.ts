/**
 * App icon choices (Settings > App icon), shared by the Material and classic
 * interfaces. Most variants draw the same Motion mark (two stacked chevrons)
 * with their own colors; "summit" is its own drawing and "legacy" is the old
 * "SL" monogram.
 *
 * The choice is stored in `settings.appIcon` (same localStorage for both
 * interfaces) and applied to the page favicon and, in the Android app, to the
 * home screen icon (local `AppIcon` plugin, android/.../AppIconPlugin.java).
 */
import { Capacitor, registerPlugin } from '@capacitor/core'

interface AppIconPlugin {
  set(options: { id: AppIconId }): Promise<void>
}

const NativeAppIcon = registerPlugin<AppIconPlugin>('AppIcon')

export type AppIconId = 'original' | 'midnight' | 'blue' | 'mono' | 'summit' | 'legacy'

export const DEFAULT_APP_ICON: AppIconId = 'original'

/** Upper chevron (lighter, gradient in the original logo). 108×108 canvas. */
export const LOGO_TOP_PATH =
  'M30 50Q30 48 31.63 46.84L49.1 34.47Q54 31 58.9 34.47L76.37 46.84Q78 48 78 50L78 58L58.9 44.47Q54 41 49.1 44.47L30 58Z'
/** Lower chevron (solid). */
export const LOGO_BOTTOM_PATH =
  'M30 67Q30 65 31.63 63.84L49.1 51.47Q54 48 58.9 51.47L76.37 63.84Q78 65 78 67L78 72Q78 75 75.55 73.27L58.9 61.47Q54 58 49.1 61.47L32.45 73.27Q30 75 30 72Z'
/** Gradient line of the upper chevron. */
export const LOGO_GRADIENT = { x1: 30, y1: 31, x2: 78, y2: 58 } as const

export interface AppIconMarkColors {
  background: string
  /** Upper chevron: a solid color or a two-stop gradient. */
  top: string | readonly [string, string]
  /** Opacity of the upper chevron (monochrome variants). */
  topOpacity?: number
  bottom: string
}

/** A drawing of its own: solid shapes on a background (108×108 canvas). */
export interface AppIconShapes {
  background: string
  paths: ReadonlyArray<{ d: string; fill: string }>
}

export interface AppIconVariant {
  id: AppIconId
  label: string
  labelEn: string
  /** Colors of the chevron mark. */
  mark?: AppIconMarkColors
  /** Own drawing instead of the chevron mark. Neither = legacy monogram. */
  shapes?: AppIconShapes
}

/** "Élan Sommet": two parallel slopes and a small peak (fits the adaptive icon safe zone). */
export const SUMMIT_SHAPES: AppIconShapes = {
  background: '#0D0D10',
  paths: [
    { d: 'M28.8 74L50.4 38L54.9 45.5L37.8 74Z', fill: '#FFFFFF' },
    { d: 'M41.8 74L65.2 35L69.7 42.5L50.8 74Z', fill: '#2F86FF' },
    { d: 'M67.6 53.1L71.8 46L79.3 58.5L70.8 58.5Z', fill: '#2F86FF' },
  ],
}

export const APP_ICON_VARIANTS: readonly AppIconVariant[] = [
  {
    id: 'original',
    label: 'Original',
    labelEn: 'Original',
    mark: { background: '#FFFFFF', top: ['#60A5FA', '#C7DDFE'], bottom: '#1D4ED8' },
  },
  {
    id: 'midnight',
    label: 'Nuit',
    labelEn: 'Midnight',
    mark: { background: '#0D0D10', top: ['#60A5FA', '#C7DDFE'], bottom: '#3B82F6' },
  },
  {
    id: 'blue',
    label: 'Bleu',
    labelEn: 'Blue',
    mark: { background: '#1D4ED8', top: ['#93C5FD', '#DBEAFE'], bottom: '#FFFFFF' },
  },
  {
    id: 'mono',
    label: 'Mono',
    labelEn: 'Mono',
    mark: { background: '#000000', top: '#FFFFFF', topOpacity: 0.55, bottom: '#FFFFFF' },
  },
  { id: 'summit', label: 'Sommet', labelEn: 'Summit', shapes: SUMMIT_SHAPES },
  { id: 'legacy', label: 'Historique', labelEn: 'Legacy' },
]

export function isAppIconId(value: unknown): value is AppIconId {
  return APP_ICON_VARIANTS.some((v) => v.id === value)
}

export function getAppIconVariant(id: unknown): AppIconVariant {
  return APP_ICON_VARIANTS.find((v) => v.id === id) ?? APP_ICON_VARIANTS[0]
}

/** Standalone SVG of an icon (full-bleed square, 108×108), e.g. for the favicon. */
export function appIconSvg(id: AppIconId, { rounded = false }: { rounded?: boolean } = {}): string {
  const radius = rounded ? 24 : 0
  const variant = getAppIconVariant(id)
  const open = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108">'
  if (variant.shapes) {
    return (
      open +
      `<rect width="108" height="108" rx="${radius}" fill="${variant.shapes.background}"/>` +
      variant.shapes.paths.map((p) => `<path d="${p.d}" fill="${p.fill}"/>`).join('') +
      '</svg>'
    )
  }
  if (!variant.mark) {
    return (
      open +
      `<rect width="108" height="108" rx="${radius}" fill="#0D0D10"/>` +
      '<text x="54" y="67.5" text-anchor="middle" font-family="Inter,Segoe UI,system-ui,sans-serif" font-size="40" font-weight="800" letter-spacing="-1" fill="#FFFFFF">SL</text></svg>'
    )
  }
  const { background, top, topOpacity, bottom } = variant.mark
  const gradient = Array.isArray(top)
    ? `<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${LOGO_GRADIENT.x1}" y1="${LOGO_GRADIENT.y1}" x2="${LOGO_GRADIENT.x2}" y2="${LOGO_GRADIENT.y2}"><stop offset="0" stop-color="${top[0]}"/><stop offset="1" stop-color="${top[1]}"/></linearGradient></defs>`
    : ''
  const topFill = Array.isArray(top) ? 'url(#g)' : top
  return (
    open +
    gradient +
    `<rect width="108" height="108" rx="${radius}" fill="${background}"/>` +
    `<path d="${LOGO_TOP_PATH}" fill="${topFill}"${topOpacity !== undefined ? ` fill-opacity="${topOpacity}"` : ''}/>` +
    `<path d="${LOGO_BOTTOM_PATH}" fill="${bottom}"/></svg>`
  )
}

export function appIconDataUrl(id: AppIconId): string {
  return `data:image/svg+xml,${encodeURIComponent(appIconSvg(id, { rounded: true }))}`
}

/**
 * Shows the chosen icon as the page favicon and, in the Android app, as the
 * home screen icon (applied by Android once the app goes to the background).
 */
export function applyAppIcon(id: unknown): void {
  if (typeof document === 'undefined') return
  const iconId = getAppIconVariant(id).id
  if (Capacitor.isNativePlatform()) {
    NativeAppIcon.set({ id: iconId }).catch(() => {
      // APK built before the AppIcon plugin: only the in-app logo changes.
    })
  }
  const href = appIconDataUrl(iconId)
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  link.type = 'image/svg+xml'
  link.href = href
}

/** Applies the icon saved in the app state (sync, before React renders). */
export function applyStoredAppIcon(): void {
  let id: unknown
  try {
    const raw = localStorage.getItem('sdf_lift_app_state_v2')
    id = raw ? JSON.parse(raw)?.settings?.appIcon : undefined
  } catch {
    // Corrupted or unavailable storage: default icon.
  }
  applyAppIcon(id)
}
