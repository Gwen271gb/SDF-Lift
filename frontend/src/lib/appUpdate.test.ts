import { describe, expect, it } from 'vitest'
import { compareVersions, formatTimeAgo, parseVersion, releaseFromGithub } from '@/lib/appUpdate'

describe('appUpdate versions', () => {
  it('parses tags with or without v and missing parts', () => {
    expect(parseVersion('v1.2.3')).toEqual([1, 2, 3])
    expect(parseVersion('0.10')).toEqual([0, 10, 0])
    expect(parseVersion('1.2.3-beta')).toEqual([1, 2, 3])
    expect(parseVersion('dev-abc')).toBeNull()
  })

  it('compares numerically, not as text', () => {
    expect(compareVersions('0.1.10', '0.1.9')).toBeGreaterThan(0)
    expect(compareVersions('v0.2.0', '0.1.99')).toBeGreaterThan(0)
    expect(compareVersions('0.1.1', 'v0.1.1')).toBe(0)
    expect(compareVersions('0.1.0', '0.1.1')).toBeLessThan(0)
    expect(compareVersions('garbage', '0.1.1')).toBe(0)
  })
})

describe('releaseFromGithub', () => {
  const base = {
    tag_name: 'v0.2.0',
    name: '',
    html_url: 'https://github.com/x/y/releases/tag/v0.2.0',
    body: 'notes',
    published_at: '2026-12-05T10:00:00Z',
    draft: false,
    prerelease: false,
  }

  it('prefers a signed APK over a debug one', () => {
    const r = releaseFromGithub({
      ...base,
      assets: [
        { name: 'SDF-Lift-v0.2.0-debug.apk', browser_download_url: 'debug', size: 1 },
        { name: 'SDF-Lift-v0.2.0.apk', browser_download_url: 'release', size: 2 },
        { name: 'notes.txt', browser_download_url: 'txt', size: 3 },
      ],
    })
    expect(r.version).toBe('0.2.0')
    expect(r.name).toBe('v0.2.0')
    expect(r.apkUrl).toBe('release')
    expect(r.apkSizeBytes).toBe(2)
  })

  it('falls back to a debug APK, or none', () => {
    expect(
      releaseFromGithub({
        ...base,
        assets: [{ name: 'a-debug.apk', browser_download_url: 'debug', size: 1 }],
      }).apkUrl,
    ).toBe('debug')
    expect(releaseFromGithub({ ...base, assets: [] }).apkUrl).toBeNull()
  })
})

describe('formatTimeAgo', () => {
  it('formats minutes and hours in French', () => {
    const now = 1_000_000_000_000
    // Intl uses (narrow) no-break spaces in French.
    const ago = (ts: number) => formatTimeAgo(ts, 'fr-FR', now).replace(/\s/g, ' ')
    expect(ago(now - 25 * 60_000)).toBe('il y a 25 min')
    expect(ago(now - 3 * 3_600_000)).toBe('il y a 3 h')
  })
})
