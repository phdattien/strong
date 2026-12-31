import type { BackupData, Exercise, Session } from './types'

/** Validates backup/seed data and fills in fields older files lack. */
export function normalize(data: BackupData) {
  if (!Array.isArray(data?.gyms) || !Array.isArray(data?.exercises) || !Array.isArray(data?.sessions)) {
    throw new Error('Not a Strong backup file')
  }
  const sessionsList = data.sessions as Session[]
  const exercisesList: Exercise[] = data.exercises.map((e) => {
    if (e.defaultType) return e as Exercise
    const sets = sessionsList.flatMap((s) => s.exercises.filter((x) => x.exerciseId === e.id).flatMap((x) => x.sets))
    return { ...e, defaultType: sets.length && sets.every((s) => s.type === 'time') ? 'time' : 'reps' }
  })
  return { gyms: data.gyms, exercises: exercisesList, sessions: sessionsList }
}
