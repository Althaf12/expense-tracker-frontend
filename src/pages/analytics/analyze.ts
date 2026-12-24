/** Everything the analytics page shows, worked out from the loaded rows. No dates of "now" in here: the period has them. */
import type { AnalyticsRecords, SpentRow } from '../../types/app'
import { addDays, addMonthsTo, dayName, daysIn, lastDay, monthOf, shiftMonths, shortMonth, weekday, type Period } from './period'

const cents = (n: number) => Math.round(n * 100) / 100
const total = (rows: { amount: number }[]) => cents(rows.reduce((sum, r) => sum + r.amount, 0))
const within = <T extends { date: string }>(rows: T[], start: string, end: string) => rows.filter((r) => r.date >= start && r.date <= end)

/** Change in percent, or null when there is nothing to compare with */
export const change = (now: number, before: number): number | null => (before > 0 ? ((now - before) / before) * 100 : null)

export type Ranked = { name: string; total: number; before: number; change: number | null; count: number; share: number }
export type Merchant = { name: string; total: number; count: number }
export type Bucket = { key: string; tick: string; title: string; total: number }
export type MonthRow = { month: string; income: number; spent: number; inPeriod: boolean }
export type Finding =
  | { kind: 'up' | 'down'; category: string; percent: number; now: number; before: number }
  | { kind: 'new'; category: string; now: number }
  | { kind: 'overspent'; amount: number }
  | { kind: 'merchant'; name: string; count: number; total: number }
  | { kind: 'single'; name: string; amount: number; share: number }
  | { kind: 'weekday'; day: number; average: number; others: number }
  | { kind: 'quiet'; days: number; of: number }

export type Analysis = {
  spent: number
  spentBefore: number
  /** Against the same days of the other period */
  spentChange: number | null
  income: number
  incomeBefore: number
  left: number
  savedPercent: number | null
  perDay: number
  perDayBefore: number
  /** The whole month's likely total, while it is still running */
  expected: number | null
  count: number
  /** Share of all spending, when one category is chosen */
  shareOfAll: number | null
  categories: Ranked[]
  merchants: Merchant[]
  /** The largest expense from each place, so twelve rents do not fill the list */
  biggest: SpentRow[]
  sources: { name: string; total: number }[]
  /** Running totals by day; `now` stops at the last day that has happened */
  pace: { now: number[]; before: number[]; days: string[]; daysBefore: string[] }
  buckets: Bucket[]
  bucketUnit: 'day' | 'week' | 'month'
  weekdays: { average: number; total: number }[]
  byDay: Map<string, SpentRow[]>
  months: MonthRow[]
  findings: Finding[]
}

function running(rows: SpentRow[], start: string, end: string): { totals: number[]; days: string[] } {
  const perDay = new Map<string, number>()
  for (const r of rows) perDay.set(r.date, (perDay.get(r.date) ?? 0) + r.amount)
  const totals: number[] = []
  const days: string[] = []
  let sum = 0
  for (let d = start; d <= end; d = addDays(d, 1)) {
    sum += perDay.get(d) ?? 0
    totals.push(cents(sum))
    days.push(d)
  }
  return { totals, days }
}

function rankCategories(now: SpentRow[], nowSoFar: SpentRow[], before: SpentRow[]): Ranked[] {
  const all = total(now)
  const names = new Set([...now, ...before].map((r) => r.category))
  return [...names]
    .map((name) => {
      const mine = now.filter((r) => r.category === name)
      const sum = total(mine)
      const previous = total(before.filter((r) => r.category === name))
      return {
        name,
        total: sum,
        before: previous,
        change: change(total(nowSoFar.filter((r) => r.category === name)), previous),
        count: mine.length,
        share: all > 0 ? (sum / all) * 100 : 0,
      }
    })
    .filter((c) => c.total > 0 || c.before > 0)
    .sort((a, b) => b.total - a.total || b.before - a.before)
}

const placeKey = (r: SpentRow) => r.merchant ?? r.name.trim().toUpperCase()

function rankMerchants(rows: SpentRow[]): Merchant[] {
  const groups = new Map<string, SpentRow[]>()
  for (const r of rows) {
    const key = placeKey(r)
    if (!key) continue
    const group = groups.get(key)
    if (group) group.push(r)
    else groups.set(key, [r])
  }
  return [...groups.entries()]
    .map(([key, list]) => {
      // The person's own wording when it is always the same and not a bank's text, otherwise the shared merchant word
      const first = list[0].name.trim()
      const same = !(list[0].merchant && /\d|@/.test(first)) && list.every((r) => r.name.trim().toLowerCase() === first.toLowerCase())
      return { name: same ? first : key.charAt(0) + key.slice(1).toLowerCase(), total: total(list), count: list.length }
    })
    .filter((m) => m.total > 0)
    .sort((a, b) => b.total - a.total)
}

function biggestOf(rows: SpentRow[]): SpentRow[] {
  const seen = new Set<string>()
  return rows
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date))
    .filter((r) => {
      const key = placeKey(r)
      return !seen.has(key) && !!seen.add(key)
    })
    .slice(0, 5)
}

