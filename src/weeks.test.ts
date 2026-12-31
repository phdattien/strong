import { describe, expect, it } from 'vitest'
import { recentWeeks, weekStreak } from './weeks'

// 2026-12-31 is a Thursday
const today = '2026-12-31'

describe('recentWeeks', () => {
  it('builds Monday-based weeks ending with the current one', () => {
    const weeks = recentWeeks(new Set(['2026-12-28', '2026-12-31', '2026-12-20']), today, 2)
    expect(weeks.map((w) => w.start)).toEqual(['2026-12-21', '2026-12-28'])
    expect(weeks[1].days.map((d) => d.trained)).toEqual([true, false, false, true, false, false, false])
    expect(weeks[1].count).toBe(2)
    expect(weeks[0].count).toBe(0)
  })
})

describe('weekStreak', () => {
  const week = (monday: string, n: number) => recentWeeks(new Set(), monday, 1)[0].days.slice(0, n).map((d) => d.date)
  const streak = (...dates: string[][]) => weekStreak(new Set(dates.flat()), today, 4)
  it('counts past weeks and ignores an unfinished current week', () => {
    expect(streak(week('2026-12-14', 4), week('2026-12-21', 5), week('2026-12-28', 1))).toBe(2)
  })
  it('includes the current week once the goal is hit', () => {
    expect(streak(week('2026-12-21', 4), week('2026-12-28', 4))).toBe(2)
  })
  it('stops at a missed week', () => {
    expect(streak(week('2026-12-07', 4), week('2026-12-14', 2), week('2026-12-21', 4))).toBe(1)
    expect(streak()).toBe(0)
  })
})
