// ---------------------------------------------------------------------------
// Storage module – the ONLY file the rest of the app uses to read/write data.
// If you ever want to switch to another storage (e.g. a server), you only need
// to rewrite this file and keep the same function names.
//
// Every write calls notifyChange(), so the UI (and the auto-backup feature)
// can react to changes.
// ---------------------------------------------------------------------------
import { getDB } from './database'
import { newId } from '../utils/id'

// ----- Change notifications (a very small "event emitter") -----------------
const listeners = new Set()

/** Subscribe to data changes. Returns an unsubscribe function. */
export function onDataChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function notifyChange(what) {
  listeners.forEach((fn) => fn(what))
}

// ----- Categories ----------------------------------------------------------
export async function getCategories() {
  const db = await getDB()
  const list = await db.getAll('categories')
  return list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
}

export async function saveCategory(category) {
  const db = await getDB()
  const item = { createdAt: Date.now(), ...category, id: category.id || newId() }
  await db.put('categories', item)
  notifyChange('categories')
  return item
}

/**
 * Deletes a category.
 * @param {string} id
 * @param {{ reassignTo?: string }} options – if reassignTo is given, the
 *   category's entries and repeating rules are moved to that category;
 *   otherwise they are deleted together with the category.
 */
export async function deleteCategory(id, { reassignTo } = {}) {
  const db = await getDB()
  const tx = db.transaction(['categories', 'entries', 'recurring', 'settings'], 'readwrite')

  // Entries of this category (uses the "categoryId" index)
  const entries = await tx.objectStore('entries').index('categoryId').getAll(id)
  for (const e of entries) {
    if (reassignTo) await tx.objectStore('entries').put({ ...e, categoryId: reassignTo })
    else await tx.objectStore('entries').delete(e.id)
  }

  // Repeating rules of this category
  const rules = await tx.objectStore('recurring').getAll()
  for (const r of rules.filter((r) => r.categoryId === id)) {
    if (reassignTo) await tx.objectStore('recurring').put({ ...r, categoryId: reassignTo })
    else await tx.objectStore('recurring').delete(r.id)
  }

  // A running timer for this category is moved or discarded too
  const timer = await tx.objectStore('settings').get('timer')
  if (timer && timer.categoryId === id) {
    if (reassignTo) await tx.objectStore('settings').put({ ...timer, categoryId: reassignTo }, 'timer')
    else await tx.objectStore('settings').delete('timer')
  }

  await tx.objectStore('categories').delete(id)
  await tx.done
  notifyChange('categories')
}

// ----- Entries -------------------------------------------------------------
export async function getEntries() {
  const db = await getDB()
  return db.getAll('entries')
}

export async function saveEntry(entry) {
  const db = await getDB()
  const item = { source: 'manual', ...entry, id: entry.id || newId() }
  await db.put('entries', item)
  notifyChange('entries')
  return item
}

/** Saves many entries in one transaction (used by the timer when it splits at midnight). */
export async function saveEntries(list) {
  const db = await getDB()
  const tx = db.transaction('entries', 'readwrite')
  for (const entry of list) await tx.store.put({ source: 'manual', ...entry, id: entry.id || newId() })
  await tx.done
  notifyChange('entries')
}

export async function deleteEntry(id) {
  const db = await getDB()
  await db.delete('entries', id)
  notifyChange('entries')
}

// ----- Repeating (recurring) rules ------------------------------------------
export async function getRecurring() {
  const db = await getDB()
  return db.getAll('recurring')
}

export async function saveRecurring(rule) {
  const db = await getDB()
  const item = { skipDates: [], ...rule, id: rule.id || newId() }
  await db.put('recurring', item)
  notifyChange('recurring')
  return item
}

export async function deleteRecurring(id) {
  const db = await getDB()
  await db.delete('recurring', id)
  notifyChange('recurring')
}

/** Skip a single occurrence of a repeating rule (e.g. a holiday). */
export async function skipOccurrence(ruleId, date) {
  const db = await getDB()
  const rule = await db.get('recurring', ruleId)
  if (!rule) return
  const skipDates = Array.from(new Set([...(rule.skipDates || []), date]))
  await db.put('recurring', { ...rule, skipDates })
  notifyChange('recurring')
}

/**
 * Edit a single occurrence: the rule skips that date and a normal entry with
 * the edited values is stored instead (remembering which rule it came from).
 */
export async function overrideOccurrence(ruleId, date, entryValues) {
  const db = await getDB()
  const tx = db.transaction(['recurring', 'entries'], 'readwrite')
  const rule = await tx.objectStore('recurring').get(ruleId)
  if (rule) {
    const skipDates = Array.from(new Set([...(rule.skipDates || []), date]))
    await tx.objectStore('recurring').put({ ...rule, skipDates })
  }
  await tx.objectStore('entries').put({
    ...entryValues,
    id: newId(),
    source: 'recurring',
    recurringId: ruleId,
  })
  await tx.done
  notifyChange('entries')
}

/** Mark a planned occurrence as done: it becomes a real entry with the same values. */
export function markOccurrenceDone(occurrence) {
  const { recurringId, date, categoryId, title, hours, startTime, endTime } = occurrence
  return overrideOccurrence(recurringId, date, { date, categoryId, title, hours, startTime, endTime })
}

// ----- Settings (key/value) -------------------------------------------------
export async function getSetting(key, fallback = null) {
  const db = await getDB()
  const value = await db.get('settings', key)
  return value === undefined ? fallback : value
}

export async function setSetting(key, value) {
  const db = await getDB()
  if (value === null || value === undefined) await db.delete('settings', key)
  else await db.put('settings', value, key)
  notifyChange('settings:' + key)
}

// ----- Backup helpers -------------------------------------------------------
/** Everything the user created, as one plain object (used for JSON backups). */
export async function exportAll() {
  const [categories, entries, recurring] = await Promise.all([getCategories(), getEntries(), getRecurring()])
  return {
    app: 'work-progress-tracker',
    version: 1,
    exportedAt: new Date().toISOString(),
    categories,
    entries,
    recurring,
  }
}

/** Replaces ALL categories, entries and repeating rules with the backup's data. */
export async function importAll(data) {
  if (!data || !Array.isArray(data.categories) || !Array.isArray(data.entries)) {
    throw new Error('This file is not a valid Work Progress Tracker backup.')
  }
  const db = await getDB()
  const tx = db.transaction(['categories', 'entries', 'recurring'], 'readwrite')
  await Promise.all([
    tx.objectStore('categories').clear(),
    tx.objectStore('entries').clear(),
    tx.objectStore('recurring').clear(),
  ])
  for (const c of data.categories) await tx.objectStore('categories').put(c)
  for (const e of data.entries) await tx.objectStore('entries').put(e)
  for (const r of data.recurring || []) await tx.objectStore('recurring').put({ skipDates: [], ...r })
  await tx.done
  notifyChange('import')
}
