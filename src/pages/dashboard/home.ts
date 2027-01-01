/** The sums behind the home page. Days are YYYY-MM-DD; "today" always comes in from outside. */
import type { Balances, ExpectedIncome, RecurringItem, SpentRow, UserExpense } from '../../types/app'
import { addDays, dayName, daysIn, monthOf, weekday } from '../analytics/period'
import { WEEKDAYS } from '../features/useSignedIn'

const cents = (n: number) => Math.round(n * 100) / 100
const key = (name: string) => name.trim().toLowerCase()

export type Upcoming = { id: string; ruleId: number; name: string; date: string; amount: number; category: string | null }

/** What recurring expenses will still add by `end`. The server's next date already skips what was posted today. */
export function upcoming(items: RecurringItem[], end: string): Upcoming[] {
  const out: Upcoming[] = []
  for (const r of items) {
    if (!r.active || !r.nextDate) continue
    // Monthly and yearly ones fall due once in what is left of a month
    for (let d = r.nextDate; d <= end && (!r.endDate || d <= r.endDate); d = addDays(d, 7)) {
      out.push({ id: `${r.id}:${d}`, ruleId: r.id, name: r.name, date: d, amount: Number(r.amount), category: r.categoryName })
      if (r.frequency !== 'WEEKLY') break
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name))
}

/** The recurring expense due today that is this same plan, so that paying the plan does not leave it to be added again. */
export const dueAs = (plan: UserExpense, items: RecurringItem[], today: string) =>
  upcoming(items, today).find((u) => u.date === today && key(u.name) === key(plan.userExpenseName) && u.amount === Number(plan.amount))

export const isPaid = (plan: UserExpense) => plan.paid === 'Y'

/** The planned categories with only what is not paid yet; a category with nothing left drops out. */
export function unpaidGroups<G extends { expenses: UserExpense[] }>(groups: G[]): G[] {
  return groups.map((g) => ({ ...g, expenses: g.expenses.filter((p) => !isPaid(p)) })).filter((g) => g.expenses.length > 0)
}

/** Unpaid plans plus what will add itself. Something that is both is counted as the plan only. */
export function stillToPay(plans: UserExpense[], coming: Upcoming[]): { total: number; coming: Upcoming[] } {
  const unpaid = plans.filter((p) => !isPaid(p))
  const planned = new Set(unpaid.map((p) => key(p.userExpenseName)))
  const extra = coming.filter((u) => !planned.has(key(u.name)))
  return { total: cents([...unpaid, ...extra].reduce((sum, x) => sum + (Number(x.amount) || 0), 0)), coming: extra }
}

/** An even share of what is left for today and each day after it; null when nothing is left. */
export function safePerDay(left: number, today: string, end: string): { amount: number; days: number } | null {
  if (!(left > 0)) return null
  const days = Math.max(1, daysIn(today, end))
  return { amount: Math.floor(left / days), days }
}

export type AfterSalary = {
  bank: number
  /** Income of this month that is still to come, and its total */
  coming: ExpectedIncome[]
  comingTotal: number
  /** Income of this month that is in already and kept for the next one */
  received: number
  bankAfter: number
  /** What this month takes beyond its own money, of which `overToPay` is not paid yet */
  over: number
  overToPay: number
  leftOver: number
  /** What the next month starts with, once this one is paid for */
  next: number
  /** True when a salary counts for the month after it */
  keepsForNext: boolean
}

/** The balance once this month's salary is in; null when no salary is expected or kept. */
export function afterSalary({ bank, budget, held, expected }: Balances, due: number, keepsForNext: boolean): AfterSalary | null {
  const sum = (list: ExpectedIncome[]) => list.reduce((s, e) => s + e.amount, 0)
  const comingTotal = cents(sum(expected))
  if (comingTotal === 0 && held === 0) return null
  // What is entered with a later date is in `held` or in the budget already
  const entered = sum(expected.filter((e) => e.entered))
  const next = cents(budget - due + held + comingTotal - entered)
  const own = keepsForNext ? cents(budget - due) : next
  const over = Math.max(0, -own)
  return {
    bank, coming: expected, comingTotal, keepsForNext, next, over,
    received: keepsForNext ? cents(held - entered) : 0,
    bankAfter: cents(bank + comingTotal),
    overToPay: Math.min(over, due),
    leftOver: Math.max(0, own),
  }
}

export function byDay(rows: SpentRow[]): { date: string; total: number; rows: SpentRow[] }[] {
  const days = new Map<string, SpentRow[]>()
  for (const r of rows) {
    const list = days.get(r.date)
    if (list) list.push(r)
    else days.set(r.date, [r])
  }
  return [...days].map(([date, list]) => ({ date, rows: list, total: cents(list.reduce((s, r) => s + r.amount, 0)) }))
}

export function dayTitle(date: string, today: string): string {
  if (date === today) return 'Today'
  if (date === addDays(today, -1)) return 'Yesterday'
  return `${WEEKDAYS[weekday(date)]}, ${dayName(date)}`
}

/** Every word has to be in the name, category, amount or day ("swiggy", "1,250", "23 dec"). */
export function find(rows: SpentRow[], query: string): SpentRow[] {
  const words = query.toLowerCase().replace(/(\d),(?=\d)/g, '$1').split(/\s+/).filter(Boolean)
  if (words.length === 0) return rows
  return rows.filter((r) => {
    const text = `${r.name} ${r.category} ${r.amount.toFixed(2)} ${dayName(r.date)} ${r.date}`.toLowerCase()
    return words.every((w) => text.includes(w))
  })
}

/** Plans whose paid mark dates from an earlier month: nobody has started this month's list yet. */
export function paidEarlier(plans: UserExpense[], today: string): UserExpense[] {
  const month = monthOf(today)
  return plans.filter((p) => isPaid(p) && !!p.lastUpdateTmstp && monthOf(p.lastUpdateTmstp) < month)
}