function bucketsOf(rows: SpentRow[], period: Period): { buckets: Bucket[]; unit: 'day' | 'week' | 'month' } {
  const length = daysIn(period.start, period.end)
  const unit = length <= 31 ? 'day' : length <= 100 ? 'week' : 'month'
  const buckets: Bucket[] = []
  let from = period.start
  while (from <= period.end) {
    let to = from
    if (unit === 'week') to = addDays(from, 6 - weekday(from))
    if (unit === 'month') to = lastDay(monthOf(from))
    if (to > period.end) to = period.end
    buckets.push({
      key: from,
      tick: unit === 'day' ? String(Number(from.slice(8))) : unit === 'week' ? dayName(from) : shortMonth(monthOf(from)),
      title: unit === 'day' ? dayName(from) : unit === 'week' ? `${dayName(from)} – ${dayName(to)}` : `${shortMonth(monthOf(from))} ${from.slice(0, 4)}`,
      total: total(within(rows, from, to)),
    })
    from = addDays(to, 1)
  }
  return { buckets, unit }
}

/**
 * What is spent so far plus what the rest of the month usually costs: the average of what was spent after
 * this day in up to three earlier months. A simple daily pace would count rent paid on the 1st thirty times.
 */
function expectedTotal(rows: SpentRow[], spent: number, period: Period): number | null {
  if (!period.inProgress || monthOf(period.start) !== monthOf(period.end) || !period.start.endsWith('-01') || period.end !== lastDay(monthOf(period.end))) return null
  const rests: number[] = []
  for (let back = 1; back <= 3; back++) {
    const month = addMonthsTo(monthOf(period.start), -back)
    const theirs = within(rows, `${month}-01`, lastDay(month))
    if (theirs.length === 0) continue
    rests.push(total(theirs.filter((r) => r.date > shiftMonths(period.until, -back))))
  }
  if (rests.length === 0) return null
  // Expenses already entered for later this month are part of the rest, not on top of it
  const later = total(within(rows, addDays(period.until, 1), period.end))
  const usual = rests.reduce((a, b) => a + b, 0) / rests.length
  return cents(spent - later + Math.max(later, usual))
}

function findings(a: Omit<Analysis, 'findings'>, period: Period, filtered: boolean): Finding[] {
  const out: Finding[] = []
  if (!filtered && !period.inProgress && a.income > 0 && a.left < 0) out.push({ kind: 'overspent', amount: -a.left })
  if (!filtered) {
    // Worth a mention: a fifth more or less, and at least a twentieth of all spending then
    const moved = a.categories
      .filter((c) => c.change != null && Math.abs(c.change) >= 20)
      .map((c) => ({ c, by: (c.before * (c.change as number)) / 100 }))
      .filter((m) => Math.abs(m.by) >= a.spentBefore * 0.05)
      .sort((x, y) => Math.abs(y.by) - Math.abs(x.by))
    const up = moved.find((m) => m.by > 0)
    const down = moved.find((m) => m.by < 0)
    for (const m of [up, down]) {
      if (m) out.push({ kind: m.by > 0 ? 'up' : 'down', category: m.c.name, percent: Math.abs(m.c.change as number), now: cents(m.c.before + m.by), before: m.c.before })
    }
    const fresh = a.spentBefore > 0 ? a.categories.find((c) => c.before === 0 && c.share >= 5) : undefined
    if (fresh) out.push({ kind: 'new', category: fresh.name, now: fresh.total })
  }
  const top = a.biggest[0]
  if (top && a.count > 3 && top.amount >= a.spent * 0.25) out.push({ kind: 'single', name: top.name, amount: top.amount, share: (top.amount / a.spent) * 100 })
  const regular = a.merchants.reduce<Merchant | null>((most, m) => (m.count >= 3 && m.count > (most?.count ?? 0) ? m : most), null)
  if (regular) out.push({ kind: 'merchant', name: regular.name, count: regular.count, total: regular.total })
  const elapsed = daysIn(period.start, period.until)
  if (elapsed >= 28 && a.count >= 10) {
    const day = a.weekdays.reduce((best, w, i) => (w.average > a.weekdays[best].average ? i : best), 0)
    const others = a.weekdays.filter((_, i) => i !== day).reduce((s, w) => s + w.average, 0) / 6
    if (others > 0 && a.weekdays[day].average >= others * 1.5) out.push({ kind: 'weekday', day, average: a.weekdays[day].average, others: cents(others) })
  }
  if (elapsed >= 7 && a.count > 0) {
    let quiet = 0
    for (let d = period.start; d <= period.until; d = addDays(d, 1)) if (!a.byDay.has(d)) quiet++
    if (quiet > 0) out.push({ kind: 'quiet', days: quiet, of: elapsed })
  }
  return out.slice(0, 5)
}

