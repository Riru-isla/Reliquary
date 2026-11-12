import { describe, expect, it } from 'vitest'
import { fromIsoDate, toIsoDate } from '@/utils/dates'

describe('dates', () => {
  it('converts local dates to and from YYYY-MM-DD', () => {
    expect(toIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(fromIsoDate('2026-11-12')).toEqual(new Date(2026, 10, 12))
  })
})
