// Planned items for one day (occurrences of repeating entries).
// They do NOT count toward totals or targets until you press "Done", which
// turns the occurrence into a real logged entry.
import { Check, Pencil, SkipForward, Repeat, CalendarClock } from 'lucide-react'
import { CategoryLabel } from './CategoryDot'
import { useAppData } from '../hooks/useAppData'
import { markOccurrenceDone, skipOccurrence } from '../db/storage'
import { formatHours } from '../utils/format'

/**
 * @param {string} date        – 'yyyy-MM-dd'
 * @param {function} onEdit    – optional: open the edit form for one occurrence
 * @param {function} onEditSeries – optional: open the edit form for the whole series
 * @param {boolean} showHeading
 */
export default function PlannedList({ date, onEdit, onEditSeries, showHeading = true }) {
  const { getEntriesInRange, categoryById } = useAppData()
  const planned = getEntriesInRange(date, date, { includePlanned: true }).filter((e) => e.virtual)
  if (planned.length === 0) return null

  return (
    <div>
      {showHeading && (
        <h3 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-300">
          <CalendarClock size={15} /> Planned
        </h3>
      )}
      <p className="mb-2 text-xs text-slate-500">
        From your repeating entries. Not counted yet: press <strong>Done</strong> when you’ve actually done it.
      </p>
      <ul className="space-y-2">
        {planned.map((e) => (
          <li
            key={e.id}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-sm dark:border-slate-700"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                <CategoryLabel category={categoryById[e.categoryId]} />
                <Repeat size={12} className="shrink-0 text-slate-400" aria-label="Repeating" />
              </div>
              {e.title && <p className="truncate text-xs text-slate-500">{e.title}</p>}
            </div>
            <span className="tabular-nums text-slate-500">{formatHours(e.hours)}</span>
            <div className="flex items-center gap-1">
              <button className="btn-primary px-2.5 py-1 text-xs" onClick={() => markOccurrenceDone(e)} aria-label={`Mark ${categoryById[e.categoryId]?.name || ''} ${formatHours(e.hours)} as done`}>
                <Check size={14} /> Done
              </button>
              {onEdit && (
                <button className="icon-btn" onClick={() => onEdit(e)} aria-label="Edit hours and mark done" title="Change the hours, then save as done">
                  <Pencil size={15} />
                </button>
              )}
              <button className="icon-btn" onClick={() => skipOccurrence(e.recurringId, e.date)} aria-label="Skip this occurrence" title="Skip this day">
                <SkipForward size={15} />
              </button>
              {onEditSeries && (
                <button className="icon-btn" onClick={() => onEditSeries(e)} aria-label="Edit all occurrences" title="Edit the whole series">
                  <Repeat size={15} />
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
