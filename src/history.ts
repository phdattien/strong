import { fmtSet } from './format'
import type { Exercise, Gym, Session, SetType, WorkSet } from './types'

// All functions expect `sessions` sorted oldest first.

export function setReps(s: WorkSet): number | null {
  if (s.repsRight != null && s.repsLeft != null) return Math.min(s.repsRight, s.repsLeft)
  return s.reps ?? s.repsRight ?? s.repsLeft ?? null
}

export function setsOf(session: Session, exId: string): WorkSet[] {
  return session.exercises.filter((e) => e.exerciseId === exId).flatMap((e) => e.sets)
}

export const countSets = (session: Session) => session.exercises.reduce((n, e) => n + e.sets.length, 0)

/** Whether `session` counts for a gym filter; null means all gyms. */
export const atGym = (session: Session, gymId: string | null) => !gymId || session.gymId === gymId

export type Metric = 'weight' | 'reps' | 'seconds'

export function metricOf(ex: Exercise, sessions: Session[]): Metric {
  if (ex.defaultType === 'time') return 'seconds'
  const weighted = sessions.some((s) => setsOf(s, ex.id).some((set) => set.weight != null && set.weight > 0))
  return weighted ? 'weight' : 'reps'
}

/** The gym that comparisons are limited to, or null when they span all gyms (bodyweight and time exercises). */
export function scopeGym(ex: Exercise, gymId: string, sessions: Session[]): string | null {
  return metricOf(ex, sessions) === 'weight' ? gymId : null
}

export function lastPerformance(exId: string, gymId: string | null, sessions: Session[]) {
  for (let i = sessions.length - 1; i >= 0; i--) {
    const session = sessions[i]
    if (!atGym(session, gymId)) continue
    const sets = setsOf(session, exId)
    if (sets.length) return { session, sets }
  }
  return null
}

export function blankSet(type: SetType): WorkSet {
  return type === 'time' ? { type, weight: null, seconds: null, done: false } : { type, weight: null, reps: null, done: false }
}

/** Planned sets for an exercise added to a workout: a copy of last time (at this gym when weighted). */
export function prefill(ex: Exercise, gymId: string, sessions: Session[]): WorkSet[] {
  const last = lastPerformance(ex.id, scopeGym(ex, gymId, sessions), sessions)
  return last ? last.sets.map((s) => ({ ...s, done: false })) : [blankSet(ex.defaultType)]
}

export function nextSet(current: WorkSet[], ex: Exercise): WorkSet {
  const prev = current.at(-1)
  return prev ? { ...prev, done: false } : blankSet(ex.defaultType)
}

export function topSet(sets: WorkSet[]): WorkSet {
  return sets.reduce((best, s) => {
    if (s.type === 'time') return (s.seconds ?? 0) > (best.seconds ?? 0) ? s : best
    const w = s.weight ?? -Infinity
    const bw = best.weight ?? -Infinity
    if (w !== bw) return w > bw ? s : best
    return (setReps(s) ?? 0) > (setReps(best) ?? 0) ? s : best
  })
}

/** "Last at Padera: 40kg × 6" when a weighted exercise was never done at this gym. */
export function otherGymHint(ex: Exercise, gymId: string, sessions: Session[], gyms: Gym[]): string | null {
  if (scopeGym(ex, gymId, sessions) === null) return null
  if (lastPerformance(ex.id, gymId, sessions)) return null
  const last = lastPerformance(ex.id, null, sessions)
  if (!last) return null
  const gym = gyms.find((g) => g.id === last.session.gymId)?.name ?? 'another gym'
  return `Last at ${gym}: ${fmtSet(topSet(last.sets))}`
}

export interface Records {
  maxWeight: number | null
  repsAtWeight: Map<number, number>
  maxBodyweightReps: number | null
  maxSeconds: number | null
}

const max = (a: number | null, b: number) => (a == null ? b : Math.max(a, b))

function addToRecords(r: Records, set: WorkSet) {
  if (set.type === 'time') {
    if (set.seconds != null) r.maxSeconds = max(r.maxSeconds, set.seconds)
    return
  }
  const reps = setReps(set)
  if (set.weight != null) {
    r.maxWeight = max(r.maxWeight, set.weight)
    if (reps != null) r.repsAtWeight.set(set.weight, max(r.repsAtWeight.get(set.weight) ?? null, reps))
  } else if (reps != null) {
    r.maxBodyweightReps = max(r.maxBodyweightReps, reps)
  }
}

