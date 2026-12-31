// Spreadsheet-style table of all entries:
// filter by date range / category, sort by clicking a column header,
// edit cells directly (changes save when you leave the cell or press Enter),
// and a totals row at the bottom.
import { useMemo, useState } from 'react'
import { format, subDays, startOfYear } from 'date-fns'
import { ArrowUp, ArrowDown, ArrowUpDown, Plus, Trash2, SkipForward, Repeat, Table2 } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import EntryForm from '../components/EntryForm'
import EmptyState from '../components/EmptyState'
import { CategoryDot } from '../components/CategoryDot'
import { useAppData } from '../hooks/useAppData'
import { saveEntry, deleteEntry, overrideOccurrence, skipOccurrence } from '../db/storage'
import { toKey, todayKey, weekRange, monthRange, fromKey } from '../utils/dates'
import { formatHours, round2 } from '../utils/format'

// ---------------------------------------------------------------------------
// Editable cell: keeps its own text while typing, and calls onCommit(value)
// when the input loses focus or Enter is pressed. Escape cancels.
// ---------------------------------------------------------------------------
function EditableCell({ value, type = 'text', onCommit, className = '', ...props }) {
  const [draft, setDraft] = useState(value ?? '')
  const [prevValue, setPrevValue] = useState(value)
  // If the saved value changes from outside, show the new value
  // (React's recommended "adjust state during render" pattern).
  if (value !== prevValue) {
    setPrevValue(value)
    setDraft(value ?? '')
  }

  return (
    <input
      type={type}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => String(draft) !== String(value ?? '') && onCommit(draft)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') { setDraft(value ?? ''); e.currentTarget.blur() }
      }}
      className={`w-full rounded-md border border-transparent bg-transparent px-2 py-1 text-sm transition hover:border-slate-200 focus:border-indigo-500 focus:bg-white focus:outline-none dark:[color-scheme:dark] dark:hover:border-slate-700 dark:focus:bg-slate-800 ${className}`}
      {...props}
    />
  )
}

const COLUMNS = [
  { key: 'date', label: 'Date' },
  { key: 'category', label: 'Category' },
  { key: 'title', label: 'Title / note' },
  { key: 'hours', label: 'Hours', align: 'right' },
  { key: 'source', label: 'Source' },
]

