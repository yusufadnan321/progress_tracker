// Dialog for one day:
//  - "Logged": real entries (manual, timer, planned items marked done) – these count
//  - "Planned": occurrences of repeating entries – NOT counted until marked Done
//  - the day's progress against each category's daily target (logged only)
import { useState } from 'react'
import { format } from 'date-fns'
import { Plus, Pencil, Trash2, Repeat, Timer as TimerIcon, CalendarX } from 'lucide-react'
import Modal from './Modal'
import EntryForm from './EntryForm'
import EmptyState from './EmptyState'
import ProgressRow from './ProgressRow'
import PlannedList from './PlannedList'
import { CategoryLabel } from './CategoryDot'
import { useAppData } from '../hooks/useAppData'
import { deleteEntry } from '../db/storage'
import { fromKey } from '../utils/dates'
import { formatHours } from '../utils/format'
import { sumHours, totalsByCategory } from '../utils/stats'

export default function DayDetail({ date, onClose }) {
  const { categories, categoryById, recurring, getEntriesInRange } = useAppData()
  // What the edit form should show: null = closed
  const [form, setForm] = useState(null)

  const entries = getEntriesInRange(date, date) // real logged entries only
  const hasPlanned = getEntriesInRange(date, date, { includePlanned: true }).some((e) => e.virtual)
  const totals = totalsByCategory(entries, date, date)
  // Show categories that have a daily target or have hours on this day
  const progressCategories = categories.filter((c) => c.targetDaily || totals[c.id])

  function editSeries(entry) {
    const rule = recurring.find((r) => r.id === entry.recurringId)
    if (rule) setForm({ mode: 'series', initial: rule })
  }

  return (
    <>
      <Modal
        title={format(fromKey(date), 'EEEE, d MMMM yyyy')}
        onClose={onClose}
        size="lg"
        footer={
          <button className="btn-primary" onClick={() => setForm({ mode: 'new', initial: { date } })}>
            <Plus size={16} /> Add entry
          </button>
        }
      >
        {entries.length === 0 && !hasPlanned ? (
          <EmptyState icon={CalendarX} title="Nothing logged on this day" message="Add an entry to record the work you did." />
        ) : (
          <>
            <h3 className="mb-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Logged</h3>
            {entries.length === 0 ? (
              <p className="mb-2 text-sm text-slate-500">Nothing logged yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {entries.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-100">
                        <CategoryLabel category={categoryById[entry.categoryId]} />
                        {entry.recurringId && <Repeat size={13} className="text-slate-400" aria-label="From a repeating entry" />}
                        {entry.source === 'timer' && <TimerIcon size={13} className="text-slate-400" aria-label="From timer" />}
                      </div>
                      <p className="truncate text-xs text-slate-500">
                        {entry.title || 'No title'}
                        {entry.startTime && entry.endTime && ` · ${entry.startTime}–${entry.endTime}`}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums">{formatHours(entry.hours)}</span>
                    <div className="flex items-center">
                      <button className="icon-btn" onClick={() => setForm({ mode: 'entry', initial: entry })} aria-label="Edit entry" title="Edit">
                        <Pencil size={16} />
                      </button>
                      <button className="icon-btn hover:text-rose-600" onClick={() => deleteEntry(entry.id)} aria-label="Delete entry" title="Delete">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {entries.length > 0 && (
              <p className="mt-2 text-right text-sm text-slate-500">
                Logged total: <strong className="text-slate-900 dark:text-white">{formatHours(sumHours(entries))}</strong>
              </p>
            )}

            {hasPlanned && (
              <div className="mt-5">
                <PlannedList
                  date={date}
                  onEdit={(e) => setForm({ mode: 'occurrence', initial: e })}
                  onEditSeries={editSeries}
                />
              </div>
            )}
          </>
        )}

        {progressCategories.length > 0 && (
          <div className="mt-5">
            <h3 className="card-title mb-2">Daily targets (logged time only)</h3>
            <div className="space-y-1">
              {progressCategories.map((c) => (
                <ProgressRow key={c.id} category={c} logged={totals[c.id] || 0} target={c.targetDaily} />
              ))}
            </div>
          </div>
        )}
      </Modal>

      {form && <EntryForm mode={form.mode} initial={form.initial} onClose={() => setForm(null)} />}
    </>
  )
}
