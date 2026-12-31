import { parseISO, todayISO } from './format'

export interface Week {
  /** Monday, YYYY-MM-DD */
  start: string
  /** Mon..Sun */
  days: { date: string; trained: boolean }[]
  count: number
}

const addDays = (iso: string, n: number) => {
  const d = parseISO(iso)
  d.setDate(d.getDate() + n)
  return todayISO(d)
}

const mondayOf = (iso: string) => addDays(iso, -((parseISO(iso).getDay() + 6) % 7))

function weekAt(start: string, trained: Set<string>): Week {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i)
    return { date, trained: trained.has(date) }
  })
  return { start, days, count: days.filter((d) => d.trained).length }
}

/** The last `n` Monday-based weeks ending with the week containing `today`, oldest first. */
export function recentWeeks(trained: Set<string>, today: string, n: number): Week[] {
  const current = mondayOf(today)
  return Array.from({ length: n }, (_, i) => weekAt(addDays(current, -7 * (n - 1 - i)), trained))
}

/** Consecutive weeks that hit the goal, counting back from now. The current week only counts once it is hit. */
export function weekStreak(trained: Set<string>, today: string, goal: number) {
  let start = mondayOf(today)
  let streak = 0
  if (weekAt(start, trained).count < goal) start = addDays(start, -7)
  while (weekAt(start, trained).count >= goal) {
    streak++
    start = addDays(start, -7)
  }
  return streak
}
