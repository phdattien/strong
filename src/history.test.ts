import { describe, expect, it } from 'vitest'
import seed from '../data/history.json'
import { fmtSet } from './format'
import { findRecords, otherGymHint, prefill, scopeGym, series } from './history'
import { normalize } from './backup'
import type { BackupData, Session } from './types'

const data = normalize(seed as BackupData)
const ex = (name: string) => data.exercises.find((e) => e.name === name)!
const all = data.sessions

describe('seed data', () => {
  it('loads every session with derived exercise types', () => {
    expect(all).toHaveLength(15)
    expect(ex('Band hold').defaultType).toBe('time')
    expect(ex('Kevin').defaultType).toBe('reps')
  })
})

describe('gym scoping', () => {
  it('limits weighted exercises to the current gym', () => {
    expect(scopeGym(ex('Incline bench'), 'padera', all)).toBe('padera')
  })
  it('compares bodyweight and timed exercises across gyms', () => {
    expect(scopeGym(ex('Pull-ups'), 'padera', all)).toBeNull()
    expect(scopeGym(ex('Band hold'), 'padera', all)).toBeNull()
  })
})

describe('prefill', () => {
  it('copies last time at the same gym', () => {
    expect(prefill(ex('Kevin'), 'padera', all).map(fmtSet)).toEqual(['41kg × 7', '41kg × 8', '41kg × 8'])
    expect(prefill(ex('Kevin'), 'george', all).map(fmtSet)).toEqual(['35kg × 12', '40kg × 7', '40kg × 7'])
  })
  it('starts empty with a hint when never done at this gym', () => {
    expect(prefill(ex('Incline bench'), 'padera', all)).toEqual([{ type: 'reps', weight: null, reps: null, done: false }])
    expect(otherGymHint(ex('Incline bench'), 'padera', all, data.gyms)).toBe('Last at Form Factory Ladví: 25kg × 8')
  })
  it('uses the latest session anywhere for bodyweight exercises', () => {
    expect(prefill(ex('Pull-ups'), 'padera', all).map(fmtSet)).toEqual(['6 reps', '6 reps', '6 reps'])
  })
})

describe('records', () => {
  const session = (gymId: string, name: string, sets: Session['exercises'][0]['sets']): Session => ({
    id: 'new', date: '2027-01-02', gymId, exercises: [{ exerciseId: ex(name).id, sets: sets.map((s) => ({ ...s, done: true })) }],
  })
  it('flags heavier weight and more reps at a known weight, per gym', () => {
    const s = session('ladvi', 'Barbell back squat', [
      { type: 'reps', weight: 50, reps: 11 },
      { type: 'reps', weight: 55, reps: 5 },
      { type: 'reps', weight: 45, reps: 10 },
    ])
    expect([...findRecords(s, all, data.exercises, true)]).toEqual(['0:0', '0:1'])
  })
  it('does not count the first visit to a gym as a record', () => {
    const s = session('padera', 'Barbell back squat', [{ type: 'reps', weight: 60, reps: 10 }])
    expect(findRecords(s, all, data.exercises, true).size).toBe(0)
  })
  it('flags bodyweight reps and longer holds across gyms', () => {
    expect(findRecords(session('padera', 'Pull-ups', [{ type: 'reps', weight: null, reps: 7 }]), all, data.exercises, true).size).toBe(1)
    expect(findRecords(session('padera', 'Band hold', [{ type: 'time', weight: null, seconds: 25 }]), all, data.exercises, true).size).toBe(1)
  })
})

describe('series', () => {
  it('charts the heaviest set per session at one gym', () => {
    expect(series(ex('Incline bench'), 'ladvi', all).map((p) => p.value)).toEqual([22.5, 22.5, 25])
  })
})
