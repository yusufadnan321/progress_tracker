// ---------------------------------------------------------------------------
// Add / edit an entry (in a dialog).
//
// `mode` decides what is being edited:
//   'new'        – a new entry, optionally repeating (creates a repeating rule)
//   'entry'      – an existing stored entry
//   'occurrence' – ONE occurrence of a repeating rule (the rest stay unchanged)
//   'series'     – the whole repeating rule
// ---------------------------------------------------------------------------
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { Repeat, Trash2 } from 'lucide-react'
import Modal from './Modal'
import { useAppData } from '../hooks/useAppData'
import { saveEntry, saveRecurring, overrideOccurrence, deleteRecurring } from '../db/storage'
import { hoursBetweenTimes, round2 } from '../utils/format'
import { todayKey, WEEKDAY_NAMES, WEEKDAY_ORDER, fromKey } from '../utils/dates'

const TITLES = {
  new: 'Add entry',
  entry: 'Edit entry',
  occurrence: 'Edit this occurrence',
  series: 'Edit repeating entry',
}

export default function EntryForm({ mode = 'new', initial = {}, onClose }) {
  const { categories, recurring } = useAppData()
  const submittingRef = useRef(false)
  const isSeries = mode === 'series'
  const canRepeat = mode === 'new' || isSeries

  // ----- Form state (one useState per field keeps it easy to follow) -----
  const [date, setDate] = useState(initial.date || initial.startDate || todayKey())
  const [categoryId, setCategoryId] = useState(initial.categoryId || categories[0]?.id || '')
  const [title, setTitle] = useState(initial.title || '')
  const [useTimes, setUseTimes] = useState(Boolean(initial.startTime && initial.endTime))
  const [hours, setHours] = useState(initial.hours ?? '')
  const [startTime, setStartTime] = useState(initial.startTime || '09:00')
  const [endTime, setEndTime] = useState(initial.endTime || '17:00')
  const [repeat, setRepeat] = useState(initial.pattern || 'none')
  const [weekDays, setWeekDays] = useState(initial.weekDays || [fromKey(date).getDay()])
  const [endDate, setEndDate] = useState(initial.endDate || '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Hours are either typed in, or calculated from start/end time.
  const computedHours = useTimes ? hoursBetweenTimes(startTime, endTime) : round2(Number(hours))
  const crossesMidnight = useTimes && startTime && endTime && endTime <= startTime

  function toggleWeekDay(day) {
    setWeekDays((days) => (days.includes(day) ? days.filter((d) => d !== day) : [...days, day]))
  }

  async function handleSubmit(e) {
    e.preventDefault() // stop the browser from reloading the page
    setError('')

    // ----- Validation -----
    if (!categoryId) return setError('Please choose a category.')
    if (!date) return setError('Please choose a date.')
    if (!(computedHours > 0)) return setError('Hours must be more than 0.')
    if (computedHours > 24) return setError('One entry cannot be longer than 24 hours.')
    const repeating = isSeries || repeat !== 'none'
    const pattern = isSeries && repeat === 'none' ? 'daily' : repeat
    if (repeating && pattern === 'weekly' && weekDays.length === 0) return setError('Pick at least one weekday.')
    if (repeating && endDate && endDate < date) return setError('The end date must be after the start date.')

    const values = {
      categoryId,
      title: title.trim(),
      hours: computedHours,
      startTime: useTimes ? startTime : '',
      endTime: useTimes ? endTime : '',
    }

    // Don't allow two identical repeating entries – they would silently
    // double the hours on every matching day.
    if (repeating) {
      const sameDays = (a = [], b = []) => [...a].sort().join() === [...b].sort().join()
      const duplicate = recurring.find(
        (r) =>
          r.id !== initial.id &&
          r.categoryId === categoryId &&
          r.pattern === pattern &&
          (pattern !== 'weekly' || sameDays(r.weekDays, weekDays)) &&
          Number(r.hours) === computedHours &&
          (!r.endDate || r.endDate >= date) &&
          (!endDate || r.startDate <= endDate),
      )
      if (duplicate) {
        return setError('An identical repeating entry already exists for this category (see Categories → Repeating entries).')
      }
    }

    // A ref (not state) blocks a second submit instantly, e.g. a double-click.
    if (submittingRef.current) return
    submittingRef.current = true
    setSaving(true)
    try {
      if (mode === 'occurrence') {
        // initial.date is the ORIGINAL occurrence date that gets skipped
        await overrideOccurrence(initial.recurringId, initial.date, { ...values, date })
      } else if (repeating) {
        await saveRecurring({
          ...(isSeries ? initial : {}),
          ...values,
          pattern,
          weekDays: pattern === 'weekly' ? weekDays : [],
          startDate: date,
          endDate: endDate || null,
        })
      } else {
        await saveEntry({ ...(mode === 'entry' ? initial : {}), ...values, date })
      }
      onClose()
    } catch (err) {
      setError(err.message || 'Could not save.')
      submittingRef.current = false
      setSaving(false)
    }
  }

  async function handleDeleteSeries() {
    if (!window.confirm('Delete this repeating entry and ALL of its future and past occurrences? (Occurrences you edited individually are kept.)')) return
    await deleteRecurring(initial.id)
    onClose()
  }

  // ----- No categories yet: guide the user -----
  if (categories.length === 0) {
    return (
      <Modal title={TITLES[mode]} onClose={onClose} size="sm">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          You need at least one category (for example “Office” or “Study”) before adding entries.
        </p>
        <Link to="/categories" className="btn-primary mt-4" onClick={onClose}>Create a category</Link>
      </Modal>
    )
  }

  return (
    <Modal
      title={TITLES[mode]}
      onClose={onClose}
      footer={
        <>
          {isSeries && (
            <button type="button" className="btn-ghost mr-auto text-rose-600 dark:text-rose-400" onClick={handleDeleteSeries}>
              <Trash2 size={16} /> Delete series
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="entry-form" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <form id="entry-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="ef-category">Category</label>
            <select id="ef-category" className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="ef-date">{canRepeat && repeat !== 'none' ? 'Starts on' : 'Date'}</label>
            <input id="ef-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="ef-title">Title / note</label>
          <input id="ef-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Chapter 3 revision" />
        </div>

        {/* Hours OR start/end time */}
        <div>
          <div className="mb-2 inline-flex rounded-xl bg-slate-100 p-1 text-sm dark:bg-slate-800" role="group" aria-label="How to enter time">
            {[['Hours', false], ['Start / end time', true]].map(([label, value]) => (
              <button
                key={label}
                type="button"
                aria-pressed={useTimes === value}
                onClick={() => setUseTimes(value)}
                className={`cursor-pointer rounded-lg px-3 py-1 transition ${useTimes === value ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-500'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {useTimes ? (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label" htmlFor="ef-start">Start</label>
                <input id="ef-start" type="time" className="input" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="ef-end">End</label>
                <input id="ef-end" type="time" className="input" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </div>
              <p className="col-span-2 text-xs text-slate-500">
                = <strong>{computedHours}h</strong>
                {crossesMidnight && ' (goes past midnight – counted on the start day)'}
              </p>
            </div>
          ) : (
            <div>
              <label className="label" htmlFor="ef-hours">Hours</label>
              <input
                id="ef-hours"
                type="number"
                min="0"
                max="24"
                step="0.25"
                className="input"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="e.g. 1.5"
              />
            </div>
          )}
        </div>

        {/* Repeat options */}
        {canRepeat && (
          <fieldset className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <legend className="flex items-center gap-1 px-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              <Repeat size={14} /> Repeat
            </legend>
            <select className="input" value={repeat} onChange={(e) => setRepeat(e.target.value)} aria-label="Repeat">
              {!isSeries && <option value="none">Does not repeat</option>}
              <option value="daily">Every day</option>
              <option value="weekdays">Every weekday (Mon–Fri)</option>
              <option value="weekly">Weekly on chosen days</option>
            </select>
            {repeat === 'weekly' && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {WEEKDAY_ORDER.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={weekDays.includes(d)}
                    onClick={() => toggleWeekDay(d)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                      weekDays.includes(d) ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {WEEKDAY_NAMES[d]}
                  </button>
                ))}
              </div>
            )}
            {repeat !== 'none' && (
              <p className="mt-3 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                This creates a <strong>plan</strong> on every matching day (e.g. “Office 8h every weekday”).
                Planned hours <strong>don’t count</strong> toward your totals or targets until you press
                <strong> Done</strong> on that day. To set a goal instead, use the category’s daily/weekly target.
              </p>
            )}
            {repeat !== 'none' && (
              <div className="mt-3">
                <label className="label" htmlFor="ef-enddate">Ends on (optional)</label>
                <input id="ef-enddate" type="date" className="input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
            )}
          </fieldset>
        )}

        {mode === 'occurrence' && (
          <p className="rounded-xl bg-indigo-50 p-3 text-xs text-indigo-800 dark:bg-indigo-500/10 dark:text-indigo-300">
            Saving logs this day as done with these values. The other days of the repeating entry stay the same.
          </p>
        )}

        {error && <p className="text-sm font-medium text-rose-600" role="alert">{error}</p>}
      </form>
    </Modal>
  )
}
