import { useMemo, useState } from 'preact/hooks'
import { fmtDate, fmtSet, isSided } from './format'
import { countSets, groupSets, lastPerformance, nextSet, otherGymHint, scopeGym, usageCount } from './history'
import { go } from './route'
import { createExercise, exerciseById, exercises, gymName, gyms, meta, sessions } from './store'
import type { Exercise, Session, SessionExercise, SetType, WorkSet } from './types'
import { Icon, NumField, Sheet, confirmDialog } from './ui'
import { recentWeeks, weekStreak } from './weeks'

function SetMenu(props: { set: WorkSet; onChange: (s: WorkSet) => void; onDelete: () => void; onClose: () => void }) {
  const { set } = props
  const sided = isSided(set)
  const setType = (type: SetType) => {
    const base = { type, weight: set.weight, note: set.note, done: set.done }
    props.onChange(type === 'time' ? { ...base, seconds: set.seconds ?? null } : { ...base, reps: null })
  }
  const toggleSided = () => {
    const { reps, repsRight, repsLeft, ...rest } = set
    props.onChange(sided ? { ...rest, reps: repsRight ?? repsLeft ?? null } : { ...rest, repsRight: reps ?? null, repsLeft: reps ?? null })
  }
  return (
    <Sheet title="Set" onClose={props.onClose}>
      <div class="seg">
        <button class={set.type === 'reps' ? 'on' : ''} onClick={() => setType('reps')}>Reps</button>
        <button class={set.type === 'time' ? 'on' : ''} onClick={() => setType('time')}>Time</button>
      </div>
      {set.type === 'reps' && (
        <label class="row-toggle">
          <input type="checkbox" checked={sided} onChange={toggleSided} /> Right / left reps
        </label>
      )}
      <label class="field">
        <span>Note</span>
        <input class="text" value={set.note ?? ''} placeholder="e.g. purple band, fast" onInput={(e) => props.onChange({ ...set, note: e.currentTarget.value || undefined })} />
      </label>
      <button class="btn block danger-text" onClick={props.onDelete}>Delete set</button>
    </Sheet>
  )
}

function SetRow(props: { set: WorkSet; index: number; live: boolean; record: boolean; onChange: (s: WorkSet) => void; onDelete: () => void; onDone: () => void }) {
  const { set } = props
  const [menu, setMenu] = useState(false)
  const sided = set.type === 'reps' && isSided(set)
  const patch = (p: Partial<WorkSet>) => props.onChange({ ...set, ...p })
  return (
    <div class={`set ${props.live && set.done ? 'done' : ''}`}>
      <div class="set-main">
        <button class={`set-idx ${props.record ? 'pr' : ''}`} onClick={() => setMenu(true)} aria-label="Set options">
          {props.record ? '🏆' : props.index + 1}
        </button>
        <NumField label="weight" value={set.weight} step={2.5} placeholder="BW" onChange={(weight) => patch({ weight })} />
        {set.type === 'time' ? (
          <NumField label="seconds" value={set.seconds} step={5} integer placeholder="sec" onChange={(seconds) => patch({ seconds })} />
        ) : sided ? (
          <div class="sided">
            <NumField label="right reps" value={set.repsRight} step={1} integer placeholder="R" steppers={false} onChange={(repsRight) => patch({ repsRight })} />
            <NumField label="left reps" value={set.repsLeft} step={1} integer placeholder="L" steppers={false} onChange={(repsLeft) => patch({ repsLeft })} />
          </div>
        ) : (
          <NumField label="reps" value={set.reps} step={1} integer placeholder="reps" onChange={(reps) => patch({ reps })} />
        )}
        {props.live && (
          <button class={`check ${set.done ? 'on' : ''}`} onClick={props.onDone} aria-label={set.done ? 'Undo set' : 'Log set'}><Icon name="check" /></button>
        )}
      </div>
      {set.note && <div class="set-note">{set.note}</div>}
      {menu && (
        <SetMenu
          set={set}
          onChange={props.onChange}
          onClose={() => setMenu(false)}
          onDelete={() => {
            setMenu(false)
            props.onDelete()
          }}
        />
      )}
    </div>
  )
}

