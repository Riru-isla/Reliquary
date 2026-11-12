import { describe, expect, it } from 'vitest'
import { exactRatio, formatMix, isAwkward, simpleRatio, toPercent } from '@/utils/mix'

describe('mix maths', () => {
  it('reduces to the exact whole-number ratio', () => {
    expect(exactRatio([30, 70])).toEqual([3, 7])
    expect(exactRatio([3, 2])).toEqual([3, 2])
    expect(exactRatio([1.5, 3])).toEqual([1, 2])
    expect(exactRatio([0, 0])).toEqual([0, 0])
  })

  it('converts to percent', () => {
    expect(toPercent([3, 2])).toEqual([60, 40])
    expect(toPercent([1, 1, 1])).toEqual([33, 33, 33])
    expect(toPercent([0])).toEqual([0])
  })

  it('finds the nearest simple ratio when the exact one is awkward', () => {
    expect(simpleRatio([30, 70])).toEqual([1, 2])
    expect(simpleRatio([1, 3])).toEqual([1, 3])
    expect(simpleRatio([45, 55])).toEqual([3, 4])
    expect(simpleRatio([48, 52])).toEqual([1, 1])
    expect(simpleRatio([10, 30, 60])).toEqual([1, 2, 4])
    expect(isAwkward([30, 70])).toBe(true)
    expect(isAwkward([1, 3])).toBe(false)
  })

  it('formats in any unit', () => {
    expect(formatMix([30, 70], 'parts')).toEqual(['3', '7'])
    expect(formatMix([3, 2], 'percent')).toEqual(['60%', '40%'])
    expect(formatMix([3, 2.5], 'drops')).toEqual(['3', '2.5'])
  })
})
