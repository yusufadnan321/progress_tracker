// Optional "auto-save backup to a folder on my drive".
//
// Uses the File System Access API (Chrome / Edge only). The user picks a
// folder once; we keep the folder "handle" in IndexedDB and, a couple of
// seconds after each change, write work-progress-backup.json into it.
//
// Browsers may forget the permission after a restart. Re-granting requires a
// click, so in that case the status becomes 'needs-permission' and Settings
// shows a button for it.
import { exportAll, getSetting, setSetting, onDataChange } from '../db/storage'

export const BACKUP_FILE_NAME = 'work-progress-backup.json'

export const isFolderBackupSupported = () =>
  typeof window !== 'undefined' && 'showDirectoryPicker' in window

// ----- Status that the Settings page can display ---------------------------
let status = { state: 'idle', message: '' }
const statusListeners = new Set()

export const getBackupStatus = () => status
export function onBackupStatus(fn) {
  statusListeners.add(fn)
  return () => statusListeners.delete(fn)
}
function setStatus(next) {
  status = next
  statusListeners.forEach((fn) => fn(status))
}

// ----- Folder selection ----------------------------------------------------
/** Must be called from a click handler (browser security rule). */
export async function chooseBackupFolder() {
  const handle = await window.showDirectoryPicker({ id: 'wpt-backup', mode: 'readwrite' })
  await setSetting('backupFolder', handle)
  await setSetting('autoBackupEnabled', true)
  await writeBackupNow()
  return handle
}

export async function disableAutoBackup() {
  await setSetting('autoBackupEnabled', false)
  setStatus({ state: 'idle', message: '' })
}

/** Must be called from a click handler. */
export async function regrantPermission() {
  const handle = await getSetting('backupFolder')
  if (!handle) return
  const result = await handle.requestPermission({ mode: 'readwrite' })
  if (result === 'granted') await writeBackupNow()
}

/** Writes the backup file right now (if enabled and permitted). */
export async function writeBackupNow() {
  const enabled = await getSetting('autoBackupEnabled', false)
  const handle = await getSetting('backupFolder')
  if (!enabled || !handle) return
  try {
    const permission = await handle.queryPermission({ mode: 'readwrite' })
    if (permission !== 'granted') {
      setStatus({ state: 'needs-permission', message: 'Click "Allow access" to continue saving backups to the folder.' })
      return
    }
    const data = await exportAll()
    const fileHandle = await handle.getFileHandle(BACKUP_FILE_NAME, { create: true })
    const writable = await fileHandle.createWritable()
    await writable.write(JSON.stringify(data, null, 2))
    await writable.close()
    const at = new Date().toISOString()
    await setSetting('lastAutoBackup', at)
    setStatus({ state: 'ok', message: `Saved to "${handle.name}/${BACKUP_FILE_NAME}"`, at })
  } catch (err) {
    console.error('Auto-backup failed', err)
    setStatus({ state: 'error', message: err.message || 'Could not write the backup file.' })
  }
}

// ----- Background watcher ---------------------------------------------------
let started = false
let debounceTimer = null

/** Starts listening for data changes (called once when the app starts). */
export function startAutoBackupWatcher() {
  if (started || !isFolderBackupSupported()) return
  started = true
  onDataChange((what) => {
    // Settings changes (timer, theme, last backup time, ...) are not part of the backup.
    if (typeof what === 'string' && what.startsWith('settings:')) return
    clearTimeout(debounceTimer)
    debounceTimer = setTimeout(writeBackupNow, 2000)
  })
  // Check the permission once at startup so Settings can show a warning.
  writeBackupNow()
}
