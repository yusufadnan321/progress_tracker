// Root component: data providers + page routes.
import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router'
import { AppDataProvider, useAppData } from './hooks/useAppData'
import { TimerProvider } from './hooks/useTimer'
import { ThemeProvider } from './hooks/useTheme'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import CalendarPage from './pages/CalendarPage'
import TimerPage from './pages/TimerPage'
import TablePage from './pages/TablePage'
import CategoriesPage from './pages/CategoriesPage'
import SettingsPage from './pages/SettingsPage'
import { startAutoBackupWatcher } from './utils/autoBackup'

function Pages() {
  const { loading, error } = useAppData()

  if (error) {
    return (
      <div className="card mx-auto mt-10 max-w-md text-center">
        <h1 className="font-semibold">Could not open local storage</h1>
        <p className="mt-2 text-sm text-slate-500">{error}</p>
        <p className="mt-2 text-xs text-slate-400">Private/incognito windows may block storage. Try a normal window.</p>
      </div>
    )
  }
  if (loading) return <p className="p-6 text-sm text-slate-500">Loading…</p>

  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/calendar" element={<CalendarPage />} />
      <Route path="/timer" element={<TimerPage />} />
      <Route path="/table" element={<TablePage />} />
      <Route path="/categories" element={<CategoriesPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  // Start the optional "auto-save backup to folder" watcher once.
  useEffect(() => {
    startAutoBackupWatcher()
  }, [])

  return (
    <ThemeProvider>
      <BrowserRouter>
        <AppDataProvider>
          <TimerProvider>
            <Layout>
              <Pages />
            </Layout>
          </TimerProvider>
        </AppDataProvider>
        </BrowserRouter>
    </ThemeProvider>
  )
}
