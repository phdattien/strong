import { signal } from '@preact/signals'
import seed from '../data/history.json'
import * as db from './db'
import { todayISO } from './format'
import { normalize } from './backup'
import { countSets, findRecords, prefill, sortSessions } from './history'
import type { ActiveWorkout, BackupData, Exercise, Gym, Session } from './types'

export interface Meta {
  seededAt?: number
  lastBackupAt?: number
  lastGymId?: string
  restSeconds: number
  /** workouts per week to aim for */
  weeklyGoal: number
}

const DEFAULT_META: Meta = { restSeconds: 120, weeklyGoal: 4 }

export const ready = signal(false)
export const gyms = signal<Gym[]>([])
export const exercises = signal<Exercise[]>([])
export const sessions = signal<Session[]>([])
export const active = signal<ActiveWorkout | null>(null)
export const meta = signal<Meta>(DEFAULT_META)

const uid = () => crypto.randomUUID()
const byName = <T extends { name: string }>(list: T[]) => [...list].sort((a, b) => a.name.localeCompare(b.name))

async function load() {
  gyms.value = byName(await db.all<Gym>('gyms'))
  exercises.value = byName(await db.all<Exercise>('exercises'))
  sessions.value = sortSessions(await db.all<Session>('sessions'))
  active.value = (await db.getMeta<ActiveWorkout>('active')) ?? null
}

export async function init() {
  let m = await db.getMeta<Partial<Meta>>('meta')
  if (!m?.seededAt) {
    await db.replaceAll(normalize(seed as BackupData))
    m = { ...m, seededAt: Date.now() }
    await db.setMeta('meta', m)
  }
  meta.value = { ...DEFAULT_META, ...m }
  await load()
  ready.value = true
  navigator.storage?.persist?.()
}

export async function saveMeta(patch: Partial<Meta>) {
  meta.value = { ...meta.value, ...patch }
  await db.setMeta('meta', meta.value)
}

/** Changes the default rest time, never below 15s. */
export const adjustRest = (deltaSeconds: number) => saveMeta({ restSeconds: Math.max(15, meta.value.restSeconds + deltaSeconds) })

export const GOAL_MIN = 1
export const GOAL_MAX = 7
export const adjustWeeklyGoal = (delta: number) => saveMeta({ weeklyGoal: Math.min(GOAL_MAX, Math.max(GOAL_MIN, meta.value.weeklyGoal + delta)) })

// Gyms

export async function addGym(name: string) {
  const gym = { id: uid(), name: name.trim() }
  await db.put('gyms', gym)
  gyms.value = byName([...gyms.value, gym])
  return gym
}

export async function renameGym(id: string, name: string) {
  const gym = { id, name: name.trim() }
  await db.put('gyms', gym)
  gyms.value = byName(gyms.value.map((g) => (g.id === id ? gym : g)))
}

export const gymUsage = (id: string) => sessions.value.filter((s) => s.gymId === id).length

export async function deleteGym(id: string) {
  if (gymUsage(id) || active.value?.gymId === id) throw new Error('Gym is used by sessions')
  await db.del('gyms', id)
  gyms.value = gyms.value.filter((g) => g.id !== id)
}

export const gymName = (id: string) => gyms.value.find((g) => g.id === id)?.name ?? 'Unknown gym'

// Exercises

export async function createExercise(name: string, defaultType: Exercise['defaultType']) {
  const ex = { id: uid(), name: name.trim(), defaultType }
  await db.put('exercises', ex)
  exercises.value = byName([...exercises.value, ex])
  return ex
}

export async function updateExercise(ex: Exercise) {
  await db.put('exercises', ex)
  exercises.value = byName(exercises.value.map((e) => (e.id === ex.id ? ex : e)))
}

export const exerciseById = (id: string) => exercises.value.find((e) => e.id === id)

