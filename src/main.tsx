import { render } from 'preact'
import { registerSW } from 'virtual:pwa-register'
import { App } from './app'
import { init } from './store'
import './styles.css'

registerSW({ immediate: true })
init()
render(<App />, document.getElementById('app')!)
