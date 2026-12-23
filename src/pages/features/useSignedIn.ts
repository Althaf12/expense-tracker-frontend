import { useAppDataContext } from '../../context/AppDataContext'
import { guestStore } from '../../utils/guestStore'

/** The signed-in user's id, and whether this is a guest session. */
export function useSignedIn(): { userId: string; isGuest: boolean } {
  const { session } = useAppDataContext()
  const userId = session?.userId ?? ''
  return { userId, isGuest: !userId || guestStore.isGuestUser(userId) }
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** Today as YYYY-MM-DD in local time. */
export function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** "23 Dec 2026" from YYYY-MM-DD. */
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return `${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`
}
