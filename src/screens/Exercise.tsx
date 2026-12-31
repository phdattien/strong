import { useState } from 'preact/hooks'
import { fmtDate, fmtNum, fmtSeconds, fmtSet, fmtWeight } from '../format'
import { atGym, lastPerformance, metricOf, recordsFor, series, setReps, setsOf, topSet } from '../history'
import { go } from '../route'
import { exerciseById, gymName, gyms, meta, sessions } from '../store'
import { Chart, Icon } from '../ui'

export function ExerciseScreen(props: { id: string }) {
  const ex = exerciseById(props.id)
  const all = sessions.value
  const metric = ex ? metricOf(ex, all) : 'reps'
  const usedGyms = gyms.value.filter((g) => all.some((s) => s.gymId === g.id && setsOf(s, props.id).length))
  const defaultGym = () => {
    if (metric !== 'weight') return null
    const last = meta.value.lastGymId
    if (last && usedGyms.some((g) => g.id === last)) return last
    return lastPerformance(props.id, null, all)?.session.gymId ?? null
  }
  const [gymId, setGymId] = useState<string | null>(defaultGym)
  if (!ex) {
    go('/')
    return null
  }

  const scoped = all.filter((s) => atGym(s, gymId) && setsOf(s, ex.id).length)
  const fmtValue = (v: number) => (metric === 'weight' ? fmtWeight(v) : metric === 'seconds' ? fmtSeconds(v) : `${v} reps`)
  const r = recordsFor(ex.id, gymId, all)
  const allSets = scoped.flatMap((s) => setsOf(s, ex.id))

  return (
    <main class="page">
      <header class="top">
        <button class="icon-btn" onClick={() => history.back()} aria-label="Back"><Icon name="back" /></button>
        <div class="top-title"><strong>{ex.name}</strong></div>
        <span />
      </header>
      {usedGyms.length > 1 && (
        <div class="chips">
          <button class={`chip ${gymId === null ? 'on' : ''}`} onClick={() => setGymId(null)}>All gyms</button>
          {usedGyms.map((g) => (
            <button key={g.id} class={`chip ${g.id === gymId ? 'on' : ''}`} onClick={() => setGymId(g.id)}>{g.name}</button>
          ))}
        </div>
      )}
      <section class="card">
        <h3>Records{gymId ? ` · ${gymName(gymId)}` : ''}</h3>
        {!allSets.length && <p class="muted small">Nothing logged yet.</p>}
        {metric === 'weight' && r.maxWeight != null && (
          <>
            <div class="record-top">Heaviest: <strong>{fmtSet(topSet(allSets.filter((s) => s.weight != null)))}</strong></div>
            <div class="records">
              {[...r.repsAtWeight.entries()]
                .sort((a, b) => b[0] - a[0])
                .slice(0, 8)
                .map(([w, reps]) => (
                  <div key={w} class="record"><span>{fmtNum(w)}kg</span><strong>{reps} reps</strong></div>
                ))}
            </div>
          </>
        )}
        {metric === 'reps' && r.maxBodyweightReps != null && <div class="record-top">Most reps: <strong>{r.maxBodyweightReps}</strong></div>}
        {metric === 'seconds' && r.maxSeconds != null && <div class="record-top">Longest: <strong>{fmtSeconds(r.maxSeconds)}</strong></div>}
      </section>
      <section class="card">
        <h3>{metric === 'weight' ? 'Heaviest set' : metric === 'seconds' ? 'Longest set' : 'Most reps'} per session</h3>
        <Chart points={series(ex, gymId, all)} format={fmtValue} />
      </section>
      <h2>History</h2>
      {[...scoped].reverse().map((s) => (
        <button key={s.id} class="card session-card" onClick={() => go(`/session/${s.id}`)}>
          <div class="session-top">
            <strong>{fmtDate(s.date)}</strong>
            <span class="muted small">{gymName(s.gymId)}</span>
          </div>
          <div class="session-ex">{setsOf(s, ex.id).map(fmtSet).join(', ')}</div>
        </button>
      ))}
      {metric === 'reps' && allSets.some((s) => s.weight != null && setReps(s) != null) && (
        <p class="muted small">Assisted or weighted sets are listed in history but not counted in the bodyweight record.</p>
      )}
    </main>
  )
}
