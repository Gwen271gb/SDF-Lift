import { describe, expect, it } from 'vitest'
import { restoreDataMode } from '@/lib/dataMode'
import { buildDemoDataset } from '@/data/seedWorkouts'

const own = [{ id: `log-${Date.now().toString(36)}` }, { id: 'imp-sl-1764000000000' }]
const demo = buildDemoDataset(new Date()).logs

describe('restoreDataMode', () => {
  it('shows the onboarding again when it was not finished', () => {
    expect(restoreDataMode(null, [])).toBeNull()
  })

  it('keeps the demo, even with own workouts added to it', () => {
    expect(restoreDataMode('demo', demo)).toBe('demo')
    expect(restoreDataMode('demo', [...own, ...demo])).toBe('demo')
    expect(restoreDataMode(undefined, demo)).toBe('demo') // saved before the onboarding existed
  })

  it('gives back an account wrongly labelled demo to its owner', () => {
    expect(restoreDataMode('demo', own)).toBe('real')
    expect(restoreDataMode('demo', [])).toBe('real')
  })

  it('leaves a real account alone', () => {
    expect(restoreDataMode('real', own)).toBe('real')
    expect(restoreDataMode('real', demo)).toBe('real')
  })
})
