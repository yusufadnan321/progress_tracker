import { useEffect, useState } from 'react'

/**
 * Returns the current time (ms) and re-renders every `intervalMs`.
 * Pass `active = false` to stop ticking (saves battery when nothing runs).
 */
export function useNow(intervalMs = 1000, active = true) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs, active])
  return now
}
