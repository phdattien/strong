import { useState } from 'preact/hooks'
import { ExerciseBlock, ExercisePicker } from '../components'
import { fmtClock, fmtDuration } from '../format'
import { findRecords, prefill } from '../history'
import { go } from '../route'
import { active, adjustRest, discardWorkout, exercises, finishWorkout, gymName, meta, sessions, updateActive } from '../store'
import { Icon, confirmDialog, useNow } from '../ui'
import { finishSummary } from './Home'

function RestBar(props: { endsAt: number; totalMs: number; now: number }) {
  const left = props.endsAt - props.now
  if (left <= 0) return null
  const shift = (ms: number) =>
    updateActive((a) => {
      a.restEndsAt = (a.restEndsAt ?? Date.now()) + ms
      a.restTotalMs = (a.restTotalMs ?? 0) + ms
    })
  return (
    <div class="rest" style={{ '--p': String(Math.min(1, left / props.totalMs)) }}>
      <span>Rest</span>
      <strong>{fmtClock(left)}</strong>
      <button onClick={() => shift(-15000)}>−15</button>
      <button onClick={() => shift(15000)}>+15</button>
      <button
        onClick={() =>
          updateActive((a) => {
            delete a.restEndsAt
            delete a.restTotalMs
          })
        }
      >
        Skip
      </button>
    </div>
  )
}

export function Workout() {
  const now = useNow()
  const [picking, setPicking] = useState(false)
  const a = active.value
  if (!a) {
    go('/')
    return null
  }
  const prior = sessions.value
  const records = findRecords(a, prior, exercises.value, true)

  const finish = async () => {
    const pending = a.exercises.flatMap((e) => e.sets).filter((s) => !s.done).length
    if (pending && !(await confirmDialog({ title: 'Finish workout?', message: `${pending} unchecked set${pending > 1 ? 's' : ''} will be dropped.`, ok: 'Finish' }))) return
    const summary = await finishWorkout()
    if (!summary) {
      if (!(await confirmDialog({ title: 'Nothing logged', message: 'No sets are checked. Discard this workout?', ok: 'Discard', danger: true }))) return
      await discardWorkout()
    }
    finishSummary.value = summary
    go('/')
  }

  return (
    <main class="page workout">
      <header class="top">
        <button class="icon-btn" onClick={() => go('/')} aria-label="Back"><Icon name="back" /></button>
        <div class="top-title">
          <strong>{gymName(a.gymId)}</strong>
          <span class="muted small">{fmtDuration(now - (a.startedAt ?? now))}</span>
        </div>
        <button class="btn primary" onClick={finish}>Finish</button>
      </header>
      {a.restEndsAt && <RestBar endsAt={a.restEndsAt} totalMs={a.restTotalMs ?? meta.value.restSeconds * 1000} now={now} />}
      {a.exercises.map((entry, i) => (
        <ExerciseBlock
          key={`${entry.exerciseId}-${i}`}
          entry={entry}
          index={i}
          gymId={a.gymId}
          live
          records={records}
          prior={prior}
          onChange={(e) => updateActive((w) => void (w.exercises[i] = e))}
          onRemove={() => updateActive((w) => void w.exercises.splice(i, 1))}
          onSetDone={() =>
            updateActive((w) => {
              w.restTotalMs = meta.value.restSeconds * 1000
              w.restEndsAt = Date.now() + w.restTotalMs
            })
          }
        />
      ))}
      <button class="btn xl block add-ex" onClick={() => setPicking(true)}>+ Add exercise</button>
      <div class="rest-default muted small">
        Rest timer:
        <button class="link" onClick={() => adjustRest(-15)}>−</button>
        {fmtClock(meta.value.restSeconds * 1000)}
        <button class="link" onClick={() => adjustRest(15)}>+</button>
      </div>
      <button
        class="btn block ghost danger-text"
        onClick={async () => {
          if (await confirmDialog({ title: 'Discard workout?', message: 'Everything logged in this workout is lost.', ok: 'Discard', danger: true })) {
            await discardWorkout()
            go('/')
          }
        }}
      >
        Discard workout
      </button>
      {picking && (
        <ExercisePicker
          gymId={a.gymId}
          sessions={prior}
          onClose={() => setPicking(false)}
          onPick={(ex) => {
            setPicking(false)
            updateActive((w) => void w.exercises.push({ exerciseId: ex.id, sets: prefill(ex, w.gymId, prior) }))
          }}
        />
      )}
    </main>
  )
}
