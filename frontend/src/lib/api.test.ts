import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearServerKey,
  loadServerKey,
  saveServerKey,
  withScheme,
  getApiBaseUrl,
  loadServerUrl,
  saveServerUrl,
  SERVER_URL_KEY,
  validateServerUrl,
} from './api'

const memoryStorage = new Map<string, string>()

Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => memoryStorage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memoryStorage.set(k, v)
    },
    removeItem: (k: string) => {
      memoryStorage.delete(k)
    },
    clear: () => {
      memoryStorage.clear()
    },
  },
  configurable: true,
})

describe('server URL validation and API base resolution', () => {
  beforeEach(() => {
    memoryStorage.clear()
  })

  it('accepts HTTPS URLs and normalizes trailing slash and /api suffix', () => {
    expect(validateServerUrl('https://lift.example.com')).toEqual({
      ok: true,
      url: 'https://lift.example.com',
    })
    expect(validateServerUrl('https://lift.example.com/')).toEqual({
      ok: true,
      url: 'https://lift.example.com',
    })
    expect(validateServerUrl('https://lift.example.com/api/')).toEqual({
      ok: true,
      url: 'https://lift.example.com',
    })
    expect(validateServerUrl('https://example.com:8443/sdf/api')).toEqual({
      ok: true,
      url: 'https://example.com:8443/sdf',
    })
  })

  it('allows HTTP only for localhost and private IP ranges', () => {
    expect(validateServerUrl('http://localhost:8000')).toEqual({
      ok: true,
      url: 'http://localhost:8000',
    })
    expect(validateServerUrl('http://127.0.0.1:8080')).toEqual({
      ok: true,
      url: 'http://127.0.0.1:8080',
    })
    expect(validateServerUrl('http://192.168.1.42:8080')).toEqual({
      ok: true,
      url: 'http://192.168.1.42:8080',
    })
    expect(validateServerUrl('http://10.0.2.2:8000')).toEqual({
      ok: true,
      url: 'http://10.0.2.2:8000',
    })
    expect(validateServerUrl('http://172.16.0.5:8080')).toEqual({
      ok: true,
      url: 'http://172.16.0.5:8080',
    })
    expect(validateServerUrl('http://[::1]:8000')).toEqual({
      ok: true,
      url: 'http://[::1]:8000',
    })
  })

  it('rejects HTTP for public domains and rejects malformed URLs', () => {
    expect(validateServerUrl('http://lift.example.com')).toEqual({
      ok: false,
      reason: 'https-required',
    })
    expect(validateServerUrl('http://172.32.0.1:8080')).toEqual({
      ok: false,
      reason: 'https-required',
    })
    expect(validateServerUrl('ftp://lift.example.com')).toEqual({
      ok: false,
      reason: 'invalid',
    })
    expect(validateServerUrl('not-a-url')).toEqual({
      ok: false,
      reason: 'invalid',
    })
    expect(validateServerUrl('https://user:pass@lift.example.com')).toEqual({
      ok: false,
      reason: 'invalid',
    })
    expect(validateServerUrl('   ')).toEqual({
      ok: false,
      reason: 'empty',
    })
  })

  it('resolves /api on web and null on native when unconfigured', () => {
    expect(getApiBaseUrl(false)).toBe('/api')
    expect(getApiBaseUrl(true)).toBeNull()
  })

  it('persists and clears custom server URL in localStorage', () => {
    expect(saveServerUrl('https://lift.example.com/')).toBe('https://lift.example.com')
    expect(memoryStorage.get(SERVER_URL_KEY)).toBe('https://lift.example.com')
    expect(loadServerUrl()).toBe('https://lift.example.com')
    expect(getApiBaseUrl(false)).toBe('https://lift.example.com/api')
    expect(getApiBaseUrl(true)).toBe('https://lift.example.com/api')

    expect(saveServerUrl('')).toBeNull()
    expect(memoryStorage.has(SERVER_URL_KEY)).toBe(false)
    expect(getApiBaseUrl(true)).toBeNull()
  })

  it('allows HTTP for LAN host names and Tailscale addresses', () => {
    expect(validateServerUrl('http://raspberrypi:8088').ok).toBe(true)
    expect(validateServerUrl('http://tarte.local:8088').ok).toBe(true)
    expect(validateServerUrl('http://100.101.102.103:8088').ok).toBe(true)
    expect(validateServerUrl('http://100.200.0.1').ok).toBe(false)
  })

  it('adds the scheme people omit', () => {
    expect(withScheme('192.168.1.50:8088')).toBe('http://192.168.1.50:8088')
    expect(withScheme('lift.example.com')).toBe('https://lift.example.com')
    expect(withScheme('https://lift.example.com')).toBe('https://lift.example.com')
    expect(withScheme('  ')).toBe('')
  })

  it('stores the server key per server', () => {
    saveServerUrl('http://192.168.1.50:8088')
    saveServerKey('  secret-key ')
    expect(loadServerKey()).toBe('secret-key')
    saveServerUrl('http://192.168.1.7:8088')
    expect(loadServerKey()).toBeNull() // another server: key must be entered again
    saveServerUrl('http://192.168.1.50:8088')
    expect(loadServerKey()).toBe('secret-key')
    clearServerKey()
    expect(loadServerKey()).toBeNull()
  })
})
