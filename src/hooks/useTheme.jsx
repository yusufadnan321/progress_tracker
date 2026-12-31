// Light / dark theme, shared through React context so the sidebar toggle and
// the Settings page always agree.
// The choice ('light' | 'dark' | 'system') is remembered in localStorage.
// 'system' follows the operating system setting and is the default.
// (index.html applies the theme before React loads to avoid a flash.)
import { createContext, useContext, useEffect, useState } from 'react'

const KEY = 'wpt-theme'
const ThemeContext = createContext(null)

function readTheme() {
  try {
    return localStorage.getItem(KEY) || 'system'
  } catch {
    return 'system'
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(readTheme)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches)
      document.documentElement.classList.toggle('dark', dark)
    }
    apply()
    try {
      localStorage.setItem(KEY, theme)
    } catch {
      /* storage might be blocked – the theme still works for this session */
    }
    // Follow OS changes while in 'system' mode
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])

  /** Cycles light -> dark -> system -> light ... */
  const cycleTheme = () => setTheme((t) => (t === 'light' ? 'dark' : t === 'dark' ? 'system' : 'light'))

  return <ThemeContext.Provider value={{ theme, setTheme, cycleTheme }}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>')
  return ctx
}
