// Thin bar shown at the top of every page while a timer is running or paused.
import { Link } from 'react-router'
import { Pause, Play, Square } from 'lucide-react'
import { useTimer, elapsedMs } from '../hooks/useTimer'
import { useAppData } from '../hooks/useAppData'
import { useNow } from '../hooks/useNow'
import { formatClock } from '../utils/format'
import { CategoryDot } from './CategoryDot'

export default function TimerBar() {
  const { timer, pause, resume, stop } = useTimer()
  const { categoryById } = useAppData()
  const now = useNow(1000, Boolean(timer?.runningSince))

  if (!timer) return null
  const category = categoryById[timer.categoryId]
  const running = Boolean(timer.runningSince)

  return (
    <div
      className="animate-fade-in sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/85 px-4 py-2 backdrop-blur dark:border-slate-800 dark:bg-slate-900/85"
      role="status"
      aria-label="Running timer"
    >
      <span className="relative flex h-2.5 w-2.5">
        {running && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />}
        <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${running ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      </span>
      <Link to="/timer" className="flex min-w-0 flex-1 items-center gap-2 text-sm hover:underline">
        <CategoryDot color={category?.color} />
        <span className="truncate font-medium">{category?.name || 'Timer'}</span>
        {timer.title && <span className="hidden truncate text-slate-500 sm:inline">· {timer.title}</span>}
        {!running && <span className="text-xs font-medium text-amber-600 dark:text-amber-400">Paused</span>}
      </Link>
      <span className="font-mono text-sm font-semibold tabular-nums">{formatClock(elapsedMs(timer, now))}</span>
      {running ? (
        <button className="icon-btn" onClick={pause} aria-label="Pause timer"><Pause size={16} /></button>
      ) : (
        <button className="icon-btn" onClick={resume} aria-label="Resume timer"><Play size={16} /></button>
      )}
      <button className="icon-btn hover:text-rose-600" onClick={stop} aria-label="Stop timer and save"><Square size={16} /></button>
    </div>
  )
}
