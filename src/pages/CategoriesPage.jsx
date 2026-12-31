// Create, edit and delete categories (name, color, daily/weekly targets),
// and see/manage all repeating entries.
import { useState } from 'react'
import { Plus, Pencil, Trash2, Tags, Repeat, Check } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import Modal from '../components/Modal'
import EmptyState from '../components/EmptyState'
import EntryForm from '../components/EntryForm'
import { CategoryDot } from '../components/CategoryDot'
import { useAppData } from '../hooks/useAppData'
import { saveCategory, deleteCategory, deleteRecurring } from '../db/storage'
import ConfirmDialog from '../components/ConfirmDialog'
import { CATEGORY_COLORS, nextCategoryColor } from '../utils/colors'
import { formatHours } from '../utils/format'
import { describeRule } from '../utils/recurrence'

// ----- Add / edit category dialog -------------------------------------------
function CategoryForm({ initial, onClose }) {
  const { categories } = useAppData()
  const [name, setName] = useState(initial?.name || '')
  const [color, setColor] = useState(initial?.color || nextCategoryColor(categories))
  const [targetDaily, setTargetDaily] = useState(initial?.targetDaily ?? '')
  const [targetWeekly, setTargetWeekly] = useState(initial?.targetWeekly ?? '')
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError('Please enter a name.')
    const duplicate = categories.some((c) => c.id !== initial?.id && c.name.toLowerCase() === trimmed.toLowerCase())
    if (duplicate) return setError('A category with this name already exists.')
    // Empty target fields mean "no target"
    const toTarget = (v) => (v === '' || v === null || Number(v) <= 0 ? null : Number(v))
    const daily = toTarget(targetDaily)
    const weekly = toTarget(targetWeekly)
    if ((daily && daily > 24) || (weekly && weekly > 168)) return setError('That target is longer than a day/week.')
    await saveCategory({ ...initial, name: trimmed, color, targetDaily: daily, targetWeekly: weekly })
    onClose()
  }

  return (
    <Modal
      title={initial ? 'Edit category' : 'New category'}
      onClose={onClose}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" type="submit" form="category-form">Save</button>
        </>
      }
    >
      <form id="category-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="cf-name">Name</label>
          <input id="cf-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Office, Study, Lab, Gym" maxLength={40} />
        </div>
        <fieldset>
          <legend className="label">Color</legend>
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Color ${c}`}
                aria-pressed={color === c}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full ring-offset-2 transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:ring-offset-slate-900"
                style={{ backgroundColor: c, boxShadow: color === c ? `0 0 0 2px var(--chart-surface), 0 0 0 4px ${c}` : undefined }}
              >
                {color === c && <Check size={14} className="text-white" />}
              </button>
            ))}
            {/* Any other color via the browser's color picker */}
            <label className="flex h-8 cursor-pointer items-center gap-1 rounded-full border border-slate-200 px-2 text-xs dark:border-slate-700">
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0" aria-label="Custom color" />
              Custom
            </label>
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label" htmlFor="cf-daily">Daily target (hours)</label>
            <input id="cf-daily" type="number" min="0" max="24" step="0.25" className="input" value={targetDaily} onChange={(e) => setTargetDaily(e.target.value)} placeholder="optional" />
          </div>
          <div>
            <label className="label" htmlFor="cf-weekly">Weekly target (hours)</label>
            <input id="cf-weekly" type="number" min="0" max="168" step="0.5" className="input" value={targetWeekly} onChange={(e) => setTargetWeekly(e.target.value)} placeholder="optional" />
          </div>
        </div>
        {error && <p className="text-sm font-medium text-rose-600" role="alert">{error}</p>}
      </form>
    </Modal>
  )
}

// ----- Delete dialog: reassign entries or delete them ------------------------
function DeleteCategoryDialog({ category, entryCount, ruleCount, onClose }) {
  const { categories } = useAppData()
  const others = categories.filter((c) => c.id !== category.id)
  const hasData = entryCount > 0 || ruleCount > 0
  const [choice, setChoice] = useState(others.length ? 'reassign' : 'delete')
  const [target, setTarget] = useState(others[0]?.id || '')

  async function handleDelete() {
    await deleteCategory(category.id, choice === 'reassign' ? { reassignTo: target } : {})
    onClose()
  }

  return (
    <Modal
      title={`Delete “${category.name}”?`}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-danger" onClick={handleDelete}>Delete category</button>
        </>
      }
    >
      {!hasData ? (
        <p className="text-sm text-slate-600 dark:text-slate-300">This category has no entries. It will be removed.</p>
      ) : (
        <div className="space-y-3 text-sm">
          <p className="text-slate-600 dark:text-slate-300">
            This category has <strong>{entryCount}</strong> {entryCount === 1 ? 'entry' : 'entries'}
            {ruleCount > 0 && <> and <strong>{ruleCount}</strong> repeating {ruleCount === 1 ? 'entry' : 'entries'}</>}. What should happen to them?
          </p>
          {others.length > 0 && (
            <label className="flex items-start gap-2">
              <input type="radio" name="del" checked={choice === 'reassign'} onChange={() => setChoice('reassign')} className="mt-1" />
              <span className="flex-1">
                Move them to another category
                {choice === 'reassign' && (
                  <select className="input mt-2" value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Move entries to">
                    {others.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                )}
              </span>
            </label>
          )}
          <label className="flex items-start gap-2">
            <input type="radio" name="del" checked={choice === 'delete'} onChange={() => setChoice('delete')} className="mt-1" />
            <span className="text-rose-600 dark:text-rose-400">Delete them too (cannot be undone)</span>
          </label>
        </div>
      )}
    </Modal>
  )
}

// ----- Page --------------------------------------------------------------------
export default function CategoriesPage() {
  const { categories, entries, recurring, categoryById } = useAppData()
  const [editing, setEditing] = useState(null) // null = closed, {} = new, category = edit
  const [deleting, setDeleting] = useState(null)
  const [editingRule, setEditingRule] = useState(null)
  const [deletingRule, setDeletingRule] = useState(null)

  // Count entries and total hours per category (stored entries only)
  const stats = {}
  for (const e of entries) {
    stats[e.categoryId] ||= { count: 0, hours: 0 }
    stats[e.categoryId].count++
    stats[e.categoryId].hours += Number(e.hours) || 0
  }

  return (
    <>
      <PageHeader
        title="Categories"
        subtitle="What you track, with optional daily and weekly targets."
        actions={<button className="btn-primary" onClick={() => setEditing({})}><Plus size={16} /> New category</button>}
      />

      {categories.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="No categories yet"
          message="Create your first category, for example “Office” with a target of 8 hours per day, or “Study” with 20 hours per week."
          action={<button className="btn-primary" onClick={() => setEditing({})}><Plus size={16} /> New category</button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <div key={c.id} className="card relative overflow-hidden transition hover:shadow-md">
              <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: c.color }} />
              <div className="flex items-start justify-between gap-2">
                <h2 className="flex min-w-0 items-center gap-2 text-lg font-semibold">
                  <CategoryDot color={c.color} size={12} />
                  <span className="truncate">{c.name}</span>
                </h2>
                <div className="flex shrink-0">
                  <button className="icon-btn" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}><Pencil size={16} /></button>
                  <button className="icon-btn hover:text-rose-600" onClick={() => setDeleting(c)} aria-label={`Delete ${c.name}`}><Trash2 size={16} /></button>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Daily target</dt>
                  <dd className="font-medium">{c.targetDaily ? formatHours(c.targetDaily) : '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Weekly target</dt>
                  <dd className="font-medium">{c.targetWeekly ? formatHours(c.targetWeekly) : '—'}</dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-slate-500">
                {stats[c.id] ? `${stats[c.id].count} entries · ${formatHours(stats[c.id].hours)} logged` : 'No entries yet'}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Repeating entries */}
      {recurring.length > 0 && (
        <section className="card mt-6">
          <h2 className="card-title"><Repeat size={16} /> Repeating entries</h2>
          <p className="-mt-2 mb-3 text-xs text-slate-500">
            These add their hours automatically to every matching day. Delete one here if you didn’t mean to create it.
          </p>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {recurring.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                <CategoryDot color={categoryById[r.categoryId]?.color} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {categoryById[r.categoryId]?.name || '(deleted)'} · {formatHours(r.hours)}
                    {r.title && <span className="font-normal text-slate-500"> · {r.title}</span>}
                  </p>
                  <p className="text-xs text-slate-500">
                    {describeRule(r)} · from {r.startDate}{r.endDate ? ` to ${r.endDate}` : ''}
                    {r.skipDates?.length ? ` · ${r.skipDates.length} skipped/edited` : ''}
                  </p>
                </div>
                <button className="btn-secondary px-3 py-1.5" onClick={() => setEditingRule(r)}><Pencil size={14} /> Edit</button>
                <button className="btn-ghost px-3 py-1.5 text-rose-600 dark:text-rose-400" onClick={() => setDeletingRule(r)}>
                  <Trash2 size={14} /> Delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {editing && <CategoryForm initial={editing.id ? editing : null} onClose={() => setEditing(null)} />}
      {deleting && (
        <DeleteCategoryDialog
          category={deleting}
          entryCount={stats[deleting.id]?.count || 0}
          ruleCount={recurring.filter((r) => r.categoryId === deleting.id).length}
          onClose={() => setDeleting(null)}
        />
      )}
      {editingRule && <EntryForm mode="series" initial={editingRule} onClose={() => setEditingRule(null)} />}
      {deletingRule && (
        <ConfirmDialog
          title="Delete repeating entry?"
          message={`“${categoryById[deletingRule.categoryId]?.name || 'Entry'} · ${formatHours(deletingRule.hours)} · ${describeRule(deletingRule)}” will be removed from all days. Days you edited individually are kept.`}
          confirmLabel="Delete"
          danger
          onConfirm={async () => { await deleteRecurring(deletingRule.id); setDeletingRule(null) }}
          onCancel={() => setDeletingRule(null)}
        />
      )}
    </>
  )
}
