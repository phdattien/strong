import { route, go } from './route'
import { active, ready } from './store'
import { Dialogs, Icon, type IconName } from './ui'
import { ExerciseScreen } from './screens/Exercise'
import { History, SessionScreen } from './screens/History'
import { Home } from './screens/Home'
import { Settings } from './screens/Settings'
import { Workout } from './screens/Workout'

const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: '', label: 'Home', icon: 'home' },
  { name: 'history', label: 'History', icon: 'history' },
  { name: 'settings', label: 'Settings', icon: 'settings' },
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
              <Icon class="tab-icon" name={t.name === '' && active.value ? 'timer' : t.icon} />
              {t.label}
            </button>
          ))}
        </nav>
      )}
      <Dialogs />
    </>
  )
}
