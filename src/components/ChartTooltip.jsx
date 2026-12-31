// Custom tooltip for Recharts charts, styled to match the app (light + dark).
// Recharts passes { active, payload, label } to the component given to <Tooltip content={...} />.
import { formatHours } from '../utils/format'
import { CategoryDot } from './CategoryDot'

export default function ChartTooltip({ active, payload, label, labelFormatter, showTotal = false }) {
  if (!active || !payload?.length) return null
  // Hide zero values so the tooltip only lists categories that have hours
  const rows = payload.filter((p) => Number(p.value) > 0)
  const total = rows.reduce((sum, p) => sum + Number(p.value), 0)

  return (
    <div className="min-w-36 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-800">
      {label !== undefined && (
        <p className="mb-1 font-semibold text-slate-900 dark:text-white">{labelFormatter ? labelFormatter(label) : label}</p>
      )}
      {rows.length === 0 && <p className="text-slate-500">No hours</p>}
      {rows.map((p) => (
        <p key={p.dataKey ?? p.name} className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300">
          <span className="flex items-center gap-1.5">
            <CategoryDot color={p.payload?.fill || p.color} size={8} />
            {p.name}
          </span>
          <span className="font-medium tabular-nums text-slate-900 dark:text-white">{formatHours(p.value)}</span>
        </p>
      ))}
      {showTotal && rows.length > 1 && (
        <p className="mt-1 flex justify-between border-t border-slate-100 pt-1 font-semibold dark:border-slate-700">
          <span>Total</span>
          <span className="tabular-nums">{formatHours(total)}</span>
        </p>
      )}
    </div>
  )
}
