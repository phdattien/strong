import { signal } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { fmtNum } from './format'

// Dialogs (in-app replacements for confirm/prompt, which block standalone PWAs badly)

type Dialog =
  | { kind: 'confirm'; title: string; message?: string; ok: string; danger?: boolean; resolve: (v: boolean) => void }
  | { kind: 'prompt'; title: string; value: string; ok: string; resolve: (v: string | null) => void }
  | { kind: 'choose'; title: string; message?: string; options: { label: string; value: string }[]; resolve: (v: string | null) => void }

const dialog = signal<Dialog | null>(null)

export const confirmDialog = (o: { title: string; message?: string; ok?: string; danger?: boolean }) =>
  new Promise<boolean>((resolve) => (dialog.value = { kind: 'confirm', ok: 'OK', ...o, resolve }))

export const promptDialog = (o: { title: string; value?: string; ok?: string }) =>
  new Promise<string | null>((resolve) => (dialog.value = { kind: 'prompt', value: '', ok: 'Save', ...o, resolve }))

export const chooseDialog = (o: { title: string; message?: string; options: { label: string; value: string }[] }) =>
  new Promise<string | null>((resolve) => (dialog.value = { kind: 'choose', ...o, resolve }))

export const alertDialog = (title: string, message?: string) => confirmDialog({ title, message, ok: 'OK' }).then(() => {})

export function Dialogs() {
  const d = dialog.value
  const [text, setText] = useState('')
  useEffect(() => {
    if (d?.kind === 'prompt') setText(d.value)
  }, [d])
  if (!d) return null
  const close = (v: never) => {
    dialog.value = null
    d.resolve(v)
  }
  return (
    <div class="overlay center" onClick={(e) => e.target === e.currentTarget && close((d.kind === 'confirm' ? false : null) as never)}>
      <div class="dialog">
        <h3>{d.title}</h3>
        {'message' in d && d.message && <p class="muted">{d.message}</p>}
        {d.kind === 'prompt' && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (text.trim()) close(text.trim() as never)
            }}
          >
            <input class="text" value={text} onInput={(e) => setText(e.currentTarget.value)} autoFocus />
            <div class="dialog-actions">
              <button type="button" class="btn" onClick={() => close(null as never)}>Cancel</button>
              <button class="btn primary" disabled={!text.trim()}>{d.ok}</button>
            </div>
          </form>
        )}
        {d.kind === 'confirm' && (
          <div class="dialog-actions">
            {d.ok !== 'OK' || d.danger ? <button class="btn" onClick={() => close(false as never)}>Cancel</button> : null}
            <button class={`btn ${d.danger ? 'danger' : 'primary'}`} onClick={() => close(true as never)}>{d.ok}</button>
          </div>
        )}
        {d.kind === 'choose' && (
          <div class="choose-list">
            {d.options.map((o) => (
              <button key={o.value} class="btn block" onClick={() => close(o.value as never)}>{o.label}</button>
            ))}
            <button class="btn block ghost" onClick={() => close(null as never)}>Cancel</button>
          </div>
        )}
      </div>
    </div>
  )
}

export function Sheet(props: { title?: string; onClose: () => void; children: ComponentChildren; tall?: boolean }) {
  return (
    <div class="overlay" onClick={(e) => e.target === e.currentTarget && props.onClose()}>
      <div class={`sheet ${props.tall ? 'tall' : ''}`}>
        <div class="sheet-head">
          <h3>{props.title}</h3>
          <button class="icon-btn" onClick={props.onClose} aria-label="Close">✕</button>
        </div>
        {props.children}
      </div>
    </div>
  )
}

/** Number input with − / + buttons. Keeps its own text while focused so "22." can be typed. */
export function NumField(props: {
  value: number | null | undefined
  onChange: (v: number | null) => void
  step: number
  placeholder?: string
  label: string
  steppers?: boolean
  integer?: boolean
}) {
  const { value, step } = props
  const [text, setText] = useState(value == null ? '' : fmtNum(value))
  const focused = useRef(false)
  useEffect(() => {
    if (!focused.current) setText(value == null ? '' : fmtNum(value))
  }, [value])
  const bump = (dir: 1 | -1) => {
    if (value == null) return dir === 1 && props.onChange(step)
    props.onChange(Math.round((value + dir * step) * 100) / 100)
  }
  return (
    <div class="numfield">
      {props.steppers !== false && <button class="step" onClick={() => bump(-1)} aria-label={`Less ${props.label}`}>−</button>}
      <input
        class="num"
        inputMode={props.integer ? 'numeric' : 'decimal'}
        aria-label={props.label}
        placeholder={props.placeholder}
        value={text}
        onFocus={(e) => {
          focused.current = true
          e.currentTarget.select()
        }}
        onBlur={() => {
          focused.current = false
          setText(value == null ? '' : fmtNum(value))
        }}
        onInput={(e) => {
          const t = e.currentTarget.value.replace(',', '.')
          setText(t)
          if (t.trim() === '') return props.onChange(null)
          const n = props.integer ? parseInt(t, 10) : parseFloat(t)
          if (!Number.isNaN(n)) props.onChange(n)
        }}
      />
      {props.steppers !== false && <button class="step" onClick={() => bump(1)} aria-label={`More ${props.label}`}>+</button>}
    </div>
  )
}

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs)
    const wake = () => setNow(Date.now())
    document.addEventListener('visibilitychange', wake)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [intervalMs])
  return now
}

export function Chart(props: { points: { date: string; value: number }[]; format: (v: number) => string }) {
  const { points } = props
  if (points.length < 2) return <p class="muted small">Log this exercise in at least two sessions to see a chart.</p>
  const W = 320, H = 150, L = 8, R = 8, T = 16, B = 22
  const values = points.map((p) => p.value)
  let lo = Math.min(...values), hi = Math.max(...values)
  if (lo === hi) { lo -= 1; hi += 1 }
  const x = (i: number) => L + (i / (points.length - 1)) * (W - L - R)
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
  const short = (iso: string) => iso.slice(8, 10).replace(/^0/, '') + '.' + iso.slice(5, 7).replace(/^0/, '') + '.'
  const best = values.indexOf(Math.max(...values))
  return (
    <svg class="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Progress chart">
      <path d={d} fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
      {points.map((p, i) => (
        <circle cx={x(i)} cy={y(p.value)} r={i === best ? 4.5 : 3} fill={i === best ? 'var(--accent)' : 'var(--card)'} stroke="var(--accent)" stroke-width="2" />
      ))}
      <text x={x(best)} y={y(values[best]) - 8} text-anchor={best === 0 ? 'start' : best === points.length - 1 ? 'end' : 'middle'} class="chart-label">
        {props.format(values[best])}
      </text>
      <text x={L} y={H - 4} class="chart-axis">{short(points[0].date)}</text>
      <text x={W - R} y={H - 4} text-anchor="end" class="chart-axis">{short(points[points.length - 1].date)}</text>
    </svg>
  )
}
