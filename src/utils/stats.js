// Calculations: totals per category / per day, and target status.
import { round2, formatHours } from './format'

/** Sum of hours of a list of entries. */
export const sumHours = (entries) => round2(entries.reduce((sum, e) => sum + (Number(e.hours) || 0), 0))

/** { [categoryId]: hours } for entries between startKey and endKey (inclusive). */
export function totalsByCategory(entries, startKey, endKey) {
  const totals = {}
  for (const e of entries) {
    if (e.date < startKey || e.date > endKey) continue
    totals[e.categoryId] = round2((totals[e.categoryId] || 0) + (Number(e.hours) || 0))
  }
  return totals
}

/** { [dateKey]: { total, byCategory: { [categoryId]: hours } } } */
export function totalsByDay(entries) {
  const days = {}
  for (const e of entries) {
    if (!days[e.date]) days[e.date] = { total: 0, byCategory: {} }
    const d = days[e.date]
    d.total = round2(d.total + (Number(e.hours) || 0))
    d.byCategory[e.categoryId] = round2((d.byCategory[e.categoryId] || 0) + (Number(e.hours) || 0))
  }
  return days
}

/**
 * Compares logged hours with a target.
 * Returns null when there is no target, otherwise:
 *  { logged, target, percent, state: 'over'|'met'|'under', diff, text }
 */
export function targetStatus(logged, target) {
  if (!target || target <= 0) return null
  const diff = round2(logged - target)
  const percent = Math.round((logged / target) * 100)
  if (diff > 0) return { logged, target, percent, diff, state: 'over', text: `+${formatHours(diff)} extra` }
  if (diff === 0) return { logged, target, percent, diff, state: 'met', text: 'Target met' }
  return { logged, target, percent, diff, state: 'under', text: `${formatHours(-diff)} left` }
}
