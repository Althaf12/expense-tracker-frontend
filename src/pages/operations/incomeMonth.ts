import { monthOf } from '../analytics/period'

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

type Received = { month: string; year: string; receivedDate: string }

/** The same day in another month: 29 December becomes 29 January, and the 31st becomes the last day of a shorter month. */
export function sameDayIn(date: string, month: string, year: string): string {
  const index = MONTH_NAMES.indexOf(month)
  const last = new Date(Number(year), index + 1, 0).getDate()
  const day = Math.min(Number(date.slice(8, 10)) || 1, last)
  return `${year}-${String(index + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** An estimate left in an earlier month opens in this month, because earlier ones can't be chosen or saved. */
export function notBefore(today: string, form: Received): Received {
  const own = `${form.year}-${String(MONTH_NAMES.indexOf(form.month) + 1).padStart(2, '0')}`
  if (own >= monthOf(today)) return form
  const year = today.slice(0, 4)
  const month = MONTH_NAMES[Number(today.slice(5, 7)) - 1]
  return { month, year, receivedDate: sameDayIn(form.receivedDate, month, year) }
}
