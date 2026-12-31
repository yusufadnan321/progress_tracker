// ---------------------------------------------------------------------------
// Low-level IndexedDB setup (using the tiny "idb" library).
//
// IndexedDB is a database built into every browser. Data saved here stays on
// the user's own computer – nothing is sent to a server.
//
// Object stores ("tables"):
//   categories  – { id, name, color, targetDaily, targetWeekly, createdAt }
//   entries     – { id, date: 'yyyy-MM-dd', categoryId, title, hours,
//                   startTime?, endTime?, source: 'manual'|'timer'|'recurring',
//                   recurringId? }
//   recurring   – repeating rules, e.g. "Office 8h every weekday"
//                 { id, categoryId, title, hours, startTime?, endTime?,
//                   pattern: 'daily'|'weekdays'|'weekly', weekDays: [0-6],
//                   startDate, endDate|null, skipDates: [] }
//   settings    – key/value pairs (timer state, backup folder handle, ...)
// ---------------------------------------------------------------------------
import { openDB } from 'idb'

const DB_NAME = 'work-progress-tracker'
const DB_VERSION = 1

let dbPromise = null

/** Returns a promise for the open database (opened once, then reused). */
export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      // Runs only when the database is created or DB_VERSION increases.
      upgrade(db) {
        if (!db.objectStoreNames.contains('categories')) {
          db.createObjectStore('categories', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('entries')) {
          const entries = db.createObjectStore('entries', { keyPath: 'id' })
          entries.createIndex('date', 'date')
          entries.createIndex('categoryId', 'categoryId')
        }
        if (!db.objectStoreNames.contains('recurring')) {
          db.createObjectStore('recurring', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings') // out-of-line keys: put(value, key)
        }
      },
    })
  }
  return dbPromise
}
