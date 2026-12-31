// ---------------------------------------------------------------------------
// App data context.
//
// Loads categories, entries and repeating rules from IndexedDB once, keeps
// them in React state, and reloads them whenever the storage module reports a
// change. Any component can read them with:  const { categories } = useAppData()
//
// For a personal tracker the amount of data is small (a few thousand entries
// at most), so keeping it all in memory keeps the code simple and fast.
// ---------------------------------------------------------------------------
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getCategories, getEntries, getRecurring, onDataChange } from '../db/storage'
import { expandRecurring } from '../utils/recurrence'

const AppDataContext = createContext(null)

export function AppDataProvider({ children }) {
  const [categories, setCategories] = useState([])
  const [entries, setEntries] = useState([])
  const [recurring, setRecurring] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const reload = useCallback(async () => {
    try {
      const [c, e, r] = await Promise.all([getCategories(), getEntries(), getRecurring()])
      setCategories(c)
      setEntries(e)
      setRecurring(r)
    } catch (err) {
      console.error(err)
      setError(err.message || 'Could not open the local database.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    reload()
    // Reload whenever data changes (settings changes don't affect this data).
    return onDataChange((what) => {
      if (typeof what === 'string' && what.startsWith('settings:')) return
      reload()
    })
  }, [reload])

  // Quick lookup: categoryById[id] -> category
  const categoryById = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories])

  /**
   * Entries between two date keys (inclusive).
   *
   * By default only REAL logged time is returned: manual entries, timer
   * sessions, and planned items the user marked "Done". This is what all
   * totals, targets and charts use.
   *
   * Repeating entries are only a PLAN. With { includePlanned: true } their
   * occurrences are added as "virtual" entries (virtual: true), so the
   * calendar / day view can show them with a "✓ Done" button. They never count
   * until marked done – otherwise a target would look "met" without any work.
   */
  const getEntriesInRange = useCallback(
    (startKey, endKey, { includePlanned = false } = {}) => {
      const stored = entries.filter((e) => e.date >= startKey && e.date <= endKey)
      if (!includePlanned) return stored
      return [...stored, ...expandRecurring(recurring, startKey, endKey)]
    },
    [entries, recurring],
  )

  const value = { categories, entries, recurring, categoryById, getEntriesInRange, loading, error, reload }
  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAppData() {
  const ctx = useContext(AppDataContext)
  if (!ctx) throw new Error('useAppData must be used inside <AppDataProvider>')
  return ctx
}
