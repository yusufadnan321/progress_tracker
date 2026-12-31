// App frame: sidebar navigation on the left (a slide-out menu on small
// screens), the timer bar on top, and the current page on the right.
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import {
  LayoutDashboard, CalendarDays, Timer, Table2, Tags, Settings, Sun, Moon, Laptop, Menu, X, Clock,
} from 'lucide-react'
import TimerBar from './TimerBar'
import { useTheme } from '../hooks/useTheme'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/timer', label: 'Timer', icon: Timer },
  { to: '/table', label: 'Table', icon: Table2 },
  { to: '/categories', label: 'Categories', icon: Tags },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const THEME_INFO = {
  light: { icon: Sun, label: 'Light' },
  dark: { icon: Moon, label: 'Dark' },
  system: { icon: Laptop, label: 'System' },
}

// theme + cycleTheme come from Layout, so both sidebars (desktop + mobile)
// share ONE theme state.
function Sidebar({ onNavigate, theme, cycleTheme }) {
  const ThemeIcon = THEME_INFO[theme].icon

  return (
    <nav className="flex h-full flex-col gap-1 p-4" aria-label="Main navigation">
      <div className="mb-6 flex items-center gap-2 px-2">
        <div className="rounded-xl bg-indigo-600 p-2 text-white shadow-sm"><Clock size={18} /></div>
        <span className="font-bold tracking-tight">Work Progress</span>
      </div>

      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-indigo-500 ${
              isActive
                ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`
          }
        >
          <Icon size={18} /> {label}
        </NavLink>
      ))}

      <div className="mt-auto">
        <button
          className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-slate-400 dark:hover:bg-slate-800"
          onClick={cycleTheme}
          aria-label={`Theme: ${THEME_INFO[theme].label}. Click to change.`}
        >
          <ThemeIcon size={18} /> Theme: {THEME_INFO[theme].label}
        </button>
        <p className="mt-3 px-3 text-[11px] leading-snug text-slate-400">
          Your data is stored only on this device.
        </p>
      </div>
    </nav>
  )
}

export default function Layout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const { theme, cycleTheme } = useTheme()
  const location = useLocation()
  const current = NAV_ITEMS.find((i) => (i.to === '/' ? location.pathname === '/' : location.pathname.startsWith(i.to)))

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 transition-colors dark:bg-slate-950 dark:text-slate-200">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 border-r border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
        <Sidebar theme={theme} cycleTheme={cycleTheme} />
      </aside>

      {/* Mobile slide-out menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="animate-fade-in absolute inset-0 bg-slate-900/50" onClick={() => setMenuOpen(false)} />
          <aside className="animate-pop-in absolute inset-y-0 left-0 w-64 bg-white shadow-xl dark:bg-slate-900">
            <button className="icon-btn absolute top-4 right-3" onClick={() => setMenuOpen(false)} aria-label="Close menu">
              <X size={18} />
            </button>
            <Sidebar theme={theme} cycleTheme={cycleTheme} onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        {/* Mobile top bar */}
        <header className="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-2 lg:hidden dark:border-slate-800 dark:bg-slate-900">
          <button className="icon-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <span className="font-semibold">{current?.label || 'Work Progress'}</span>
        </header>

        <TimerBar />

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  )
}
