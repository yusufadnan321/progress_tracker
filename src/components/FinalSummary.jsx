// "Final Summary": today / this week / this month totals per category,
// the overall total, and which targets were exceeded or missed.
import { useMemo } from 'react'
import { TrendingUp, TriangleAlert, CircleCheck } from 'lucide-react'
import { useAppData } from '../hooks/useAppData'
import { todayKey, weekRange, monthRange } from '../utils/dates'
import { formatHours, round2 } from '../utils/format'
import { totalsByCategory, targetStatus } from '../utils/stats'
import { CategoryDot } from './CategoryDot'

export default function FinalSummary() {
  const { categories, getEntriesInRange } = useAppData()

  const data = useMemo(() => {
    const today = todayKey()
    const week = weekRange()
    const month = monthRange()
    // Load the widest range once (month or week, whichever starts earlier)
    const from = week.start < month.start ? week.start : month.start
    const to = week.end > month.end ? week.end : month.end
    const all = getEntriesInRange(from, to)
    const day = totalsByCategory(all, today, today)
    const wk = totalsByCategory(all, week.start, week.end)
    const mo = totalsByCategory(all, month.start, month.end)

    // Collect target results for the lists below
    const exceeded = []
    const missed = []
    for (const c of categories) {
      const checks = [
        ['today', day[c.id] || 0, c.targetDaily],
        ['this week', wk[c.id] || 0, c.targetWeekly],
      ]
      for (const [period, logged, target] of checks) {
        const s = targetStatus(logged, target)
        if (!s) continue
        if (s.state === 'over') exceeded.push({ c, period, s })
        if (s.state === 'under') missed.push({ c, period, s })
      }
    }
    const sum = (obj) => round2(Object.values(obj).reduce((a, b) => a + b, 0))
    return { day, wk, mo, exceeded, missed, totals: { day: sum(day), wk: sum(wk), mo: sum(mo) } }
  }, [categories, getEntriesInRange])

  if (categories.length === 0) return null

  return (
    <section className="card" aria-labelledby="final-summary">
      <h2 id="final-summary" className="card-title"><TrendingUp size={16} /> Final summary</h2>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              <th className="py-2 font-medium">Category</th>
              <th className="py-2 text-right font-medium">Today</th>
              <th className="py-2 text-right font-medium">This week</th>
              <th className="py-2 text-right font-medium">This month</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {categories.map((c) => (
              <tr key={c.id}>
                <td className="py-2"><span className="flex items-center gap-2"><CategoryDot color={c.color} />{c.name}</span></td>
                <td className="py-2 text-right tabular-nums">{formatHours(data.day[c.id] || 0)}</td>
                <td className="py-2 text-right tabular-nums">{formatHours(data.wk[c.id] || 0)}</td>
                <td className="py-2 text-right tabular-nums">{formatHours(data.mo[c.id] || 0)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-200 font-semibold dark:border-slate-700">
              <td className="py-2">Overall total</td>
              <td className="py-2 text-right tabular-nums">{formatHours(data.totals.day)}</td>
              <td className="py-2 text-right tabular-nums">{formatHours(data.totals.wk)}</td>
              <td className="py-2 text-right tabular-nums">{formatHours(data.totals.mo)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-amber-700 dark:text-amber-300">
            <CircleCheck size={15} /> Targets exceeded
          </h3>
          {data.exceeded.length === 0 ? (
            <p className="text-xs text-slate-500">None yet.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {data.exceeded.map(({ c, period, s }) => (
                <li key={c.id + period} className="rounded-lg bg-amber-50 px-3 py-1.5 dark:bg-amber-500/10">
                  <strong>{c.name}</strong> {period}: {formatHours(s.logged)} / {formatHours(s.target)}{' '}
                  <span className="font-medium text-amber-700 dark:text-amber-300">({s.text})</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-300">
            <TriangleAlert size={15} /> Below target
          </h3>
          {data.missed.length === 0 ? (
            <p className="text-xs text-slate-500">All targets reached. 🎉</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {data.missed.map(({ c, period, s }) => (
                <li key={c.id + period} className="rounded-lg bg-slate-50 px-3 py-1.5 dark:bg-slate-800/60">
                  <strong>{c.name}</strong> {period}: {formatHours(s.logged)} / {formatHours(s.target)}{' '}
                  <span className="text-slate-500">({s.text})</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
