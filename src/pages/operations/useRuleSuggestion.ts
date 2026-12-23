import { useEffect, useRef } from 'react'
import { matchCategoryRule } from '../../api'

/**
 * While the user types an expense name and has not chosen a category, asks the rules which category fits
 * (300 ms after the last key) and hands it to {@code apply}. A category the user picks is never replaced.
 */
export function useRuleSuggestion(
  userId: string | undefined,
  enabled: boolean,
  name: string,
  userPicked: boolean,
  apply: (categoryId: string) => void,
): void {
  const applyRef = useRef(apply)
  applyRef.current = apply
  useEffect(() => {
    if (!enabled || !userId || userPicked || name.trim().length < 3) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      matchCategoryRule(userId, name)
        .then((id) => {
          if (!cancelled && id != null) applyRef.current(String(id))
        })
        .catch(() => undefined)
    }, 300)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [userId, enabled, name, userPicked])
}
