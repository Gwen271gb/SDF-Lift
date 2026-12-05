import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'
import { getCatalogLanguage } from '@/data/exerciseCatalog'

/** Material 3 theme scales, so tailwind-merge knows `text-body-large` is a size and `text-on-surface` a color. */
const M3_TYPE_SCALE = ['display', 'headline', 'title', 'body', 'label'].flatMap((role) =>
  ['large', 'medium', 'small'].flatMap((size) => [`${role}-${size}`, `${role}-${size}-emphasized`]),
)
const M3_COLORS = [
  'background', 'on-background', 'surface', 'surface-dim', 'surface-bright',
  'surface-container-lowest', 'surface-container-low', 'surface-container',
  'surface-container-high', 'surface-container-highest', 'surface-variant', 'surface-tint',
  'on-surface', 'on-surface-variant', 'inverse-surface', 'inverse-on-surface', 'inverse-primary',
  'outline', 'outline-variant', 'shadow', 'scrim',
  ...['primary', 'secondary', 'tertiary', 'error', 'success', 'warning'].flatMap((c) => [
    c, `on-${c}`, `${c}-container`, `on-${c}-container`,
  ]),
  'primary-fixed', 'primary-fixed-dim', 'on-primary-fixed', 'on-primary-fixed-variant',
]
const M3_RADII = [
  'none', 'extra-small', 'small', 'medium', 'large', 'large-increased', 'extra-large',
  'extra-large-increased', 'extra-extra-large', 'full',
].map((r) => `m3-${r}`)

const twMerge = extendTailwindMerge({
  extend: {
    theme: { text: M3_TYPE_SCALE, color: M3_COLORS, radius: M3_RADII },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Formats a number for the active UI language (name kept for existing callers). */
export function formatFrenchNumber(value: number): string {
  const en = getCatalogLanguage() === 'en'
  const out = new Intl.NumberFormat(en ? 'en-US' : 'fr-FR', {
    maximumFractionDigits: 1,
  }).format(value)
  return en ? out : out.replace(/\u202f/g, '.')
}
