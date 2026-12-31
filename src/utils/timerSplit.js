// Turns the timer's time segments into entries, one per calendar day.
//
// Example: a timer started at 23:00 and stopped at 01:30 the next day becomes
// two entries: 1h on the first day and 1.5h on the second day.
import { toKey } from './dates'
import { round2 } from './format'

/**
 * @param {{start:number,end:number}[]} segments – timestamps in ms
 * @returns {{ [dateKey]: hours }}
 */
export function splitSegmentsByDay(segments) {
  const perDay = {}
  for (const { start, end } of segments) {
    let cursor = start
    while (cursor < end) {
      const d = new Date(cursor)
      const nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
      const sliceEnd = Math.min(end, nextMidnight)
      const key = toKey(d)
      perDay[key] = (perDay[key] || 0) + (sliceEnd - cursor)
      cursor = sliceEnd
    }
  }
  const hours = {}
  for (const [key, ms] of Object.entries(perDay)) hours[key] = round2(ms / 3600000)
  return hours
}
