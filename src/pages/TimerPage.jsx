// Timer page: big live timer, today's progress, and today's entries.
import { useState } from 'react'
import { Plus, Timer as TimerIcon, Trash2, Pencil, ListChecks, Info } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import TimerControls from '../components/TimerControls'
import ProgressRow from '../components/ProgressRow'
import EntryForm from '../components/EntryForm'
import EmptyState from '../components/EmptyState'
import PlannedList from '../components/PlannedList'
import { CategoryLabel } from '../components/CategoryDot'
import { useAppData } from '../hooks/useAppData'
import { deleteEntry } from '../db/storage'
import { todayKey } from '../utils/dates'
import { formatHours } from '../utils/format'
import { totalsByCategory } from '../utils/stats'

export default function TimerPage() {
  const { categories, categoryById, getEntriesInRange } = useAppData()
  const [form, setForm] = useState(null)
  const today = todayKey()
  const entries = getEntriesInRange(today, today)
  const totals = totalsByCategory(entries, today, today)

  return (
    <>
      <PageHeader
        title="Timer"
        subtitle="Press Start when you begin. The timer keeps running even if you close the app."
        actions={
          <button className="btn-secondary" onClick={() => setForm({ mode: 'new', initial: { date: today } })}>
            <Plus size={16} /> Add time manually
          </button>
        }
      />

      <section className="card py-10">
        <TimerControls large />
        <p className="mx-auto mt-6 flex max-w-md items-start gap-2 text-xs text-slate-500">
          <Info size={14} className="mt-0.5 shrink-0" />
          Only one timer runs at a time. If a session goes past midnight, the time is split between the two days.
        </p>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="card-title"><ListChecks size={16} /> Today’s progress</h2>
          {categories.length === 0 ? (
            <p className="text-sm text-slate-500">No categories yet.</p>
          ) : (
            <div className="space-y-1">
              {categories.map((c) => <ProgressRow key={c.id} category={c} logged={totals[c.id] || 0} target={c.targetDaily} />)}
            </div>
          )}
        </section>

        <section className="card">
          <h2 className="card-title"><TimerIcon size={16} /> Today’s entries</h2>
          {entries.length === 0 ? (
            <EmptyState title="Nothing logged today" message="Start the timer or add time manually." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {entries.map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <CategoryLabel category={categoryById[e.categoryId]} />
                    <p className="truncate text-xs text-slate-500">
                      {e.title || 'No title'} · {e.source === 'timer' ? 'timer' : e.source === 'recurring' ? 'repeating' : 'manual'}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums">{formatHours(e.hours)}</span>
                  <button className="icon-btn" aria-label="Edit entry" onClick={() => setForm({ mode: e.virtual ? 'occurrence' : 'entry', initial: e })}>
                    <Pencil size={15} />
                  </button>
                  {!e.virtual && (
                    <button className="icon-btn hover:text-rose-600" aria-label="Delete entry" onClick={() => deleteEntry(e.id)}>
                      <Trash2 size={15} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4">
            <PlannedList date={today} onEdit={(e) => setForm({ mode: 'occurrence', initial: e })} />
          </div>
        </section>
      </div>

      {form && <EntryForm mode={form.mode} initial={form.initial} onClose={() => setForm(null)} />}
    </>
  )
}
