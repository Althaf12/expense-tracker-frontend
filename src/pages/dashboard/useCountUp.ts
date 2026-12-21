import { useEffect, useRef, useState } from 'react'

/**
 * Counts from the last shown value up (or down) to `value`, easing out over `ms`.
 * With reduced motion it shows the value at once.
 */
export function useCountUp(value: number, ms = 700): number {
  // Start from 0 so the first figure counts up, unless motion is turned off
  const [shown, setShown] = useState(() =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? value : 0,
  )
  const fromRef = useRef(0)

  useEffect(() => {
    const from = fromRef.current
    fromRef.current = value
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce || !Number.isFinite(value) || from === value) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- shows the final value without animating
      setShown(value)
      return
    }
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      const eased = 1 - Math.pow(1 - t, 3)
      setShown(t === 1 ? value : from + (value - from) * eased)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, ms])

  return shown
}
