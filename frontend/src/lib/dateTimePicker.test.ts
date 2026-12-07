import { describe, expect, it } from 'vitest'
import { formatPickerDay, monthGrid, weekdayInitials } from './dateTimePicker'

describe('date picker', () => {
  it('builds whole weeks starting on the chosen day', () => {
    // December 2026 starts on a Tuesday.
    const monday = monthGrid(2026, 11, 'monday', '2026-12-07', '2026-12-07')
    expect(monday.length % 7).toBe(0)
    expect(monday[0].iso).toBe('2026-11-30')
    expect(monday[1]).toMatchObject({ iso: '2026-12-01', inMonth: true })
    expect(monday.find((c) => c.iso === '2026-12-07')).toMatchObject({ today: true, disabled: false })
    expect(monday.find((c) => c.iso === '2026-12-08')?.disabled).toBe(true)
    expect(monthGrid(2026, 11, 'sunday', '2026-12-07')[0].iso).toBe('2026-11-29')
  })

  it('names weekdays in order', () => {
    expect(weekdayInitials('en-US', 'monday')[0]).toBe('M')
    expect(weekdayInitials('en-US', 'sunday')[0]).toBe('S')
  })

  it('says today / yesterday', () => {
    expect(formatPickerDay('2026-12-07', '2026-12-07', 'fr', 'fr-FR')).toBe('Aujourd’hui')
    expect(formatPickerDay('2026-12-06', '2026-12-07', 'en', 'en-US')).toBe('Yesterday')
    expect(formatPickerDay('2026-12-01', '2026-12-07', 'fr', 'fr-FR')).toContain('déc')
  })
})
