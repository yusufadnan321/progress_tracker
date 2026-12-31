// Date helpers built on date-fns.
// Dates are stored as 'yyyy-MM-dd' strings ("date keys"), which are easy to
// compare, sort and use as object keys, and have no timezone surprises.
import {
  format, parseISO, startOfWeek, endOfWeek, startOfMonth, endOfMonth,
  eachDayOfInterval, isValid,
} from 'date-fns'

// Weeks start on Monday everywhere in the app.
export const WEEK_OPTIONS = { weekStartsOn: 1 }

/** Date -> 'yyyy-MM-dd' */
export const toKey = (date) => format(date, 'yyyy-MM-dd')

/** 'yyyy-MM-dd' -> Date (local time, midnight) */
export const fromKey = (key) => parseISO(key)

export const todayKey = () => toKey(new Date())

export const isValidKey = (key) => typeof key === 'string' && isValid(parseISO(key))

/** All date keys from start to end (inclusive). */
export function daysBetween(startKey, endKey) {
  if (!startKey || !endKey || startKey > endKey) return []
  return eachDayOfInterval({ start: fromKey(startKey), end: fromKey(endKey) }).map(toKey)
}

/** { start, end } date keys of the week containing `date`. */
export function weekRange(date = new Date()) {
  return { start: toKey(startOfWeek(date, WEEK_OPTIONS)), end: toKey(endOfWeek(date, WEEK_OPTIONS)) }
}

/** { start, end } date keys of the month containing `date`. */
export function monthRange(date = new Date()) {
  return { start: toKey(startOfMonth(date)), end: toKey(endOfMonth(date)) }
}

/** Short weekday names, index 0 = Sunday (matches Date.getDay()). */
export const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** Weekday indexes in Monday-first display order. */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0]
