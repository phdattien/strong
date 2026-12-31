import { setsOf } from './history'
import type { BackupData, Exercise, Session } from './types'

/** Validates backup/seed data and fills in fields older files lack. */
export function normalize(data: BackupData) {
  if (!Array.isArray(data?.gyms) || !Array.isArray(data?.exercises) || !Array.isArray(data?.sessions)) {
    throw new Error('Not a Strong backup file')
  }
  const sessions: Session[] = data.sessions
  const exercises = data.exercises.map((e): Exercise => {
    if (e.defaultType) return e as Exercise
    const sets = sessions.flatMap((s) => setsOf(s, e.id))
    return { ...e, defaultType: sets.length && sets.every((s) => s.type === 'time') ? 'time' : 'reps' }
  })
  return { gyms: data.gyms, exercises, sessions }
}
