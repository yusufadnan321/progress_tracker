// One "logged vs target" row: name, "5h / 4h", status text and a progress bar.
// Example output:  Study  5h / 4h  (+1h extra)   [██████████] Over target
import { formatHours } from '../utils/format'
import { targetStatus } from '../utils/stats'
import { CategoryDot } from './CategoryDot'

const STATE_STYLES = {
  over: { bar: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-300', badge: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300', label: 'Over target' },
  met: { bar: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-300', badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300', label: 'Target met' },
  under: { bar: '', text: 'text-slate-500 dark:text-slate-400', badge: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'In progress' },
}

export default function ProgressRow({ category, logged, target }) {
  const status = targetStatus(logged, target)
  const style = status ? STATE_STYLES[status.state] : null
  const percent = status ? Math.min(100, status.percent) : 0

  return (
    <div className={`rounded-xl p-3 transition-colors ${status?.state === 'over' ? 'bg-amber-50 ring-1 ring-amber-200 dark:bg-amber-500/5 dark:ring-amber-500/30' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
        <span className="flex min-w-0 items-center gap-2 font-medium text-slate-800 dark:text-slate-100">
          <CategoryDot color={category.color} />
          <span className="truncate">{category.name}</span>
        </span>
        <span className="flex items-center gap-2">
          <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatHours(logged)}
            {status && <span className="font-normal text-slate-400"> / {formatHours(target)}</span>}
          </span>
          {status && <span className={`text-xs font-medium ${style.text}`}>({status.text})</span>}
        </span>
      </div>
      {status ? (
        <div className="mt-2 flex items-center gap-2">
          <div
            className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
            role="progressbar"
            aria-valuenow={status.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${category.name} progress`}
          >
            <div
              className={`h-full rounded-full transition-all duration-500 ${style.bar}`}
              style={{ width: `${percent}%`, backgroundColor: status.state === 'under' ? category.color : undefined }}
            />
          </div>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${style.badge}`}>
            {style.label}
          </span>
        </div>
      ) : (
        <p className="mt-1 text-xs text-slate-400">No target set</p>
      )}
    </div>
  )
}