export default function TablePage() {
  const { categories, categoryById, entries: storedEntries, recurring, getEntriesInRange } = useAppData()

  // ----- Filters -----
  const month = monthRange()
  const [from, setFrom] = useState(month.start)
  const [to, setTo] = useState(month.end)
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState({ key: 'date', dir: 'desc' })
  const [showForm, setShowForm] = useState(false)

  function applyPreset(preset) {
    const now = new Date()
    if (preset === 'week') { const w = weekRange(); setFrom(w.start); setTo(w.end) }
    if (preset === 'month') { setFrom(month.start); setTo(month.end) }
    if (preset === '30') { setFrom(toKey(subDays(now, 29))); setTo(todayKey()) }
    if (preset === 'year') { setFrom(toKey(startOfYear(now))); setTo(todayKey()) }
    if (preset === 'all') {
      // From the earliest entry/rule to today (or the latest entry if it's in the future)
      const dates = [...storedEntries.map((e) => e.date), ...recurring.map((r) => r.startDate)].sort()
      setFrom(dates[0] || todayKey())
      const last = storedEntries.map((e) => e.date).sort().at(-1)
      setTo(last && last > todayKey() ? last : todayKey())
    }
  }

  // ----- Rows: filter, then sort -----
  const rows = useMemo(() => {
    if (!from || !to || from > to) return []
    const q = search.trim().toLowerCase()
    const list = getEntriesInRange(from, to).filter(
      (e) => (categoryFilter === 'all' || e.categoryId === categoryFilter) && (!q || (e.title || '').toLowerCase().includes(q)),
    )
    const value = (e) => {
      if (sort.key === 'category') return categoryById[e.categoryId]?.name?.toLowerCase() || ''
      if (sort.key === 'hours') return Number(e.hours) || 0
      return (e[sort.key] || '').toString().toLowerCase()
    }
    return list.sort((a, b) => {
      const va = value(a), vb = value(b)
      const cmp = va < vb ? -1 : va > vb ? 1 : 0
      return sort.dir === 'asc' ? cmp : -cmp
    })
  }, [getEntriesInRange, from, to, categoryFilter, search, sort, categoryById])

  const totalHours = round2(rows.reduce((s, e) => s + (Number(e.hours) || 0), 0))

  function toggleSort(key) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'date' ? 'desc' : 'asc' }))
  }

  /** Saves one changed field. Repeating occurrences become individual entries. */
  async function updateField(entry, field, rawValue) {
    let value = rawValue
    if (field === 'hours') {
      value = round2(Number(rawValue))
      if (!(value > 0) || value > 24) return alert('Hours must be between 0 and 24.')
    }
    if (field === 'date' && !rawValue) return
    const { id, virtual, recurringId, ...rest } = entry
    // Editing hours directly means the old start/end times no longer match
    const extra = field === 'hours' ? { startTime: '', endTime: '' } : {}
    if (virtual) {
      await overrideOccurrence(recurringId, entry.date, { ...rest, ...extra, [field]: value })
    } else {
      await saveEntry({ ...entry, ...extra, [field]: value })
    }
  }

  const SortIcon = ({ col }) =>
    sort.key !== col ? <ArrowUpDown size={13} className="opacity-40" /> : sort.dir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />

  return (
    <>
      <PageHeader
        title="Table"
        subtitle="All entries like a spreadsheet. Click a cell to edit it."
        actions={<button className="btn-primary" onClick={() => setShowForm(true)}><Plus size={16} /> Add entry</button>}
      />

      {/* Filter bar */}
      <div className="card mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="label" htmlFor="tf-from">From</label>
          <input id="tf-from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="tf-to">To</label>
          <input id="tf-to" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="tf-cat">Category</label>
          <select id="tf-cat" className="input" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="all">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="tf-search">Search title</label>
          <input id="tf-search" className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" />
        </div>
        <div>
          <label className="label" htmlFor="tf-preset">Quick range</label>
          <select id="tf-preset" className="input" defaultValue="" onChange={(e) => { applyPreset(e.target.value); e.target.value = '' }}>
            <option value="" disabled>Choose…</option>
            <option value="week">This week</option>
            <option value="month">This month</option>
            <option value="30">Last 30 days</option>
            <option value="year">This year</option>
            <option value="all">All time</option>
          </select>
        </div>
      </div>

      {from > to && <p className="mb-4 text-sm text-rose-600">The “From” date must be before the “To” date.</p>}

      {rows.length === 0 ? (
        <EmptyState
          icon={Table2}
          title="No entries found"
          message="Try a wider date range or another category, or add a new entry."
        />
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800/60">
              <tr>
                {COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={sort.key === col.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className={`px-2 py-2 text-xs font-semibold text-slate-500 ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                  >
                    <button
                      onClick={() => toggleSort(col.key)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded px-1 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:hover:text-white ${col.align === 'right' ? 'flex-row-reverse' : ''}`}
                    >
                      {col.label} <SortIcon col={col.key} />
                    </button>
                  </th>
                ))}
                <th className="w-20 px-2 py-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((e) => {
                const cat = categoryById[e.categoryId]
                return (
                  <tr key={e.id} className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="w-40 px-1 py-1">
                      <EditableCell type="date" value={e.date} onCommit={(v) => updateField(e, 'date', v)} aria-label="Date" />
                    </td>
                    <td className="w-44 px-1 py-1">
                      <div className="flex items-center gap-1 pl-2">
                        <CategoryDot color={cat?.color} />
                        <select
                          value={e.categoryId}
                          onChange={(ev) => updateField(e, 'categoryId', ev.target.value)}
                          className="w-full cursor-pointer rounded-md border border-transparent bg-transparent px-1 py-1 text-sm hover:border-slate-200 focus:border-indigo-500 focus:outline-none dark:[color-scheme:dark] dark:hover:border-slate-700"
                          aria-label="Category"
                        >
                          {!cat && <option value={e.categoryId}>(deleted)</option>}
                          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </div>
                    </td>
                    <td className="px-1 py-1">
                      <EditableCell value={e.title} onCommit={(v) => updateField(e, 'title', v.trim())} placeholder="—" aria-label="Title" />
                    </td>
                    <td className="w-28 px-1 py-1">
                      <EditableCell
                        type="number"
                        step="0.25"
                        min="0"
                        max="24"
                        value={e.hours}
                        onCommit={(v) => updateField(e, 'hours', v)}
                        className="text-right tabular-nums"
                        aria-label="Hours"
                      />
                    </td>
                    <td className="w-28 px-3 py-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        {e.recurringId && <Repeat size={12} />}
                        {e.source === 'timer' ? 'Timer' : e.source === 'recurring' ? 'Repeating' : 'Manual'}
                      </span>
                    </td>
                    <td className="px-2 py-1 text-right">
                      {e.virtual ? (
                        <button className="icon-btn" title="Skip this occurrence" aria-label="Skip this occurrence" onClick={() => skipOccurrence(e.recurringId, e.date)}>
                          <SkipForward size={15} />
                        </button>
                      ) : (
                        <button className="icon-btn hover:text-rose-600" title="Delete" aria-label="Delete entry" onClick={() => deleteEntry(e.id)}>
                          <Trash2 size={15} />
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot className="bg-slate-50 font-semibold dark:bg-slate-800/60">
              <tr>
                <td className="px-3 py-2" colSpan={3}>
                  Total · {rows.length} {rows.length === 1 ? 'entry' : 'entries'}
                  <span className="ml-2 font-normal text-slate-500">
                    ({format(fromKey(from), 'd MMM yyyy')} – {format(fromKey(to), 'd MMM yyyy')})
                  </span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{formatHours(totalHours)}</td>
                <td colSpan={2} className="px-3 py-2 text-xs font-normal text-slate-500">{totalHours} h</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {showForm && <EntryForm onClose={() => setShowForm(false)} />}
    </>
  )
}