export function analyze(records: AnalyticsRecords, period: Period, category: string | null): Analysis {
  const all = records.expenses
  const rows = category ? all.filter((r) => r.category === category) : all
  // With "previous month" income, a salary received in April pays for May
  const shift = records.incomeMonthPreference === 'P' ? 1 : 0
  const incomes = records.incomes.map((i) => ({ ...i, date: shift ? shiftMonths(i.date, shift) : i.date }))

  const now = within(rows, period.start, period.end)
  const soFar = within(now, period.start, period.until)
  const before = within(rows, period.compare.start, period.compare.until)
  const spent = total(now)
  const spentSoFar = total(soFar)
  const spentBefore = total(before)
  const elapsed = Math.max(1, daysIn(period.start, period.until))

  const incomeRows = within(incomes, period.start, period.end)
  const income = total(incomeRows)
  // Last month's income is complete before the month starts, so it compares with the whole other period
  const incomeBefore = total(within(incomes, period.compare.start, shift ? period.compare.end : period.compare.until))

  const spentAll = total(within(all, period.start, period.end))
  const paceNow = running(now, period.start, period.until)
  const paceBefore = running(within(rows, period.compare.start, period.compare.end), period.compare.start, period.compare.end)
  const { buckets, unit } = bucketsOf(now, period)

  const byDay = new Map<string, SpentRow[]>()
  for (const r of now) {
    const list = byDay.get(r.date)
    if (list) list.push(r)
    else byDay.set(r.date, [r])
  }

  const weekdays = Array.from({ length: 7 }, () => ({ average: 0, total: 0, days: 0 }))
  for (let d = period.start; d <= period.until; d = addDays(d, 1)) weekdays[weekday(d)].days++
  for (const r of soFar) weekdays[weekday(r.date)].total += r.amount
  for (const w of weekdays) w.average = w.days > 0 ? cents(w.total / w.days) : 0

  const sources = new Map<string, number>()
  for (const i of incomeRows) sources.set(i.source || 'Other', (sources.get(i.source || 'Other') ?? 0) + i.amount)

  const result: Omit<Analysis, 'findings'> = {
    spent,
    spentBefore,
    spentChange: change(spentSoFar, spentBefore),
    income,
    incomeBefore,
    left: cents(income - spent),
    savedPercent: income > 0 ? ((income - spent) / income) * 100 : null,
    perDay: cents(spentSoFar / elapsed),
    perDayBefore: cents(spentBefore / daysIn(period.compare.start, period.compare.until)),
    expected: expectedTotal(rows, spent, period),
    count: now.length,
    shareOfAll: category && spentAll > 0 ? (spent / spentAll) * 100 : null,
    categories: rankCategories(within(all, period.start, period.end), within(all, period.start, period.until), within(all, period.compare.start, period.compare.until)),
    merchants: rankMerchants(now),
    biggest: biggestOf(now),
    sources: [...sources.entries()].map(([name, sum]) => ({ name, total: cents(sum) })).sort((a, b) => b.total - a.total),
    pace: { now: paceNow.totals, days: paceNow.days, before: paceBefore.totals, daysBefore: paceBefore.days },
    buckets,
    bucketUnit: unit,
    weekdays: weekdays.map(({ average, total: sum }) => ({ average, total: cents(sum) })),
    byDay,
    months: period.months.map((month) => ({
      month,
      income: total(incomes.filter((i) => monthOf(i.date) === month)),
      spent: total(rows.filter((r) => monthOf(r.date) === month)),
      inPeriod: month >= monthOf(period.start) && month <= monthOf(period.end),
    })),
  }
  return { ...result, findings: findings(result, period, category != null) }
}

/** Round axis values from zero to at least max: 0, 5,000, 10,000 … */
export function axisTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return [0, 1]
  const rough = max / count
  const power = 10 ** Math.floor(Math.log10(rough))
  const unit = [1, 2, 2.5, 5, 10].find((u) => u * power >= rough) ?? 10
  const size = unit * power
  return Array.from({ length: Math.ceil(max / size - 1e-9) + 1 }, (_, i) => cents(i * size))
}

/** 1,250 → 1.3K; rupees use lakh and crore */
export function compactNumber(n: number, indian: boolean): string {
  const steps: [number, string][] = indian ? [[1e7, 'Cr'], [1e5, 'L'], [1e3, 'K']] : [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']]
  const abs = Math.abs(n)
  for (const [size, suffix] of steps) {
    if (abs >= size) return `${Number((n / size).toFixed(abs / size < 100 ? 1 : 0))}${suffix}`
  }
  return String(Math.round(n))
}

/** Five strengths for the calendar, by rank, so one rent payment does not make every other day look empty. */
export function dayLevels(totals: Map<string, number>): Map<string, number> {
  const sorted = [...totals.values()].filter((v) => v > 0).sort((a, b) => a - b)
  return new Map([...totals].map(([day, v]) => [day, v > 0 ? Math.max(1, Math.ceil(((sorted.lastIndexOf(v) + 1) / sorted.length) * 5)) : 0]))
}