export function ExerciseBlock(props: {
  entry: SessionExercise
  index: number
  gymId: string
  live: boolean
  records: Set<string>
  /** finished sessions before this one, oldest first */
  prior: Session[]
  onChange: (e: SessionExercise) => void
  onRemove: () => void
  /** called when a set is checked off */
  onSetDone?: () => void
}) {
  const { entry, prior } = props
  const ex = exerciseById(entry.exerciseId)
  if (!ex) return null
  // the current entry counts too: weights typed in now make the exercise gym-scoped
  const scope = scopeGym(ex, props.gymId, [...prior, { id: '', date: '', gymId: props.gymId, exercises: [entry] }])
  const last = props.live ? lastPerformance(ex.id, scope, prior) : null
  const hint = props.live ? otherGymHint(ex, props.gymId, prior, gyms.value) : null
  const setSets = (sets: WorkSet[]) => props.onChange({ ...entry, sets })
  const addSet = () => {
    const next = nextSet(entry.sets, ex)
    setSets([...entry.sets, props.live ? next : { ...next, done: undefined }])
  }
  return (
    <section class="card ex-block">
      <div class="ex-head">
        <button class="ex-name" onClick={() => go(`/exercise/${ex.id}`)}>{ex.name}</button>
        <button
          class="icon-btn"
          aria-label="Remove exercise"
          onClick={async () => {
            if (await confirmDialog({ title: `Remove ${ex.name}?`, message: 'Its sets in this session are deleted.', ok: 'Remove', danger: true })) props.onRemove()
          }}
        >
          <Icon name="close" />
        </button>
      </div>
      {last && <div class="muted small">Last time {fmtDate(last.session.date, false)}: {last.sets.map(fmtSet).join(', ')}</div>}
      {hint && <div class="hint small">{hint}</div>}
      <div class="set-head">
        <span>Set</span>
        <span>kg</span>
        <span>{entry.sets.some((s) => s.type === 'time') && !entry.sets.some((s) => s.type === 'reps') ? 'Seconds' : 'Reps'}</span>
        {props.live && <span />}
      </div>
      {entry.sets.map((set, i) => (
        <SetRow
          key={i}
          set={set}
          index={i}
          live={props.live}
          record={props.records.has(`${props.index}:${i}`)}
          onChange={(s) => setSets(entry.sets.with(i, s))}
          onDelete={() => setSets(entry.sets.filter((_, j) => j !== i))}
          onDone={() => {
            setSets(entry.sets.with(i, { ...set, done: !set.done }))
            if (!set.done) props.onSetDone?.()
          }}
        />
      ))}
      <button class="btn block ghost add-set" onClick={addSet}>
        + Add set
      </button>
    </section>
  )
}

