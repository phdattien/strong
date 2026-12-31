import { useRef, useState } from 'preact/hooks'
import { fmtClock, fmtDate, todayISO } from '../format'
import { usageCount } from '../history'
import { go } from '../route'
import {
  deleteExercise,
  deleteGym,
  exercises,
  exportBackup,
  gymUsage,
  gyms,
  importBackup,
  meta,
  mergeExercise,
  renameGym,
  saveMeta,
  sessions,
  updateExercise,
} from '../store'
import type { Exercise, Gym } from '../types'
import { Sheet, alertDialog, chooseDialog, confirmDialog, promptDialog } from '../ui'

function ExerciseSheet(props: { ex: Exercise; onClose: () => void }) {
  const { ex } = props
  const used = usageCount(ex.id, null, sessions.value)
  const rename = async () => {
    const name = await promptDialog({ title: 'Rename exercise', value: ex.name })
    if (name) await updateExercise({ ...ex, name })
  }
  const merge = async () => {
    const into = await chooseDialog({
      title: `Merge ${ex.name} into…`,
      message: 'All its sets move to the chosen exercise.',
      options: exercises.value.filter((e) => e.id !== ex.id).map((e) => ({ label: e.name, value: e.id })),
    })
    if (!into) return
    const target = exercises.value.find((e) => e.id === into)!
    if (await confirmDialog({ title: `Merge into ${target.name}?`, message: `${ex.name} disappears and its ${used} session(s) become ${target.name}.`, ok: 'Merge' })) {
      await mergeExercise(ex.id, into)
      props.onClose()
    }
  }
  const remove = async () => {
    if (await confirmDialog({ title: `Delete ${ex.name}?`, message: used ? `Its sets in ${used} session(s) are deleted too.` : undefined, ok: 'Delete', danger: true })) {
      await deleteExercise(ex.id)
      props.onClose()
    }
  }
  return (
    <Sheet title={ex.name} onClose={props.onClose}>
      <p class="muted small">Used in {used} session(s)</p>
      <div class="seg">
        <button class={ex.defaultType === 'reps' ? 'on' : ''} onClick={() => updateExercise({ ...ex, defaultType: 'reps' })}>Reps</button>
        <button class={ex.defaultType === 'time' ? 'on' : ''} onClick={() => updateExercise({ ...ex, defaultType: 'time' })}>Time</button>
      </div>
      <button class="btn block" onClick={() => go(`/exercise/${ex.id}`)}>View history</button>
      <button class="btn block" onClick={rename}>Rename</button>
      <button class="btn block" onClick={merge}>Merge into…</button>
      <button class="btn block danger-text" onClick={remove}>Delete</button>
    </Sheet>
  )
}

async function gymActions(g: Gym) {
  const action = await chooseDialog({
    title: g.name,
    options: [
      { label: 'Rename', value: 'rename' },
      { label: 'Delete', value: 'delete' },
    ],
  })
  if (action === 'rename') {
    const name = await promptDialog({ title: 'Rename gym', value: g.name })
    if (name) await renameGym(g.id, name)
  } else if (action === 'delete') {
    const n = gymUsage(g.id)
    if (n) return alertDialog(`Can't delete ${g.name}`, `${n} session(s) use this gym. Move them to another gym first.`)
    if (await confirmDialog({ title: `Delete ${g.name}?`, ok: 'Delete', danger: true })) await deleteGym(g.id)
  }
}

export function Settings() {
  const [ex, setEx] = useState<Exercise | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const m = meta.value

  const doImport = async (file: File) => {
    const text = await file.text()
    if (!(await confirmDialog({ title: 'Replace all data?', message: 'Everything in the app is replaced by this backup.', ok: 'Replace', danger: true }))) return
    try {
      await importBackup(text)
      await alertDialog('Backup restored')
    } catch (e) {
      await alertDialog('Import failed', (e as Error).message)
    }
  }

  return (
    <main class="page">
      <h1>Settings</h1>

      <h2>Backup</h2>
      <section class="card">
        <p class="muted small">
          Last backup: {m.lastBackupAt ? fmtDate(todayISO(new Date(m.lastBackupAt))) : 'never'}
        </p>
        <button class="btn primary block" onClick={() => exportBackup().catch((e) => alertDialog('Export failed', e.message))}>Export backup</button>
        <button class="btn block" onClick={() => fileRef.current?.click()}>Import backup</button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.currentTarget.files?.[0]
            e.currentTarget.value = ''
            if (f) doImport(f)
          }}
        />
      </section>

      <h2>Rest timer</h2>
      <section class="card rest-setting">
        <button class="btn" onClick={() => saveMeta({ restSeconds: Math.max(15, m.restSeconds - 15) })}>−15s</button>
        <strong>{fmtClock(m.restSeconds * 1000)}</strong>
        <button class="btn" onClick={() => saveMeta({ restSeconds: m.restSeconds + 15 })}>+15s</button>
      </section>

      <h2>Gyms</h2>
      <section class="card list">
        {gyms.value.map((g) => (
          <button key={g.id} class="list-row" onClick={() => gymActions(g)}>
            <span>{g.name}</span>
            <span class="muted small">{gymUsage(g.id)} sessions</span>
          </button>
        ))}
      </section>

      <h2>Exercises</h2>
      <section class="card list">
        {exercises.value.map((e) => (
          <button key={e.id} class="list-row" onClick={() => setEx(e)}>
            <span>{e.name}</span>
            <span class="muted small">{usageCount(e.id, null, sessions.value)}×{e.defaultType === 'time' ? ' · timed' : ''}</span>
          </button>
        ))}
      </section>
      {ex && <ExerciseSheet ex={exercises.value.find((e) => e.id === ex.id) ?? ex} onClose={() => setEx(null)} />}
    </main>
  )
}
