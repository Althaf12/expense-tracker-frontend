/** The period the analytics page shows, the one it is compared with, and what must be loaded for both. */

export type View = 'month' | '3m' | '6m' | 'year' | 'custom'
export type CompareWith = 'previous' | 'lastYear'

export type Selection = {
  view: View
  /** Last month of the period, YYYY-MM (every view but custom) */
  at: string
  /** Custom range, YYYY-MM-DD */
  from: string
  to: string
  compareWith: CompareWith
}

export type Span = { start: string; end: string }

export type Period = Span & {
  label: string
  /** Today falls inside the period, before its last day */
  inProgress: boolean
  /** Last day that has happened: today while in progress, otherwise the end */
  until: string
  /** `until` is the matching day, so an unfinished month is compared with the same days of the other one */
  compare: Span & { until: string; label: string }
  /** Months for the month-by-month chart, YYYY-MM */
  months: string[]
  /** Everything the page needs in one request */
  load: Span
}

const MONTHS_IN: Record<Exclude<View, 'custom'>, number> = { month: 1, '3m': 3, '6m': 6, year: 12 }
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAY_MS = 86_400_000
export const MAX_CUSTOM_YEARS = 5
const MAX_CHART_MONTHS = 24

const pad = (n: number) => String(n).padStart(2, '0')
// Dates are plain calendar days, so the sums run in UTC where every day has 24 hours
const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10)

export const isDate = (v: string | null | undefined): v is string =>
  !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(toMs(v)) && fromMs(toMs(v)) === v
export const isMonth = (v: string | null | undefined): v is string => !!v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)

export const monthOf = (iso: string) => iso.slice(0, 7)
export const addDays = (iso: string, n: number) => fromMs(toMs(iso) + n * DAY_MS)
/** Days from a to b, both counted */
export const daysIn = (a: string, b: string) => Math.round((toMs(b) - toMs(a)) / DAY_MS) + 1
/** 0 is Monday */
export const weekday = (iso: string) => (new Date(toMs(iso)).getUTCDay() + 6) % 7

export function addMonthsTo(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const index = y * 12 + m - 1 + n
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`
}

export function lastDay(month: string): string {
  return addDays(`${addMonthsTo(month, 1)}-01`, -1)
}

/** The same day n months away, or that month's last day when it is shorter */
export function shiftMonths(iso: string, n: number): string {
  const month = addMonthsTo(monthOf(iso), n)
  const last = lastDay(month)
  const day = `${month}-${iso.slice(8)}`
  return day > last ? last : day
}

export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = []
  for (let m = from; m <= to; m = addMonthsTo(m, 1)) out.push(m)
  return out
}

export const monthName = (month: string) => `${LONG[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`
export const shortMonth = (month: string) => SHORT[Number(month.slice(5)) - 1]
export const dayName = (iso: string) => `${Number(iso.slice(8))} ${shortMonth(monthOf(iso))}`

export function spanName(start: string, end: string): string {
  const a = monthOf(start)
  const b = monthOf(end)
  const wholeMonths = start.endsWith('-01') && end === lastDay(b)
  if (wholeMonths && a === b) return monthName(a)
  if (wholeMonths && a.slice(0, 4) === b.slice(0, 4)) {
    return a.endsWith('-01') && b.endsWith('-12') ? a.slice(0, 4) : `${shortMonth(a)} – ${shortMonth(b)} ${b.slice(0, 4)}`
  }
  if (wholeMonths) return `${shortMonth(a)} ${a.slice(0, 4)} – ${shortMonth(b)} ${b.slice(0, 4)}`
  if (start === end) return `${dayName(end)} ${end.slice(0, 4)}`
  if (a === b) return `${Number(start.slice(8))} – ${dayName(end)} ${end.slice(0, 4)}`
  if (start.slice(0, 4) === end.slice(0, 4)) return `${dayName(start)} – ${dayName(end)} ${end.slice(0, 4)}`
  return `${dayName(start)} ${start.slice(0, 4)} – ${dayName(end)} ${end.slice(0, 4)}`
}

/** The furthest month the arrows can reach: this month, or December for whole years. */
export const latestAt = (view: View, today: string) => (view === 'year' ? `${today.slice(0, 4)}-12` : monthOf(today))

export function step(s: Selection, direction: -1 | 1, today: string): Selection {
  if (s.view === 'custom') return s
  const at = addMonthsTo(s.at, direction * MONTHS_IN[s.view])
  const latest = latestAt(s.view, today)
  return { ...s, at: at > latest ? latest : at }
}

export function resolvePeriod(s: Selection, today: string): Period {
  const custom = s.view === 'custom'
  const count = s.view === 'custom' ? 0 : MONTHS_IN[s.view]
  const start = custom ? s.from : `${addMonthsTo(s.at, 1 - count)}-01`
  const end = custom ? s.to : lastDay(s.at)
  const inProgress = today >= start && today < end
  const until = inProgress ? today : end

  let cStart: string
  let cEnd: string
  let cUntil: string
  if (custom && s.compareWith === 'previous') {
    const length = daysIn(start, end)
    cStart = addDays(start, -length)
    cEnd = addDays(start, -1)
    cUntil = inProgress ? addDays(cStart, daysIn(start, until) - 1) : cEnd
  } else {
    const back = s.compareWith === 'lastYear' || custom ? 12 : count
    cStart = shiftMonths(start, -back)
    cEnd = custom ? shiftMonths(end, -back) : lastDay(addMonthsTo(s.at, -back))
    cUntil = inProgress ? shiftMonths(until, -back) : cEnd
  }

  const lastMonth = monthOf(end)
  const atLeast = s.view === 'year' ? 12 : 6
  let firstMonth = addMonthsTo(lastMonth, 1 - atLeast)
  if (monthOf(start) < firstMonth) firstMonth = monthOf(start)
  const months = monthsBetween(firstMonth, lastMonth).slice(-MAX_CHART_MONTHS)

  const loadStart = [cStart, start, `${months[0]}-01`].sort()[0]
  return {
    start,
    end,
    until,
    inProgress,
    label: spanName(start, end),
    compare: { start: cStart, end: cEnd, until: cUntil, label: spanName(cStart, inProgress ? cUntil : cEnd) },
    months,
    // Whole months at the end too, so the last bar of the month chart is complete
    load: { start: loadStart, end: lastDay(lastMonth) },
  }
}
