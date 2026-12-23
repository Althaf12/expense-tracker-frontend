import type { Expense } from '../../types/app'

const toNumber = (value: unknown): number | null => {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN
  return Number.isFinite(n) ? n : null
}

/**
 * "Total (all pages)": the list response's own total, which covers every row the current
 * dates and filters match, net of completed refunds. Null when the response has none (guests).
 */
export function listTotal(response: { totalAmount?: number }): number | null {
  return typeof response.totalAmount === 'number' ? response.totalAmount : null
}

/** What an expense costs after its completed refunds and cashback; the amount when there are none. */
export function netAmount(expense: Expense): number {
  return toNumber(expense.netExpenseAmount) ?? toNumber(expense.amount ?? expense.expenseAmount) ?? 0
}