/** Rewrites every session (and the active workout) with `fn`, persisting the ones that changed. Empty sessions are removed. */
async function rewriteSessions(fn: (s: Session) => Session) {
  const kept: Session[] = []
  for (const s of sessions.value) {
    const next = fn(s)
    if (next === s) kept.push(s)
    else if (next.exercises.length) {
      await db.put('sessions', next)
      kept.push(next)
    } else await db.del('sessions', s.id)
  }
  sessions.value = kept
  if (active.value) await setActive(fn(active.value) as ActiveWorkout)
}

export async function mergeExercise(fromId: string, intoId: string) {
  await rewriteSessions((s) => {
    if (!s.exercises.some((e) => e.exerciseId === fromId)) return s
    const out: Session['exercises'] = []
    for (const e of s.exercises) {
      const id = e.exerciseId === fromId ? intoId : e.exerciseId
      const existing = out.find((x) => x.exerciseId === id)
      if (existing && id === intoId) existing.sets = [...existing.sets, ...e.sets]
      else out.push({ exerciseId: id, sets: e.sets })
    }
    return { ...s, exercises: out }
  })
  await removeExercise(fromId)
}

export async function deleteExercise(id: string) {
  await rewriteSessions((s) =>
    s.exercises.some((e) => e.exerciseId === id) ? { ...s, exercises: s.exercises.filter((e) => e.exerciseId !== id) } : s,
  )
  await removeExercise(id)
}

async function removeExercise(id: string) {
  await db.del('exercises', id)
  exercises.value = exercises.value.filter((e) => e.id !== id)
}

// Active workout

async function setActive(a: ActiveWorkout | null) {
  active.value = a
  await db.setMeta('active', a ?? undefined)
}

export function updateActive(fn: (a: ActiveWorkout) => void) {
  if (!active.value) return
  const next = structuredClone(active.value)
  fn(next)
  return setActive(next)
}

export async function startWorkout(gymId: string, exerciseIds: string[] = []) {
  await saveMeta({ lastGymId: gymId })
  await setActive({
    id: uid(),
    date: todayISO(),
    gymId,
    startedAt: Date.now(),
    exercises: exerciseIds.flatMap((id) => {
      const ex = exerciseById(id)
      return ex ? [{ exerciseId: id, sets: prefill(ex, gymId, sessions.value) }] : []
    }),
  })
}

export const discardWorkout = () => setActive(null)

export interface FinishSummary {
  session: Session
  durationMs: number
  setCount: number
  records: number
}

/** Saves the done sets of the active workout. Returns null when nothing was logged. */
export async function finishWorkout(): Promise<FinishSummary | null> {
  const a = active.value
  if (!a) return null
  const exercisesDone = a.exercises
    .map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.filter((s) => s.done).map(({ done: _, ...s }) => s) }))
    .filter((e) => e.sets.length)
  if (!exercisesDone.length) return null
  const { restEndsAt: _, restTotalMs: __, ...rest } = a
  const endedAt = Date.now()
  const session: Session = { ...rest, endedAt, exercises: exercisesDone }
  const records = findRecords(session, sessions.value, exercises.value, false).size
  await db.put('sessions', session)
  sessions.value = sortSessions([...sessions.value, session])
  await setActive(null)
  return {
    session,
    durationMs: endedAt - (session.startedAt ?? endedAt),
    setCount: countSets(session),
    records,
  }
}

// Past sessions

export async function saveSession(session: Session) {
  await db.put('sessions', session)
  sessions.value = sortSessions(sessions.value.map((s) => (s.id === session.id ? session : s)))
}

export async function deleteSession(id: string) {
  await db.del('sessions', id)
  sessions.value = sessions.value.filter((s) => s.id !== id)
}

// Backup

export async function exportBackup() {
  const data: BackupData = {
    version: 1,
    unit: 'kg',
    exportedAt: Date.now(),
    gyms: gyms.value,
    exercises: exercises.value,
    sessions: sessions.value,
  }
  const name = `strong-backup-${todayISO()}.json`
  const file = new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
      throw e
    }
  } else {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  await saveMeta({ lastBackupAt: Date.now() })
  return true
}

export async function importBackup(text: string) {
  const data = normalize(JSON.parse(text))
  await db.replaceAll(data)
  await load()
}
