// Calendar with month and week views. Click (or press Enter on) a day to see
// and edit its entries.
import { useMemo, useState } from 'react'
import {
  format, addMonths, subMonths, addWeeks, subWeeks, startOfMonth, endOfMonth,
  startOfWeek, endOfWeek, isSameMonth,
} from 'date-fns'
import { ChevronLeft, ChevronRight, Plus, Repeat } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import DayDetail from '../components/DayDetail'
import EntryForm from '../components/EntryForm'
import { CategoryDot } from '../components/CategoryDot'
import { useAppData } from '../hooks/useAppData'
import { toKey, todayKey, daysBetween, fromKey, WEEK_OPTIONS } from '../utils/dates'
import { formatHours } from '../utils/format'
import { totalsByDay } from '../utils/stats'

const WEEK_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Thin bar split into colored parts, one per category (proportional to hours). */
function CategoryBar({ byCategory, categoryById }) {
  const parts = Object.entries(byCategory).filter(([, h]) => h > 0)
  const total = parts.reduce((s, [, h]) => s + h, 0)
  if (!total) return null
  return (
    <div className="flex h-1.5 w-full gap-px overflow-hidden rounded-full">
      {parts.map(([id, h]) => (
        <div key={id} style={{ width: `${(h / total) * 100}%`, backgroundColor: categoryById[id]?.color || '#94a3b8' }} />
      ))}
    </div>
  )
}

