// ---------------------------------------------------------------------------
// Live timer (only one at a time).
//
// We never store "elapsed seconds" – we store TIMESTAMPS in IndexedDB:
//   {
//     categoryId, title,
//     segments: [{ start, end }],  // finished running periods (before pauses)
//     runningSince: number | null  // start of the current period, null = paused
//   }
// Elapsed time = sum of segments + (now - runningSince). Because only
// timestamps are stored, the timer keeps "running" even when the page is
// refreshed or the app is closed.
//
// On Stop, the time is split at midnight (see utils/timerSplit.js), so a
// session from 23:00 to 01:00 becomes 1h on each day.
// ---------------------------------------------------------------------------
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { getSetting, setSetting, saveEntries, onDataChange } from '../db/storage'
import { splitSegmentsByDay } from '../utils/timerSplit'

const TimerContext = createContext(null)

/** Total elapsed milliseconds of a timer state at time `now`. */
export function elapsedMs(timer, now = Date.now()) {
  if (!timer) return 0
  const done = timer.segments.reduce((sum, s) => sum + (s.end - s.start), 0)
  return done + (timer.runningSince ? now - timer.runningSince : 0)
}

export function TimerProvider({ children }) {
  const [timer, setTimer] = useState(null) // null = no timer
  const [loaded, setLoaded] = useState(false)

  // Load the saved timer. It is reloaded when a category is deleted (that can
  // move or remove the timer). We don't reload on our own timer writes, which
  // could overwrite text the user is still typing with an older value.
  useEffect(() => {
    const load = () => getSetting('timer').then((t) => { setTimer(t); setLoaded(true) })
    load()
    const unsubscribe = onDataChange((what) => { if (what === 'categories' || what === 'import') load() })
    // If the app is open in two windows, re-read when this window gets focus.
    window.addEventListener('focus', load)
    return () => { unsubscribe(); window.removeEventListener('focus', load) }
  }, [])

  const persist = useCallback(async (next) => {
    setTimer(next)
    await setSetting('timer', next)
  }, [])

  const start = useCallback(
    async (categoryId, title = '') => {
      if (!categoryId) return
      await persist({ categoryId, title, segments: [], runningSince: Date.now() })
    },
    [persist],
  )

  const pause = useCallback(async () => {
    if (!timer?.runningSince) return
    const now = Date.now()
    await persist({ ...timer, segments: [...timer.segments, { start: timer.runningSince, end: now }], runningSince: null })
  }, [timer, persist])

  const resume = useCallback(async () => {
    if (!timer || timer.runningSince) return
    await persist({ ...timer, runningSince: Date.now() })
  }, [timer, persist])

  /** Change the category/title of the running timer. */
  const update = useCallback(async (changes) => {
    if (!timer) return
    await persist({ ...timer, ...changes })
  }, [timer, persist])

  /** Stops the timer and saves the time as entries. Returns the saved hours per day. */
  const stop = useCallback(async () => {
    if (!timer) return {}
    const segments = [...timer.segments]
    if (timer.runningSince) segments.push({ start: timer.runningSince, end: Date.now() })
    const perDay = splitSegmentsByDay(segments)
    const newEntries = Object.entries(perDay)
      .filter(([, hours]) => hours >= 0.01) // ignore anything shorter than ~36 seconds
      .map(([date, hours]) => ({
        date,
        hours,
        categoryId: timer.categoryId,
        title: timer.title || 'Timer session',
        source: 'timer',
      }))
    if (newEntries.length) await saveEntries(newEntries)
    await persist(null)
    return perDay
  }, [timer, persist])

  /** Throws the timer away without saving. */
  const discard = useCallback(() => persist(null), [persist])

  const value = { timer, loaded, start, pause, resume, stop, discard, update }
  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTimer() {
  const ctx = useContext(TimerContext)
  if (!ctx) throw new Error('useTimer must be used inside <TimerProvider>')
  return ctx
}
