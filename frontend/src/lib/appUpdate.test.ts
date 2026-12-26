import { describe, expect, it } from 'vitest'
import {
  compareVersions,
  formatTimeAgo,
  isTrustedApkUrl,
  isTrustedReleaseUrl,
  parseVersion,
  releaseFromGithub,
  RELEASES_PAGE_URL,
} from '@/lib/appUpdate'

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
    html_url: 'https://github.com/Gwen271gb/SDF-Lift/releases/tag/v0.2.0',
    body: 'notes',
    published_at: '2026-12-05T10:00:00Z',
    draft: false,
    prerelease: false,
  }
  const dl = (name: string) =>
    `https://github.com/Gwen271gb/SDF-Lift/releases/download/v0.2.0/${name}`

  it('prefers a signed APK over a debug one', () => {
    const r = releaseFromGithub({
      ...base,
      assets: [
        { name: 'Motion-v0.2.0-debug.apk', browser_download_url: dl('Motion-v0.2.0-debug.apk'), size: 1 },
        { name: 'Motion-v0.2.0.apk', browser_download_url: dl('Motion-v0.2.0.apk'), size: 2 },
        { name: 'notes.txt', browser_download_url: dl('notes.txt'), size: 3 },
      ],
    })
    expect(r.version).toBe('0.2.0')
    expect(r.name).toBe('v0.2.0')
    expect(r.apkUrl).toBe(dl('Motion-v0.2.0.apk'))
    expect(r.apkSizeBytes).toBe(2)
  })

  it('falls back to a debug APK, or none', () => {
    expect(
      releaseFromGithub({
        ...base,
        assets: [{ name: 'a-debug.apk', browser_download_url: dl('a-debug.apk'), size: 1 }],
      }).apkUrl,
    ).toBe(dl('a-debug.apk'))
    expect(releaseFromGithub({ ...base, assets: [] }).apkUrl).toBeNull()
  })

  it('rejects untrusted or non-GitHub release and APK URLs', () => {
    const r = releaseFromGithub({
      ...base,
      html_url: 'javascript:alert(1)',
      assets: [
        { name: 'Motion-v0.2.0.apk', browser_download_url: 'https://evil.example/Motion.apk', size: 1 },
        {
          name: 'Motion-v0.2.0-other.apk',
          browser_download_url: 'https://github.com/attacker/other/releases/download/v1/a.apk',
          size: 1,
        },
      ],
    })
    expect(r.htmlUrl).toBe(RELEASES_PAGE_URL)
    expect(r.apkUrl).toBeNull()
    expect(isTrustedReleaseUrl('https://github.com/Gwen271gb/SDF-Lift/releases/tag/v1.0.0')).toBe(true)
    expect(isTrustedReleaseUrl('https://github.com/Gwen271gb/SDF-Lift/releases/../../evil')).toBe(false)
    expect(isTrustedApkUrl('http://github.com/Gwen271gb/SDF-Lift/releases/download/v1/a.apk')).toBe(false)
    expect(isTrustedApkUrl('https://user@github.com/Gwen271gb/SDF-Lift/releases/download/v1/a.apk')).toBe(false)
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
