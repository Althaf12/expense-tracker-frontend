/** Dates and words for warranties, shared by the Warranties page and an expense's own dialog. */
import { shortDate } from '../features/useSignedIn'

/** A warranty this close to its end is shown as ending soon. */
export const SOON_DAYS = 30

export const LENGTHS: { label: string; months: number }[] = [
  { label: '6 months', months: 6 },
  { label: '1 year', months: 12 },
  { label: '2 years', months: 24 },
  { label: '3 years', months: 36 },
]

const pad = (n: number): string => String(n).padStart(2, '0')

/** The same day some months later, or the month's last day when it is shorter. */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  const index = y * 12 + (m - 1) + months
  const year = Math.floor(index / 12)
  const month = (index % 12) + 1
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return `${year}-${pad(month)}-${pad(Math.min(d, last))}`
}

/** Whole days from one YYYY-MM-DD to another; negative when it has passed. */
export function daysBetween(from: string, to: string): number {
  const at = (iso: string) => {
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((at(to) - at(from)) / 86_400_000)
}

export type WarrantyState = 'ended' | 'soon' | 'active'

export function warrantyState(endDate: string, today: string): WarrantyState {
  const days = daysBetween(today, endDate)
  if (days < 0) return 'ended'
  return days <= SOON_DAYS ? 'soon' : 'active'
}

const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`

/** "12 days left", "5 months left", "1 year 9 months left", "Ends today" or "Ended 5 Oct 2026". */
export function timeLeft(endDate: string, today: string): string {
  const days = daysBetween(today, endDate)
  if (days < 0) return `Ended ${shortDate(endDate)}`
  if (days === 0) return 'Ends today'
  let months = 0
  while (addMonths(today, months + 1) <= endDate) months++
  if (months < 2) return `${count(days, 'day')} left`
  if (months < 12) return `${count(months, 'month')} left`
  const rest = months % 12
  return `${count(Math.floor(months / 12), 'year')}${rest ? ` ${count(rest, 'month')}` : ''} left`
}
