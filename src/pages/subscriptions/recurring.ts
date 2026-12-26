/** Words and sums for recurring expenses, shared by the Subscriptions and Next month estimates pages. */
import type { RecurringItem, RecurringType } from '../../types/app'
import { MONTHS, WEEKDAYS } from '../features/useSignedIn'

export const TYPES: { value: RecurringType; label: string }[] = [
  { value: 'RENT', label: 'Rent' },
  { value: 'EMI', label: 'EMI' },
  { value: 'SIP', label: 'SIP' },
  { value: 'SUBSCRIPTION', label: 'Subscription' },
  { value: 'OTHER', label: 'Other' },
]

export const typeLabel = (type: RecurringType | undefined): string => TYPES.find((t) => t.value === type)?.label ?? 'Other'

const ordinal = (n: number): string => {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}

export function describeSchedule(r: Pick<RecurringItem, 'frequency' | 'dayOfMonth' | 'dayOfWeek' | 'monthOfYear'>): string {
  if (r.frequency === 'WEEKLY') return `Every ${WEEKDAYS[(r.dayOfWeek ?? 1) - 1]}`
  if (r.frequency === 'YEARLY') return `Every year on ${r.dayOfMonth} ${MONTHS[(r.monthOfYear ?? 1) - 1]}`
  return `Monthly on the ${ordinal(r.dayOfMonth ?? 1)}`
}

/** "38 EMIs left", or null for anything that is not an EMI with a known number. */
export function emisLeft(r: Pick<RecurringItem, 'type' | 'paymentsLeft'>): string | null {
  if (r.type !== 'EMI' || r.paymentsLeft == null) return null
  if (r.paymentsLeft === 0) return 'All EMIs paid'
  return `${r.paymentsLeft} ${r.paymentsLeft === 1 ? 'EMI' : 'EMIs'} left`
}

export const sameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()

/** What a recurring expense will add next month; a weekly one counts once for each time it falls due. */
export type ComingItem = { item: RecurringItem; times: number; total: number }

export function comingNextMonth(items: RecurringItem[]): ComingItem[] {
  return items.flatMap((item) => {
    const times = item.active ? (item.nextMonthDates?.length ?? 0) : 0
    return times === 0 ? [] : [{ item, times, total: Math.round(Number(item.amount) * times * 100) / 100 }]
  })
}
