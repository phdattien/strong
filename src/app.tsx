import { route, go } from './route'
import { active, ready } from './store'
import { Dialogs } from './ui'
import { ExerciseScreen } from './screens/Exercise'
import { History, SessionScreen } from './screens/History'
import { Home } from './screens/Home'
import { Settings } from './screens/Settings'
import { Workout } from './screens/Workout'

const TABS = [
  { name: '', label: 'Home', icon: '🏋️' },
  { name: 'history', label: 'History', icon: '📅' },
  { name: 'settings', label: 'Settings', icon: '⚙️' },
]

export function App() {
  if (!ready.value) return <div class="loading">Loading…</div>
  const { name, id } = route.value
  let screen
  switch (name) {
    case 'workout': screen = <Workout />; break
    case 'history': screen = <History />; break
    case 'session': screen = id ? <SessionScreen key={id} id={id} /> : <History />; break
    case 'exercise': screen = id ? <ExerciseScreen key={id} id={id} /> : <Home />; break
    case 'settings': screen = <Settings />; break
    default: screen = <Home />
  }
  const tab = name === 'session' ? 'history' : name === 'exercise' ? null : name
  return (
    <>
      {screen}
      {name !== 'workout' && (
        <nav class="tabs">
          {TABS.map((t) => (
            <button key={t.name} class={tab === t.name ? 'on' : ''} onClick={() => go(`/${t.name}`)}>
              <span class="tab-icon">{t.name === '' && active.value ? '⏱️' : t.icon}</span>
              {t.label}
            </button>
          ))}
        </nav>
      )}
      <Dialogs />
    </>
  )
}