export function ExercisePicker(props: { gymId: string; sessions: Session[]; onPick: (ex: Exercise) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const ranked = useMemo(
    () =>
      exercises.value
        .map((ex) => ({ ex, here: usageCount(ex.id, props.gymId, props.sessions), total: usageCount(ex.id, null, props.sessions) }))
        .sort((a, b) => b.here - a.here || b.total - a.total || a.ex.name.localeCompare(b.ex.name)),
    [props.gymId],
  )
  const query = q.trim().toLowerCase()
  const list = query ? ranked.filter((r) => r.ex.name.toLowerCase().includes(query)) : ranked
  const exact = ranked.some((r) => r.ex.name.toLowerCase() === query)
  const create = async (type: SetType) => props.onPick(await createExercise(q, type))
  return (
    <Sheet title="Add exercise" onClose={props.onClose} tall>
      <input class="text search" placeholder="Search or create…" value={q} onInput={(e) => setQ(e.currentTarget.value)} autoFocus />
      <div class="pick-list">
        {query && !exact && (
          <div class="create-row">
            <button class="btn primary" onClick={() => create('reps')}>+ Create “{q.trim()}”</button>
            <button class="btn" onClick={() => create('time')}>as timed</button>
          </div>
        )}
        {list.map(({ ex, here }) => (
          <button key={ex.id} class="pick" onClick={() => props.onPick(ex)}>
            <span>{ex.name}</span>
            {here > 0 && <span class="muted small">{here}× here</span>}
          </button>
        ))}
      </div>
    </Sheet>
  )
}

const GYM_COLORS = 6

/** Sets `--gym` to the gym's color, picked by its position in the gym list. */
export function gymStyle(gymId: string) {
  const i = Math.max(0, gyms.value.findIndex((g) => g.id === gymId))
  return { '--gym': `var(--gym-${i % GYM_COLORS})` }
}

/** A past session spelled out: every exercise with its sets, so you can see what to do today. */
export function LogCard(props: { session: Session; hits: string[]; onRepeat?: () => void }) {
  const s = props.session
  return (
    <section class="card log-card" style={gymStyle(s.gymId)}>
      <button class="log-head" onClick={() => go(`/session/${s.id}`)}>
        <strong>{fmtDate(s.date)}{s.dateEstimated ? ' ~' : ''}</strong>
        <span class="muted small">{countSets(s)} sets</span>
      </button>
      <ul class="log-ex">
        {s.exercises.map((e, i) => (
          <li key={i} class={props.hits.includes(e.exerciseId) ? 'hit' : ''}>
            <span class="log-name">{exerciseById(e.exerciseId)?.name ?? '?'}</span>
            <span class="log-sets">
              {groupSets(e.sets).map(({ set, count }, j) => (
                <span key={j} class="set-pill">{fmtSet(set)}{count > 1 && <b>×{count}</b>}</span>
              ))}
            </span>
          </li>
        ))}
      </ul>
      {props.onRepeat && <button class="btn block log-repeat" onClick={props.onRepeat}>Do this workout again</button>}
    </section>
  )
}

export function SessionCard(props: { session: Session }) {
  const s = props.session
  const names = s.exercises.map((e) => exerciseById(e.exerciseId)?.name ?? '?')
  return (
    <button class="card session-card" onClick={() => go(`/session/${s.id}`)}>
      <div class="session-top">
        <strong>{fmtDate(s.date)}{s.dateEstimated ? ' ~' : ''}</strong>
        <span class="muted small">{countSets(s)} sets</span>
      </div>
      <div class="gym-tag small" style={gymStyle(s.gymId)}>{gymName(s.gymId)}</div>
      <div class="session-ex">{names.join(' · ')}</div>
    </button>
  )
}

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const TRACKED_WEEKS = 12

export function WeekTracker(props: { today: string }) {
  const { today } = props
  const goal = meta.value.weeklyGoal
  const all = sessions.value
  const { weeks, streak } = useMemo(() => {
    const trained = new Set(all.map((s) => s.date))
    return { weeks: recentWeeks(trained, today, TRACKED_WEEKS), streak: weekStreak(trained, today, goal) }
  }, [all, today, goal])
  const current = weeks[weeks.length - 1]
  const hits = weeks.filter((w) => w.count >= goal).length
  return (
    <section class="card weeks">
      <div class="weeks-head">
        <div>
          <div class="label">This week</div>
          <div class="big">{current.count}<span class="muted"> / {goal}</span></div>
        </div>
        {streak > 0 && <div class="streak">🔥 {streak} week{streak > 1 ? 's' : ''}</div>}
      </div>
      <div class="week-now">
        {current.days.map((d, i) => (
          <div key={d.date} class={`day ${d.trained ? 'on' : ''} ${d.date === today ? 'today' : ''}`}>
            <span>{DAY_LETTERS[i]}</span>
            <i class="dot" />
          </div>
        ))}
      </div>
      <div class="label">Last {TRACKED_WEEKS} weeks · goal hit {hits}×</div>
      <div class="week-grid">
        {weeks.map((w) => (
          <div key={w.start} class={`week-col ${w.count >= goal ? 'hit' : ''}`}>
            {w.days.map((d) => <i key={d.date} class={`dot ${d.trained ? 'on' : ''} ${d.date > today ? 'future' : ''}`} />)}
          </div>
        ))}
      </div>
    </section>
  )
}
