// Settings: theme, backups (JSON), Excel/CSV export, and the optional
// auto-backup to a folder on your drive.
import { useEffect, useRef, useState } from 'react'
import { format } from 'date-fns'
import {
  Download, Upload, FileSpreadsheet, FolderOpen, HardDrive, ShieldCheck, Sun, Moon, Laptop, TriangleAlert, Trash2,
} from 'lucide-react'
import PageHeader from '../components/PageHeader'
import ConfirmDialog from '../components/ConfirmDialog'
import { useTheme } from '../hooks/useTheme'
import { useAppData } from '../hooks/useAppData'
import { downloadJsonBackup, importJsonBackup, exportSpreadsheet } from '../utils/backup'
import { importAll, getSetting, setSetting, onDataChange } from '../db/storage'
import {
  isFolderBackupSupported, chooseBackupFolder, disableAutoBackup, regrantPermission, writeBackupNow,
  getBackupStatus, onBackupStatus, BACKUP_FILE_NAME,
} from '../utils/autoBackup'

function Section({ icon: Icon, title, description, children }) {
  return (
    <section className="card">
      <h2 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><Icon size={18} /> {title}</h2>
      {description && <p className="mt-1 mb-4 text-sm text-slate-500">{description}</p>}
      {children}
    </section>
  )
}

// ----- Auto-backup to a folder (Chrome / Edge only) ---------------------------
function FolderBackup() {
  const [enabled, setEnabled] = useState(false)
  const [folderName, setFolderName] = useState('')
  const [lastBackup, setLastBackup] = useState(null)
  const [status, setStatus] = useState(getBackupStatus())
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      setEnabled(await getSetting('autoBackupEnabled', false))
      const handle = await getSetting('backupFolder')
      setFolderName(handle?.name || '')
      setLastBackup(await getSetting('lastAutoBackup'))
    }
    load()
    const offData = onDataChange((what) => typeof what === 'string' && what.startsWith('settings:') && load())
    const offStatus = onBackupStatus(setStatus)
    return () => { offData(); offStatus() }
  }, [])

  async function handleChoose() {
    setError('')
    try {
      await chooseBackupFolder()
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message) // AbortError = user closed the picker
    }
  }

  return (
    <Section
      icon={HardDrive}
      title="Auto-save backup to a folder"
      description={`After every change, the app writes "${BACKUP_FILE_NAME}" into a folder you choose (for example a OneDrive or USB folder).`}
    >
      {enabled && folderName ? (
        <div className="space-y-3">
          <p className="text-sm">
            Saving to folder <strong>{folderName}</strong>
            {lastBackup && <span className="text-slate-500"> · last saved {format(new Date(lastBackup), 'd MMM yyyy, HH:mm')}</span>}
          </p>
          {status.state === 'needs-permission' && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
              <TriangleAlert size={16} /> The browser needs your permission again to write to this folder.
              <button className="btn-primary px-3 py-1.5" onClick={regrantPermission}>Allow access</button>
            </div>
          )}
          {status.state === 'error' && <p className="text-sm text-rose-600">Backup failed: {status.message}</p>}
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary" onClick={writeBackupNow}>Save backup now</button>
            <button className="btn-secondary" onClick={handleChoose}><FolderOpen size={16} /> Change folder</button>
            <button className="btn-ghost" onClick={disableAutoBackup}>Turn off</button>
          </div>
        </div>
      ) : (
        <button className="btn-primary" onClick={handleChoose}><FolderOpen size={16} /> Choose folder…</button>
      )}
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
    </Section>
  )
}

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { categories, entries, recurring } = useAppData()
  const fileInputRef = useRef(null)
  const [pendingFile, setPendingFile] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [message, setMessage] = useState(null) // { type: 'ok'|'error', text }

  const flash = (type, text) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 6000)
  }

  async function run(action, okText) {
    try {
      await action()
      if (okText) flash('ok', okText)
    } catch (err) {
      flash('error', err.message || 'Something went wrong.')
    }
  }

  async function confirmImport() {
    const file = pendingFile
    setPendingFile(null)
    await run(async () => {
      const counts = await importJsonBackup(file)
      flash('ok', `Backup restored: ${counts.categories} categories, ${counts.entries} entries, ${counts.recurring} repeating entries.`)
    })
  }

  async function clearAll() {
    setConfirmClear(false)
    await run(async () => {
      // Clear the timer first: importAll's change event makes the timer reload.
      await setSetting('timer', null)
      await importAll({ categories: [], entries: [], recurring: [] })
    }, 'All data was deleted.')
  }

  const THEMES = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Laptop },
  ]

  return (
    <>
      <PageHeader title="Settings" subtitle="Appearance, backups and exports." />

      {message && (
        <p
          role="status"
          className={`animate-fade-in mb-4 rounded-xl p-3 text-sm ${message.type === 'ok' ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-300'}`}
        >
          {message.text}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Section icon={Sun} title="Appearance" description="System follows your Windows light/dark setting.">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="radiogroup" aria-label="Theme">
            {THEMES.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                role="radio"
                aria-checked={theme === value}
                onClick={() => setTheme(value)}
                className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition ${theme === value ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-500'}`}
              >
                <Icon size={15} /> {label}
              </button>
            ))}
          </div>
        </Section>

        <Section
          icon={ShieldCheck}
          title="Your data stays on this device"
          description="Everything is stored in this browser's local database (IndexedDB). Nothing is uploaded. Clearing browser data or uninstalling can delete it, so make backups regularly."
        >
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {categories.length} categories · {entries.length} entries · {recurring.length} repeating entries
          </p>
        </Section>

        <Section icon={Download} title="Backup" description="Download all your data as a JSON file, or restore it from one (this replaces the current data).">
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => run(downloadJsonBackup, 'Backup downloaded.')}><Download size={16} /> Export backup</button>
            <button className="btn-secondary" onClick={() => fileInputRef.current?.click()}><Upload size={16} /> Import backup</button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) setPendingFile(e.target.files[0])
                e.target.value = '' // allow choosing the same file again later
              }}
            />
          </div>
        </Section>

        <Section icon={FileSpreadsheet} title="Export to Excel / CSV" description="Entries (including repeating ones), categories and totals, for use in Excel or Google Sheets.">
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => run(() => exportSpreadsheet('xlsx'), 'Excel file downloaded.')}><FileSpreadsheet size={16} /> Export Excel (.xlsx)</button>
            <button className="btn-secondary" onClick={() => run(() => exportSpreadsheet('csv'), 'CSV file downloaded.')}>Export CSV</button>
          </div>
        </Section>

        {/* Only shown in browsers that support the File System Access API */}
        {isFolderBackupSupported() && <FolderBackup />}

        <Section icon={Trash2} title="Delete all data" description="Removes all categories, entries and repeating entries from this device. Export a backup first!">
          <button className="btn-danger" onClick={() => setConfirmClear(true)}><Trash2 size={16} /> Delete everything</button>
        </Section>
      </div>

      {pendingFile && (
        <ConfirmDialog
          title="Restore backup?"
          message={`All current data will be replaced with the contents of "${pendingFile.name}". This cannot be undone.`}
          confirmLabel="Replace my data"
          danger
          onConfirm={confirmImport}
          onCancel={() => setPendingFile(null)}
        />
      )}
      {confirmClear && (
        <ConfirmDialog
          title="Delete all data?"
          message="This permanently deletes every category and entry stored on this device."
          confirmLabel="Delete everything"
          danger
          onConfirm={clearAll}
          onCancel={() => setConfirmClear(false)}
        />
      )}
    </>
  )
}