/** A set is a record only when it beats something already logged — first attempts don't count. */
function isRecord(r: Records, set: WorkSet) {
  if (set.type === 'time') return set.seconds != null && r.maxSeconds != null && set.seconds > r.maxSeconds
  const reps = setReps(set)
  if (set.weight != null) {
    if (r.maxWeight == null) return false
    if (set.weight > 0 && set.weight > r.maxWeight) return true
    const best = r.repsAtWeight.get(set.weight)
    return best != null && reps != null && reps > best
  }
  return reps != null && r.maxBodyweightReps != null && reps > r.maxBodyweightReps
}

export function recordsFor(exId: string, gymId: string | null, sessions: Session[]): Records {
  const r: Records = { maxWeight: null, repsAtWeight: new Map(), maxBodyweightReps: null, maxSeconds: null }
  for (const s of sessions) {
    if (atGym(s, gymId)) for (const set of setsOf(s, exId)) addToRecords(r, set)
  }
  return r
}

/** Keys "exerciseIndex:setIndex" of sets in `session` that beat `prior` sessions and earlier sets of the same session. */
export function findRecords(session: Session, prior: Session[], exercises: Exercise[], onlyDone: boolean): Set<string> {
  const out = new Set<string>()
  const cache = new Map<string, Records>()
  const all = [...prior, session]
  session.exercises.forEach((entry, ei) => {
    const ex = exercises.find((e) => e.id === entry.exerciseId)
    if (!ex) return
    let r = cache.get(ex.id)
    if (!r) cache.set(ex.id, (r = recordsFor(ex.id, scopeGym(ex, session.gymId, all), prior)))
    entry.sets.forEach((set, si) => {
      if (onlyDone && !set.done) return
      if (isRecord(r, set)) out.add(`${ei}:${si}`)
      addToRecords(r, set)
    })
  })
  return out
}

export function series(ex: Exercise, gymId: string | null, sessions: Session[]) {
  const metric = metricOf(ex, sessions)
  const points: { date: string; value: number }[] = []
  for (const s of sessions) {
    if (!atGym(s, gymId)) continue
    const values = setsOf(s, ex.id)
      .map((set) => (metric === 'seconds' ? set.seconds : metric === 'weight' ? set.weight : set.weight == null ? setReps(set) : null))
      .filter((v): v is number => v != null)
    if (values.length) points.push({ date: s.date, value: Math.max(...values) })
  }
  return points
}

export function usageCount(exId: string, gymId: string | null, sessions: Session[]) {
  return sessions.filter((s) => atGym(s, gymId) && s.exercises.some((e) => e.exerciseId === exId)).length
}

export function sortSessions(list: Session[]) {
  return [...list].sort((a, b) => a.date.localeCompare(b.date) || (a.startedAt ?? 0) - (b.startedAt ?? 0))
}

/** Consecutive identical sets collapsed, so "22.5kg × 8" four times reads as one entry with count 4. */
export function groupSets(sets: WorkSet[]) {
  const out: { set: WorkSet; count: number }[] = []
  for (const set of sets) {
    const prev = out.at(-1)
    if (prev && fmtSet(prev.set) === fmtSet(set)) prev.count++
    else out.push({ set, count: 1 })
  }
  return out
}

/** Sessions at a gym, newest first. A query keeps only sessions with an exercise whose name contains it; `hits` are those exercise ids. */
export function gymLog(gymId: string, query: string, sessions: Session[], exercises: Exercise[]) {
  const q = query.trim().toLowerCase()
  const matching = new Set(q ? exercises.filter((e) => e.name.toLowerCase().includes(q)).map((e) => e.id) : [])
  const out: { session: Session; hits: string[] }[] = []
  for (let i = sessions.length - 1; i >= 0; i--) {
    const session = sessions[i]
    if (session.gymId !== gymId) continue
    const hits = session.exercises.map((e) => e.exerciseId).filter((id) => matching.has(id))
    if (!q || hits.length) out.push({ session, hits })
  }
  return out
}
