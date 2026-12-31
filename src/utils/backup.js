// Backup & export helpers: JSON backup download/upload and Excel/CSV export.
import { exportAll, importAll } from '../db/storage'
import { format } from 'date-fns'

/** Triggers a browser download for a Blob. */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const stamp = () => format(new Date(), 'yyyy-MM-dd_HHmm')

/** Downloads all data as a JSON file. */
export async function downloadJsonBackup() {
  const data = await exportAll()
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  downloadBlob(blob, `work-progress-backup_${stamp()}.json`)
}

/** Reads a JSON backup File (from an <input type="file">) and replaces all data. */
export async function importJsonBackup(file) {
  const text = await file.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('The file is not valid JSON.')
  }
  await importAll(data)
  return { categories: data.categories.length, entries: data.entries.length, recurring: (data.recurring || []).length }
}

/**
 * Builds rows for export: logged entries only. Planned occurrences of
 * repeating entries are not real work, so they are not exported (the JSON
 * backup still contains the repeating rules themselves).
 */
function buildEntryRows({ categories, entries }) {
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]))
  const all = [...entries].sort((a, b) => a.date.localeCompare(b.date))
  return all.map((e) => ({
    Date: e.date,
    Category: catName[e.categoryId] || '(deleted)',
    Title: e.title || '',
    Hours: Number(e.hours) || 0,
    Start: e.startTime || '',
    End: e.endTime || '',
    Source: e.source || 'manual',
  }))
}

/** Exports an .xlsx workbook (Entries, Categories, Summary sheets) or a .csv of entries. */
export async function exportSpreadsheet(kind = 'xlsx') {
  // SheetJS is fairly big, so it is loaded only when needed ("dynamic import").
  const XLSX = await import('xlsx')
  const data = await exportAll()
  const rows = buildEntryRows(data)
  const entriesSheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Date: '', Category: '', Title: '', Hours: '' }])

  if (kind === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(entriesSheet)
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `work-progress-entries_${stamp()}.csv`)
    return
  }

  const categoriesSheet = XLSX.utils.json_to_sheet(
    data.categories.map((c) => ({
      Name: c.name,
      Color: c.color,
      'Daily target (h)': c.targetDaily ?? '',
      'Weekly target (h)': c.targetWeekly ?? '',
    })),
  )
  const totals = {}
  for (const r of rows) totals[r.Category] = (totals[r.Category] || 0) + r.Hours
  const summarySheet = XLSX.utils.json_to_sheet(
    Object.entries(totals).map(([Category, Hours]) => ({ Category, 'Total hours': Math.round(Hours * 100) / 100 })),
  )

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, entriesSheet, 'Entries')
  XLSX.utils.book_append_sheet(wb, categoriesSheet, 'Categories')
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary')
  XLSX.writeFile(wb, `work-progress_${stamp()}.xlsx`)
}
