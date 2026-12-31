export type SetType = 'reps' | 'time'

export interface WorkSet {
  type: SetType
  /** kg; null = bodyweight, negative = assisted */
  weight: number | null
  reps?: number | null
  /** one-sided sets store right/left reps instead of `reps` */
  repsRight?: number | null
  repsLeft?: number | null
  seconds?: number | null
  note?: string
  /** only used inside the active workout */
  done?: boolean
}

export interface SessionExercise {
  exerciseId: string
  sets: WorkSet[]
}

export interface Session {
  id: string
  /** local date, YYYY-MM-DD */
  date: string
  gymId: string
  startedAt?: number
  endedAt?: number
  dateEstimated?: boolean
  exercises: SessionExercise[]
}

export interface ActiveWorkout extends Session {
  restEndsAt?: number
  /** length of the running rest, so the bar shows progress after ±15s */
  restTotalMs?: number
}

export interface Gym {
  id: string
  name: string
}

export interface Exercise {
  id: string
  name: string
  defaultType: SetType
}

export interface BackupData {
  version: number
  unit?: string
  exportedAt?: number
  gyms: Gym[]
  exercises: (Omit<Exercise, 'defaultType'> & { defaultType?: SetType })[]
  sessions: Session[]
}
