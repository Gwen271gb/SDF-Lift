import { describe, expect, it } from 'vitest'
import { cn } from '@/lib/utils'
import { argbFromHex, Hct, hexFromArgb } from '@material/material-color-utilities'
import { buildColorScheme, buildDataColors, buildMuscleHeat } from '@/theme/color'
import { DEFAULT_THEME, SEED_PRESETS } from '@/theme/options'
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

  it('keeps the soft muscle ramp by default and spreads it in expressive mode', () => {
    const base = { mode: 'theme' as const, seed: '', style: 'vibrant' as const, themeSeed: '#7C5CFF' }
    const soft = buildMuscleHeat(base)
    expect(soft[1]).toContain('30%')
    expect(soft[4]).toBe('var(--data-color-primary)')
    expect(buildMuscleHeat({ ...base, contrast: 'soft' })).toEqual(soft)

    const expressive = buildMuscleHeat({ ...base, contrast: 'expressive' })
    expect(expressive).toHaveLength(5)
    // From a neutral grey to the vivid chosen color: always more colored and never darker.
    for (const seed of SEED_PRESETS.map((p) => p.hex).filter((hex) => hex !== '#8E8E93')) {
      const ramp = buildMuscleHeat({ ...base, themeSeed: seed, contrast: 'expressive' }).map((hex) =>
        Hct.fromInt(argbFromHex(hex)),
      )
      expect(ramp[0].chroma).toBeLessThan(6)
      for (let i = 1; i < ramp.length; i++) {
        expect(ramp[i].chroma - ramp[i - 1].chroma).toBeGreaterThan(8)
        expect(ramp[i].tone).toBeGreaterThanOrEqual(ramp[i - 1].tone)
      }
      // Same hue as the chosen color, and the top is the main chart color.
      expect(Math.abs(ramp[4].hue - Hct.fromInt(argbFromHex(seed)).hue)).toBeLessThan(6)
      expect(buildDataColors({ ...base, themeSeed: seed, contrast: 'expressive' }).primary).toBe(
        hexFromArgb(ramp[4].toInt()),
      )
    }
    // Expressive chart series are concrete, boosted colors.
    expect(buildDataColors({ ...base, contrast: 'expressive' }).primary).toMatch(/^#[0-9a-f]{6}$/)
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
