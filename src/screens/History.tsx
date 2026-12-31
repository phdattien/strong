import { useState } from 'preact/hooks'
import { ExerciseBlock, ExercisePicker, SessionCard } from '../components'
import { fmtDuration } from '../format'
import { blankSet, findRecords } from '../history'
import { go } from '../route'
import { active, deleteSession, exercises, gyms, saveSession, sessions, startWorkout } from '../store'
import type { Session } from '../types'
import { Icon, alertDialog, chooseDialog, confirmDialog } from '../ui'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function History() {
  const list = [...sessions.value].reverse()
  let month = ''
  return (
    <main class="page">
      <h1>History</h1>
      {!list.length && <p class="muted">No sessions yet.</p>}
      {list.map((s) => {
        const m = s.date.slice(0, 7)
        const header = m !== month ? (month = m) : null
        return (
          <div key={s.id}>
            {header && <h2>{MONTHS[Number(m.slice(5)) - 1]} {m.slice(0, 4)}</h2>}
            <SessionCard session={s} />
          </div>
        )
      })}
    </main>
  )
}

export function SessionScreen(props: { id: string }) {
  const [picking, setPicking] = useState(false)
  const all = sessions.value
  const idx = all.findIndex((s) => s.id === props.id)
  if (idx < 0) {
    go('/history')
    return null
  }
  const s = all[idx]
  const prior = all.slice(0, idx)
  const records = findRecords(s, prior, exercises.value, false)
  const save = (patch: Partial<Session>) => saveSession({ ...s, ...patch })

  const repeat = async () => {
    if (active.value) return alertDialog('Workout in progress', 'Finish or discard the current workout first.')
    const gymId = await chooseDialog({ title: 'Repeat at which gym?', options: gyms.value.map((g) => ({ label: g.name, value: g.id })) })
    if (!gymId) return
    await startWorkout(gymId, [...new Set(s.exercises.map((e) => e.exerciseId))])
    go('/workout')
  }

  return (
    <main class="page">
      <header class="top">
        <button class="icon-btn" onClick={() => history.back()} aria-label="Back"><Icon name="back" /></button>
        <div class="top-title"><strong>Session</strong></div>
        <button class="btn primary" onClick={repeat}>Repeat</button>
      </header>
      <section class="card session-meta">
        <label class="field">
          <span>Date{s.dateEstimated ? ' (estimated)' : ''}</span>
          <input class="text" type="date" value={s.date} onChange={(e) => e.currentTarget.value && save({ date: e.currentTarget.value, dateEstimated: undefined })} />
        </label>
        <label class="field">
          <span>Gym</span>
          <select class="text" value={s.gymId} onChange={(e) => save({ gymId: e.currentTarget.value })}>
            {gyms.value.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
        {s.startedAt && s.endedAt && <div class="muted small">Duration {fmtDuration(s.endedAt - s.startedAt)}</div>}
      </section>
      {s.exercises.map((entry, i) => (
        <ExerciseBlock
          key={`${entry.exerciseId}-${i}`}
          entry={entry}
          index={i}
          gymId={s.gymId}
          live={false}
          records={records}
          prior={prior}
          onChange={(e) => save({ exercises: s.exercises.map((x, j) => (j === i ? e : x)) })}
          onRemove={() => save({ exercises: s.exercises.filter((_, j) => j !== i) })}
        />
      ))}
      <button class="btn xl block add-ex" onClick={() => setPicking(true)}>+ Add exercise</button>
      <button
        class="btn block ghost danger-text"
        onClick={async () => {
          if (await confirmDialog({ title: 'Delete session?', message: 'This cannot be undone.', ok: 'Delete', danger: true })) {
            await deleteSession(s.id)
            history.back()
          }
        }}
      >
        Delete session
      </button>
      {picking && (
        <ExercisePicker
          gymId={s.gymId}
          sessions={all}
          onClose={() => setPicking(false)}
          onPick={(ex) => {
            setPicking(false)
            save({ exercises: [...s.exercises, { exerciseId: ex.id, sets: [{ ...blankSet(ex.defaultType), done: undefined }] }] })
          }}
        />
      )}
    </main>
  )
}
