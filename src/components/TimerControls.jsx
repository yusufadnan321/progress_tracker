// Start / Pause / Resume / Stop controls for the live timer.
// Used in a compact form on the Dashboard and a large form on the Timer page.
import { useState } from 'react'
import { Link } from 'react-router'
import { Play, Pause, Square, Trash2 } from 'lucide-react'
import { useTimer, elapsedMs } from '../hooks/useTimer'
import { useAppData } from '../hooks/useAppData'
import { useNow } from '../hooks/useNow'
import { formatClock, formatHours } from '../utils/format'
import { CategoryDot } from './CategoryDot'
import ConfirmDialog from './ConfirmDialog'

export default function TimerControls({ large = false }) {
  const { categories, categoryById } = useAppData()
  const { timer, start, pause, resume, stop, discard, update } = useTimer()
  const now = useNow(1000, Boolean(timer?.runningSince))

  // Values for starting a NEW timer
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  // The selected category may have been deleted – fall back to the first one
  const selectedId = categoryById[categoryId] ? categoryId : categories[0]?.id || ''

  async function handleStop() {
    const perDay = await stop()
    const parts = Object.entries(perDay).filter(([, h]) => h >= 0.01)
    if (parts.length === 0) setMessage('Timer stopped. Less than a minute – nothing was saved.')
    else if (parts.length === 1) setMessage(`Saved ${formatHours(parts[0][1])} for ${parts[0][0]}.`)
    else setMessage(`The session crossed midnight, so it was split: ${parts.map(([d, h]) => `${formatHours(h)} on ${d}`).join(', ')}.`)
    setTimeout(() => setMessage(''), 6000)
  }

  if (categories.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        <Link to="/categories" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">Create a category</Link> to start tracking time.
      </p>
    )
  }

  // ----- A timer is running or paused -----
  if (timer) {
    const running = Boolean(timer.runningSince)
    const category = categoryById[timer.categoryId]
    return (
      <div className={large ? 'text-center' : ''}>
        <div className={`flex items-center gap-2 ${large ? 'justify-center' : ''}`}>
          <CategoryDot color={category?.color} size={large ? 12 : 10} />
          <span className="font-medium">{category?.name}</span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${running ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'}`}>
            {running ? 'Running' : 'Paused'}
          </span>
        </div>
        <p className={`my-3 font-mono font-bold tabular-nums tracking-tight text-slate-900 dark:text-white ${large ? 'text-6xl sm:text-7xl' : 'text-4xl'}`} aria-live="off">
          {formatClock(elapsedMs(timer, now))}
        </p>
        {large && (
          <div className="mx-auto mb-4 grid max-w-md gap-2 text-left sm:grid-cols-2">
            <select className="input" value={timer.categoryId} onChange={(e) => update({ categoryId: e.target.value })} aria-label="Timer category">
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input className="input" value={timer.title} onChange={(e) => update({ title: e.target.value })} placeholder="What are you working on?" aria-label="Timer note" />
          </div>
        )}
        <div className={`flex flex-wrap gap-2 ${large ? 'justify-center' : ''}`}>
          {running ? (
            <button className="btn-secondary" onClick={pause}><Pause size={16} /> Pause</button>
          ) : (
            <button className="btn-primary" onClick={resume}><Play size={16} /> Resume</button>
          )}
          <button className="btn-danger" onClick={handleStop}><Square size={16} /> Stop & save</button>
          {large && (
            <button className="btn-ghost" onClick={() => setConfirmDiscard(true)}><Trash2 size={16} /> Discard</button>
          )}
        </div>
        {confirmDiscard && (
          <ConfirmDialog
            title="Discard timer?"
            message="The tracked time will be thrown away and not saved."
            confirmLabel="Discard"
            danger
            onConfirm={() => { discard(); setConfirmDiscard(false) }}
            onCancel={() => setConfirmDiscard(false)}
          />
        )}
      </div>
    )
  }

  // ----- No timer: form to start one -----
  return (
    <form
      className={`space-y-3 ${large ? 'mx-auto max-w-md' : ''}`}
      onSubmit={(e) => {
        e.preventDefault()
        start(selectedId, title.trim())
        setTitle('')
      }}
    >
      {message && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300" role="status">{message}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        <select className="input" value={selectedId} onChange={(e) => setCategoryId(e.target.value)} aria-label="Category to time">
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Note (optional)" aria-label="Timer note" />
      </div>
      <button type="submit" className={`btn-primary w-full ${large ? 'py-3 text-base' : ''}`}>
        <Play size={large ? 18 : 16} /> Start timer
      </button>
    </form>
  )
}
