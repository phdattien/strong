import type { WorkSet } from './types'

export const fmtNum = (n: number) => String(Math.round(n * 100) / 100)

export const fmtWeight = (w: number | null | undefined) => (w == null ? 'BW' : `${fmtNum(w)}kg`)

export function fmtSeconds(s: number) {
  if (s < 60) return `${s}s`
  if (s % 60 === 0) return `${s / 60}min`
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function fmtReps(set: WorkSet) {
  if (set.repsRight !== undefined || set.repsLeft !== undefined) return `R${set.repsRight ?? '?'}/L${set.repsLeft ?? '?'}`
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

export function fmtDate(iso: string, weekday = true) {
  const [y, m, d] = iso.split('-').map(Number)
  const date = `${d}.${m}.${y}`
  return weekday ? `${WEEKDAYS[new Date(y, m - 1, d).getDay()]} ${date}` : date
}

export function todayISO(now = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function fmtDuration(ms: number) {
  const totalMin = Math.max(0, Math.floor(ms / 60000))
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`
}

export function fmtClock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
