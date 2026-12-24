import type { AnalyticsRecords, IncomeMonth } from '../types/app'
import { authFetch } from '../auth'
import { guestStore } from '../utils/guestStore'
import { netAmount } from '../pages/operations/expenseTotals'

const NOISE = new Set(['UPI', 'POS', 'NEFT', 'IMPS', 'ACH', 'RTGS', 'ATM', 'NWD', 'BIL', 'ONL', 'INB', 'MB', 'IB', 'TO', 'FROM', 'DR', 'CR', 'PAY', 'PAYMENT', 'REF', 'TXN'])

/** The merchant word in an expense name, as the server's MerchantKeys finds it */
export function merchantKey(name: string): string | undefined {
  return name.toUpperCase().split(/[^A-Z]+/).find((word) => word.length >= 3 && !NOISE.has(word))
}

function guestRecords(start: string, end: string): AnalyticsRecords {
  const preference: IncomeMonth = guestStore.getPreferences().incomeMonth
  // Income received the month before pays for the first month
  const [y, m] = start.split('-').map(Number)
  const incomeStart = preference === 'P' ? (m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`) : start
  return {
    incomeMonthPreference: preference,
    truncated: false,
    expenses: guestStore
      .getExpenses()
      .map((e) => {
        const name = e.expenseName ?? ''
        return {
          id: e.expensesId ?? e.expenseId ?? '',
          date: (e.expenseDate ?? '').slice(0, 10),
          name,
          merchant: merchantKey(name),
          category: e.expenseCategoryName || 'Uncategorized',
          amount: netAmount(e),
        }
      })
      .filter((e) => e.date >= start && e.date <= end)
      .sort((a, b) => b.date.localeCompare(a.date)),
    incomes: guestStore
      .getIncomes()
      .map((i) => ({ date: (i.receivedDate ?? '').slice(0, 10), source: i.source ?? '', amount: Number(i.amount) || 0 }))
      .filter((i) => i.date >= incomeStart && i.date <= end),
  }
}

/** Every expense and income the analytics page needs, from start to end (YYYY-MM-DD). */
export async function fetchAnalyticsRecords(userId: string, start: string, end: string): Promise<AnalyticsRecords> {
  if (guestStore.isGuestUser(userId)) return guestRecords(start, end)
  return (await authFetch(`/analytics/records?start=${start}&end=${end}`, { method: 'GET' })) as AnalyticsRecords
}
