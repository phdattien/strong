import type { WorkSet } from './types'

const pad2 = (n: number) => String(n).padStart(2, '0')
const minSec = (s: number) => `${Math.floor(s / 60)}:${pad2(s % 60)}`

export const fmtNum = (n: number) => String(Math.round(n * 100) / 100)

export const fmtWeight = (w: number | null | undefined) => (w == null ? 'BW' : `${fmtNum(w)}kg`)

export function fmtSeconds(s: number) {
  if (s < 60) return `${s}s`
  if (s % 60 === 0) return `${s / 60}min`
  return minSec(s)
}

/** One-sided sets store right/left reps instead of `reps`. */
export const isSided = (set: WorkSet) => set.repsRight !== undefined || set.repsLeft !== undefined

function fmtReps(set: WorkSet) {
  if (isSided(set)) return `R${set.repsRight ?? '?'}/L${set.repsLeft ?? '?'}`
  return set.reps == null ? '?' : String(set.reps)
}

export function fmtSet(set: WorkSet) {
  let out: string
  if (set.type === 'time') {
    out = set.seconds == null ? '?s' : fmtSeconds(set.seconds)
    if (set.weight != null) out += ` @ ${fmtWeight(set.weight)}`
  } else if (set.weight == null) {
    out = `${fmtReps(set)} reps`
  } else {
    out = `${fmtWeight(set.weight)} × ${fmtReps(set)}`
  }
  return set.note ? `${out} (${set.note})` : out
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** Local noon of a YYYY-MM-DD date, so day arithmetic is safe across DST changes. */
export function parseISO(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export function fmtDate(iso: string, weekday = true) {
  const date = parseISO(iso)
  const dmy = `${date.getDate()}.${date.getMonth() + 1}.${date.getFullYear()}`
  return weekday ? `${WEEKDAYS[date.getDay()]} ${dmy}` : dmy
}

export const todayISO = (now = new Date()) => `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`

export function fmtDuration(ms: number) {
  const totalMin = Math.max(0, Math.floor(ms / 60000))
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return h ? `${h}h ${pad2(m)}m` : `${m}m`
}

export const fmtClock = (ms: number) => minSec(Math.max(0, Math.ceil(ms / 1000)))