export default function CalendarPage() {
  const { categoryById, getEntriesInRange } = useAppData()
  const [view, setView] = useState('month') // 'month' | 'week'
  const [cursor, setCursor] = useState(new Date()) // any date inside the shown month/week
  const [selectedDay, setSelectedDay] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const today = todayKey()

  // Which dates are visible
  const range = useMemo(() => {
    if (view === 'week') {
      return { start: toKey(startOfWeek(cursor, WEEK_OPTIONS)), end: toKey(endOfWeek(cursor, WEEK_OPTIONS)) }
    }
    // Month grid starts on the Monday before the 1st and ends on the Sunday after the last day
    return {
      start: toKey(startOfWeek(startOfMonth(cursor), WEEK_OPTIONS)),
      end: toKey(endOfWeek(endOfMonth(cursor), WEEK_OPTIONS)),
    }
  }, [view, cursor])

  // All entries incl. planned ones (repeating entries not yet marked done).
  const entries = useMemo(() => getEntriesInRange(range.start, range.end, { includePlanned: true }), [getEntriesInRange, range])
  // Logged (real) and planned hours are totalled separately – only logged hours count.
  const byDay = useMemo(() => totalsByDay(entries.filter((e) => !e.virtual)), [entries])
  const plannedByDay = useMemo(() => totalsByDay(entries.filter((e) => e.virtual)), [entries])
  const days = daysBetween(range.start, range.end)

  const go = (dir) => {
    if (view === 'month') setCursor((c) => (dir > 0 ? addMonths(c, 1) : subMonths(c, 1)))
    else setCursor((c) => (dir > 0 ? addWeeks(c, 1) : subWeeks(c, 1)))
  }

  const heading =
    view === 'month'
      ? format(cursor, 'MMMM yyyy')
      : `${format(fromKey(range.start), 'd MMM')} – ${format(fromKey(range.end), 'd MMM yyyy')}`

  return (
    <>
      <PageHeader
        title="Calendar"
        subtitle="Click a day to see, add or edit its entries. Grey “planned” hours come from repeating entries and only count once you mark them done."
        actions={<button className="btn-primary" onClick={() => setShowForm(true)}><Plus size={16} /> Add entry</button>}
      />

      <div className="card">
        {/* Toolbar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <button className="icon-btn" onClick={() => go(-1)} aria-label={`Previous ${view}`}><ChevronLeft size={18} /></button>
            <button className="icon-btn" onClick={() => go(1)} aria-label={`Next ${view}`}><ChevronRight size={18} /></button>
            <h2 className="ml-2 text-lg font-semibold" aria-live="polite">{heading}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button className="btn-secondary px-3 py-1.5" onClick={() => setCursor(new Date())}>Today</button>
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-sm dark:bg-slate-800" role="group" aria-label="Calendar view">
              {['month', 'week'].map((v) => (
                <button
                  key={v}
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={`cursor-pointer rounded-lg px-3 py-1 capitalize transition ${view === v ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-500'}`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {WEEK_HEADERS.map((d) => (
            <div key={d} className="pb-1 text-center text-xs font-medium text-slate-500">{d}</div>
          ))}

          {view === 'month'
            ? days.map((d) => {
                const info = byDay[d]
                const planned = plannedByDay[d]
                const inMonth = isSameMonth(fromKey(d), cursor)
                const isToday = d === today
                return (
                  <button
                    key={d}
                    onClick={() => setSelectedDay(d)}
                    aria-label={`${format(fromKey(d), 'd MMMM')}: ${info ? formatHours(info.total) + ' logged' : 'nothing logged'}${planned ? ', ' + formatHours(planned.total) + ' planned' : ''}`}
                    className={`flex min-h-16 cursor-pointer flex-col gap-1 rounded-xl border p-1.5 text-left transition hover:border-indigo-300 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-indigo-500 sm:min-h-24 sm:p-2 dark:hover:border-indigo-500/50 ${
                      isToday ? 'border-indigo-400 bg-indigo-50/60 dark:border-indigo-500/60 dark:bg-indigo-500/10' : 'border-slate-100 dark:border-slate-800'
                    } ${inMonth ? '' : 'opacity-40'}`}
                  >
                    <span className={`text-xs font-semibold ${isToday ? 'text-indigo-600 dark:text-indigo-300' : 'text-slate-600 dark:text-slate-400'}`}>
                      {format(fromKey(d), 'd')}
                    </span>
                    {info && (
                      <span className="text-xs font-bold tabular-nums text-slate-900 sm:text-sm dark:text-white">{formatHours(info.total)}</span>
                    )}
                    {planned && (
                      <span className="text-[10px] leading-tight text-slate-400 italic sm:text-xs" title="Planned – not counted until marked done">
                        {formatHours(planned.total)} <span className="hidden sm:inline">planned</span>
                      </span>
                    )}
                    {info && (
                      <>
                        <div className="mt-auto hidden flex-wrap gap-1 sm:flex">
                          {Object.keys(info.byCategory).map((id) => (
                            <CategoryDot key={id} color={categoryById[id]?.color} size={8} />
                          ))}
                        </div>
                        <div className="mt-auto sm:hidden"><CategoryBar byCategory={info.byCategory} categoryById={categoryById} /></div>
                      </>
                    )}
                  </button>
                )
              })
            : days.map((d) => {
                const dayEntries = entries.filter((e) => e.date === d)
                const isToday = d === today
                return (
                  <button
                    key={d}
                    onClick={() => setSelectedDay(d)}
                    aria-label={`${format(fromKey(d), 'EEEE d MMMM')}: ${byDay[d] ? formatHours(byDay[d].total) : 'no entries'}`}
                    className={`flex min-h-64 cursor-pointer flex-col gap-1.5 rounded-xl border p-1.5 text-left transition hover:border-indigo-300 focus-visible:outline-2 focus-visible:outline-indigo-500 sm:p-2 ${
                      isToday ? 'border-indigo-400 bg-indigo-50/60 dark:border-indigo-500/60 dark:bg-indigo-500/10' : 'border-slate-100 dark:border-slate-800'
                    }`}
                  >
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">{format(fromKey(d), 'd MMM')}</span>
                    {byDay[d] && <span className="text-sm font-bold tabular-nums">{formatHours(byDay[d].total)}</span>}
                    {dayEntries.map((e) => (
                      <div
                        key={e.id}
                        className={`rounded-lg border-l-4 px-1.5 py-1 text-[11px] leading-tight ${
                          e.virtual ? 'border border-dashed border-slate-300 opacity-70 dark:border-slate-700' : 'bg-slate-50 dark:bg-slate-800/70'
                        }`}
                        style={{ borderLeftColor: categoryById[e.categoryId]?.color }}
                      >
                        <p className="flex items-center gap-1 truncate font-medium">
                          {categoryById[e.categoryId]?.name}
                          {e.recurringId && <Repeat size={10} className="shrink-0 text-slate-400" />}
                        </p>
                        <p className="truncate text-slate-500">
                          {formatHours(e.hours)}
                          {e.virtual ? ' · planned' : e.title ? ` · ${e.title}` : ''}
                        </p>
                      </div>
                    ))}
                  </button>
                )
              })}
        </div>
      </div>

      {selectedDay && <DayDetail date={selectedDay} onClose={() => setSelectedDay(null)} />}
      {showForm && <EntryForm initial={{ date: today }} onClose={() => setShowForm(false)} />}
    </>
  )
}
