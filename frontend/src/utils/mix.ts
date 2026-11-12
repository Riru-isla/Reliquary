// Mix proportions (03-workbench, "Mixes"): a mix is stored as amounts plus the unit
// they were entered in (drops, parts or percent). Any unit converts to the others;
// when the exact ratio is awkward, the nearest simple one is offered too.

export type MixUnit = 'drops' | 'parts' | 'percent'

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

// Whole-number ratio with no common factor: [30, 70] → [3, 7]; [1.5, 3] → [1, 2].
export function exactRatio(amounts: number[]): number[] {
  const scaled = amounts.map((amount) => Math.round(amount * 100))
  const divisor = scaled.reduce((acc, n) => gcd(acc, n), 0) || 1
  return scaled.map((n) => n / divisor)
}

export function toPercent(amounts: number[]): number[] {
  const total = amounts.reduce((sum, n) => sum + n, 0)
  return amounts.map((amount) => (total ? Math.round((amount / total) * 100) : 0))
}

// The simplest ratio (each part 1–maxPart) closest to the real proportions:
// [3, 7] → [1, 2]. Returns the exact ratio when it is already simple.
export function simpleRatio(amounts: number[], maxPart = 4): number[] {
  const exact = exactRatio(amounts)
  if (Math.max(...exact) <= maxPart) return exact
  const total = amounts.reduce((sum, n) => sum + n, 0)
  const target = amounts.map((n) => n / total)
  let best = exact
  let bestError = Infinity
  const search = (prefix: number[]) => {
    if (prefix.length === amounts.length) {
      const sum = prefix.reduce((acc, n) => acc + n, 0)
      const error = prefix.reduce((acc, n, i) => acc + Math.abs(n / sum - target[i]!), 0)
      if (error < bestError - 1e-9) {
        bestError = error
        best = prefix
      }
      return
    }
    for (let part = 1; part <= maxPart; part++) search([...prefix, part])
  }
  search([])
  return exactRatio(best)
}

// "3 : 7", "30% / 70%", or drops as whole numbers.
export function formatMix(amounts: number[], unit: MixUnit): string[] {
  if (unit === 'percent') return toPercent(amounts).map((n) => `${n}%`)
  if (unit === 'parts') return exactRatio(amounts).map(String)
  return amounts.map((n) => String(Number.isInteger(n) ? n : Number(n.toFixed(2))))
}

export function isAwkward(amounts: number[], maxPart = 4): boolean {
  return Math.max(...exactRatio(amounts)) > maxPart
}
