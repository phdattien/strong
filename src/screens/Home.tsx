import { signal } from '@preact/signals'
import { useState } from 'preact/hooks'
import { SessionCard, WeekTracker } from '../components'
import { fmtDuration, todayISO } from '../format'
import { go } from '../route'
import { type FinishSummary, active, addGym, gymName, gyms, meta, sessions, startWorkout } from '../store'
import { Sheet, promptDialog, useNow } from '../ui'

const BACKUP_EVERY = 14 * 24 * 3600 * 1000

export const finishSummary = signal<FinishSummary | null>(null)

export function Home() {
  const now = useNow(30000)
  const a = active.value
  const [gymId, setGymId] = useState(meta.value.lastGymId ?? gyms.value[0]?.id)
  const lastBackup = meta.value.lastBackupAt ?? meta.value.seededAt ?? now
  const recent = sessions.value.slice(-5).reverse()
  const summary = finishSummary.value

  const newGym = async () => {
    const name = await promptDialog({ title: 'New gym', ok: 'Add' })
    if (name) setGymId((await addGym(name)).id)
  }

  return (
    <main class="page">
      <h1>Strong</h1>
      {now - lastBackup > BACKUP_EVERY && (
        <button class="banner" onClick={() => go('/settings')}>
          No backup in over 2 weeks. Tap to export one.
        </button>
      )}
      {a ? (
        <section class="card hero">
          <div class="muted live">Workout in progress · {gymName(a.gymId)}</div>
          <div class="big">{fmtDuration(now - (a.startedAt ?? now))}</div>
          <button class="btn primary xl block" onClick={() => go('/workout')}>Continue workout</button>
        </section>
      ) : (
        <section class="card hero">
          <div class="label">Gym</div>
          <div class="chips">
            {gyms.value.map((g) => (
              <button key={g.id} class={`chip ${g.id === gymId ? 'on' : ''}`} onClick={() => setGymId(g.id)}>{g.name}</button>
            ))}
            <button class="chip add" onClick={newGym}>+ Gym</button>
          </div>
          <button
            class="btn primary xl block"
            disabled={!gymId}
            onClick={async () => {
              await startWorkout(gymId!)
              go('/workout')
            }}
          >
            Start workout
          </button>
        </section>
      )}
      <WeekTracker today={todayISO(new Date(now))} />
      <h2>Recent</h2>
      {recent.map((s) => <SessionCard key={s.id} session={s} />)}
      {summary && (
        <Sheet title="Workout saved 💪" onClose={() => (finishSummary.value = null)}>
          <div class="stats">
            <div><div class="big">{fmtDuration(summary.durationMs)}</div><div class="muted small">duration</div></div>
            <div><div class="big">{summary.setCount}</div><div class="muted small">sets</div></div>
            <div><div class="big">{summary.records}</div><div class="muted small">records 🏆</div></div>
          </div>
          <button class="btn primary block" onClick={() => (finishSummary.value = null)}>Done</button>
        </Sheet>
      )}
    </main>
  )
}
