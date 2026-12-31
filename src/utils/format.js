// Formatting helpers for hours and durations.

/** 1.5 -> "1h 30m", 2 -> "2h", 0.25 -> "15m" */
export function formatHours(hours) {
  const totalMinutes = Math.round((hours || 0) * 60)
  const sign = totalMinutes < 0 ? '-' : ''
  const abs = Math.abs(totalMinutes)
  const h = Math.floor(abs / 60)
  const m = abs % 60
  if (h === 0 && m === 0) return '0h'
  if (h === 0) return `${sign}${m}m`
  if (m === 0) return `${sign}${h}h`
  return `${sign}${h}h ${m}m`
}

/** Milliseconds -> "01:23:45" (for the live timer) */
export function formatClock(ms) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':')
}

/** Round to 2 decimals (avoids 0.30000000000000004 style numbers). */
export const round2 = (n) => Math.round((n || 0) * 100) / 100

/** "09:00" -> 540 (minutes since midnight) */
export function timeToMinutes(time) {
  if (!time) return null
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

/**
 * Hours between two "HH:mm" times. If end is before start, the work went past
 * midnight (e.g. 22:00 -> 02:00 = 4h); it is counted on the start day.
 */
export function hoursBetweenTimes(start, end) {
  const s = timeToMinutes(start)
  const e = timeToMinutes(end)
  if (s === null || e === null) return 0
  let diff = e - s
  if (diff <= 0) diff += 24 * 60
  return round2(diff / 60)
}
