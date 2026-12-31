import { signal } from '@preact/signals'
import { useState } from 'preact/hooks'
import { LogCard, WeekTracker, gymStyle } from '../components'
import { fmtDuration, todayISO } from '../format'
import { gymLog } from '../history'
import { go } from '../route'
import { type FinishSummary, active, addGym, exercises, gymName, gyms, meta, sessions, startWorkout } from '../store'
import type { Session } from '../types'
import { Sheet, promptDialog, useNow } from '../ui'

const BACKUP_EVERY = 14 * 24 * 3600 * 1000
const LOG_PAGE = 5

export const finishSummary = signal<FinishSummary | null>(null)

export function Home() {
  const now = useNow(30000)
  const a = active.value
  const [gymId, setGymId] = useState(meta.value.lastGymId ?? gyms.value[0]?.id)
  const lastBackup = meta.value.lastBackupAt ?? meta.value.seededAt ?? now
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(LOG_PAGE)
  // during a workout the log follows the gym you're training at
  const logGym = a ? a.gymId : gymId
  const log = logGym ? gymLog(logGym, query, sessions.value, exercises.value) : []
  const summary = finishSummary.value

  const newGym = async () => {
    const name = await promptDialog({ title: 'New gym', ok: 'Add' })
    if (name) setGymId((await addGym(name)).id)
  }

  const repeat = async (s: Session) => {
    await startWorkout(s.gymId, [...new Set(s.exercises.map((e) => e.exerciseId))])
    go('/workout')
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
        <section class="card hero" style={gymId && gymStyle(gymId)}>
          <div class="label">Gym</div>
          <div class="chips">
            {gyms.value.map((g) => (
              <button
                key={g.id}
                class={`chip gym ${g.id === gymId ? 'on' : ''}`}
                style={gymStyle(g.id)}
                onClick={() => {
                  setGymId(g.id)
                  setShown(LOG_PAGE)
                }}
              >
                {g.name}
              </button>
            ))}
            <button class="chip add" onClick={newGym}>+ Gym</button>
          </div>
          <button
            class="btn primary xl block gym-start"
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
      {logGym && (
        <>
          <h2 class="log-title" style={gymStyle(logGym)}>Past workouts at {gymName(logGym)}</h2>
          <input class="text search" type="search" placeholder="Find an exercise…" value={query} onInput={(e) => setQuery(e.currentTarget.value)} />
          {!log.length && <p class="muted small log-empty">{query.trim() ? `No workouts here with “${query.trim()}”.` : 'No workouts at this gym yet.'}</p>}
          {log.slice(0, shown).map(({ session, hits }) => (
            <LogCard key={session.id} session={session} hits={hits} onRepeat={a ? undefined : () => repeat(session)} />
          ))}
          {log.length > shown && (
            <button class="btn block ghost" onClick={() => setShown(shown + LOG_PAGE)}>Show older ({log.length - shown})</button>
          )}
        </>
      )}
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
