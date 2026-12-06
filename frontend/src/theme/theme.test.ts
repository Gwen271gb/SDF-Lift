import { describe, expect, it } from 'vitest'
import { cn } from '@/lib/utils'
import { buildColorScheme, buildDataColors, DEFAULT_THEME, SEED_PRESETS } from '@/theme/color'
import { springs } from '@/theme/motion'
import { radius } from '@/theme/shape'

describe('M3 theme', () => {
  it('chart colors follow the theme by default and a custom seed when asked', () => {
    expect(buildDataColors({ mode: 'theme', seed: '#FF6A3D', style: 'vibrant' })).toEqual({
      primary: 'var(--md-sys-color-primary)',
      secondary: 'var(--md-sys-color-tertiary)',
      tertiary: 'var(--md-sys-color-secondary)',
    })
    const scheme = buildColorScheme({ seed: '#FF6A3D', style: 'vibrant' })
    const custom = buildDataColors({ mode: 'custom', seed: '#FF6A3D', style: 'vibrant' })
    expect(custom.primary).toBe(scheme['primary'])
    expect(custom.secondary).toBe(scheme['tertiary'])
    // An invalid custom seed falls back to the theme.
    expect(buildDataColors({ mode: 'custom', seed: 'nope', style: 'vibrant' }).primary).toBe(
      'var(--md-sys-color-primary)',
    )
  })


  it('generates every color role for each preset and style', () => {
    for (const { hex } of SEED_PRESETS) {
      for (const style of ['tonal', 'vibrant', 'expressive'] as const) {
        const colors = buildColorScheme({ seed: hex, style })
        for (const role of ['surface', 'on-surface', 'primary', 'on-primary', 'success', 'on-error-container']) {
          expect(colors[role]).toMatch(/^#[0-9a-f]{6}$/)
        }
      }
    }
  })

  it('falls back to the default seed on invalid input', () => {
    expect(buildColorScheme({ seed: 'nope', style: 'vibrant' })).toEqual(buildColorScheme(DEFAULT_THEME))
  })

  it('converts Compose damping ratios to motion damping', () => {
    // fast spatial: ratio 0.6, stiffness 800 -> 0.6 * 2 * sqrt(800)
    expect(springs.fastSpatial).toMatchObject({ type: 'spring', stiffness: 800 })
    expect((springs.fastSpatial as { damping: number }).damping).toBeCloseTo(33.94, 1)
  })

  it('resolves token shapes to radii', () => {
    expect(radius('corner-small')).toBe(8)
    expect(radius({ shape: 'corner-full' }, 40)).toBe(20)
  })

  it('keeps M3 type scale and color classes apart in cn()', () => {
    expect(cn('text-body-small text-on-surface')).toBe('text-body-small text-on-surface')
    expect(cn('text-body-small', 'text-title-large')).toBe('text-title-large')
    expect(cn('text-on-surface', 'text-primary')).toBe('text-primary')
    expect(cn('rounded-full', 'rounded-m3-small')).toBe('rounded-m3-small')
  })
})
