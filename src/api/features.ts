/**
 * Budgets, recurring expenses, category rules, tags, receipts, warranties, savings goals and insights.
 * These need an account: for guests every read returns an empty result without a network call,
 * and every write throws.
 */
import type {
  AttachmentKind,
  BudgetItem,
  BudgetMonth,
  CategoryRule,
  Goal,
  MonthInsights,
  Receipt,
  RecurringItem,
  RecurringList,
  RecurringRequest,
  TagSummary,
  Warranty,
  YearReview,
} from '../types/app'
import { guestStore } from '../utils/guestStore'
import { authFetch, refreshAuth, API_BASE_URL } from '../auth'

const isGuest = (userId: string | undefined | null): boolean => guestStore.isGuestUser(userId)

function guestRefused(): never {
  throw new Error('Sign in to use this.')
}

/**
 * The message the server sent with a failed request ("A budget must be more than zero"), or the fallback.
 * authFetch reports failures as "... failed: 400 {json}".
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : String(error ?? '')
  const brace = raw.indexOf('{')
  if (brace >= 0) {
    try {
      const parsed = JSON.parse(raw.slice(brace)) as { message?: unknown }
      if (typeof parsed.message === 'string' && parsed.message.trim()) return parsed.message
    } catch {
      /* not JSON */
    }
  }
  if (/failed:\s*404/.test(raw)) return 'That item no longer exists. Refresh the page.'
  return fallback
}

// ── Budgets ────────────────────────────────────────────────────────────────

export async function fetchBudgets(userId: string, year: number, month: number): Promise<BudgetMonth> {
  if (isGuest(userId)) return { year, month, items: [], totalLimit: 0, totalSpent: 0 }
  return (await authFetch(`/budgets?year=${year}&month=${month}`, { method: 'GET' })) as BudgetMonth
}

export async function setBudget(userId: string, categoryId: number, amount: number): Promise<BudgetItem> {
  if (isGuest(userId)) guestRefused()
  return (await authFetch(`/budgets/${categoryId}`, { method: 'PUT', body: { amount } })) as BudgetItem
}

export async function removeBudget(userId: string, categoryId: number): Promise<void> {
  if (isGuest(userId)) guestRefused()
  await authFetch(`/budgets/${categoryId}`, { method: 'DELETE' })
}

// ── Recurring expenses ─────────────────────────────────────────────────────

export async function fetchRecurring(userId: string): Promise<RecurringList> {
  if (isGuest(userId)) return { items: [], monthlyTotal: 0 }
  return (await authFetch('/recurring', { method: 'GET' })) as RecurringList
}

export async function createRecurring(userId: string, req: RecurringRequest): Promise<RecurringItem> {
  if (isGuest(userId)) guestRefused()
  return (await authFetch('/recurring', { method: 'POST', body: req })) as RecurringItem
}

export async function updateRecurring(userId: string, id: number, req: RecurringRequest): Promise<RecurringItem> {
  if (isGuest(userId)) guestRefused()
  return (await authFetch(`/recurring/${id}`, { method: 'PUT', body: req })) as RecurringItem
}

/** Adds today's occurrence to the expenses now, instead of at the end of the day. */
export async function payRecurring(userId: string, id: number): Promise<RecurringItem> {
  if (isGuest(userId)) guestRefused()
  return (await authFetch(`/recurring/${id}/pay`, { method: 'POST' })) as RecurringItem
}

export async function deleteRecurring(userId: string, id: number): Promise<void> {
  if (isGuest(userId)) guestRefused()
  await authFetch(`/recurring/${id}`, { method: 'DELETE' })
}

// ── Category rules ─────────────────────────────────────────────────────────

export async function fetchCategoryRules(userId: string): Promise<CategoryRule[]> {
  if (isGuest(userId)) return []
  return (await authFetch('/category-rules', { method: 'GET' })) as CategoryRule[]
}

export async function createCategoryRule(userId: string, keyword: string, categoryId: number): Promise<CategoryRule> {
  if (isGuest(userId)) guestRefused()
  return (await authFetch('/category-rules', { method: 'POST', body: { keyword, categoryId } })) as CategoryRule
}

export async function updateCategoryRule(userId: string, id: number, keyword: string, categoryId: number): Promise<CategoryRule> {
  if (isGuest(userId)) guestRefused()
  return (await authFetch(`/category-rules/${id}`, { method: 'PUT', body: { keyword, categoryId } })) as CategoryRule
}

export async function deleteCategoryRule(userId: string, id: number): Promise<void> {
  if (isGuest(userId)) guestRefused()
  await authFetch(`/category-rules/${id}`, { method: 'DELETE' })
}

/** The category a rule picks for this expense name, or null. */
export async function matchCategoryRule(userId: string, name: string): Promise<number | null> {
  if (isGuest(userId) || !name.trim()) return null
  const result = (await authFetch(`/category-rules/match?name=${encodeURIComponent(name)}`, { method: 'GET' })) as {
    categoryId: number | null
  } | null
  return result?.categoryId ?? null
}

// ── Tags ───────────────────────────────────────────────────────────────────

export async function fetchTags(userId: string): Promise<TagSummary[]> {
  if (isGuest(userId)) return []
  return (await authFetch('/tags', { method: 'GET' })) as TagSummary[]
}

// ── Receipts ───────────────────────────────────────────────────────────────

export async function fetchReceipts(userId: string, expenseId: number | string): Promise<Receipt[]> {
  if (isGuest(userId)) return []
  return (await authFetch(`/expenses/${expenseId}/receipts`, { method: 'GET' })) as Receipt[]
}

/** Uploads a photo (already compressed) or PDF. Retries once after refreshing an expired sign-in. */
export async function uploadReceipt(userId: string, expenseId: number | string, file: Blob, fileName: string, kind: AttachmentKind = 'RECEIPT'): Promise<Receipt> {
  if (isGuest(userId)) guestRefused()
  const send = () => {
    const form = new FormData()
    form.append('file', file, fileName)
    return fetch(`${API_BASE_URL}/expenses/${expenseId}/receipts?kind=${kind}`, { method: 'POST', body: form, credentials: 'include' })
  }
  let response = await send()
  if (response.status === 401 && (await refreshAuth()) !== 'error') response = await send()
  const text = await response.text()
  if (!response.ok) {
    if (response.status === 413) throw new Error('An attachment can be at most 1 MB')
    throw new Error(`failed: ${response.status} ${text}`)
  }
  return JSON.parse(text) as Receipt
}

/** The address a receipt is shown or downloaded from (sent with the sign-in cookie). */
export function receiptUrl(receiptId: number): string {
  return `${API_BASE_URL}/receipts/${receiptId}`
}

export async function deleteReceipt(userId: string, receiptId: number): Promise<void> {
  if (isGuest(userId)) guestRefused()
  await authFetch(`/receipts/${receiptId}`, { method: 'DELETE' })
}

// ── Warranties ─────────────────────────────────────────────────────────────

export type WarrantyInput = { product: string; endDate: string }

/** Every warranty, the soonest to end first. */
export async function fetchWarranties(userId: string): Promise<Warranty[]> {
  if (isGuest(userId)) return []
  return (await authFetch('/warranties', { method: 'GET' })) as Warranty[]
}

export async function fetchExpenseWarranties(userId: string, expenseId: number | string): Promise<Warranty[]> {
  if (isGuest(userId)) return []
  return (await authFetch(`/expenses/${expenseId}/warranties`, { method: 'GET' })) as Warranty[]
}

/** An empty product takes the expense's name. */
export async function addWarranty(userId: string, expenseId: number | string, input: WarrantyInput): Promise<Warranty> {
  if (isGuest(userId)) guestRefused()
  return (await authFetch(`/expenses/${expenseId}/warranties`, { method: 'POST', body: input })) as Warranty
}

export async function updateWarranty(userId: string, id: number, input: WarrantyInput): Promise<Warranty> {
  if (isGuest(userId)) guestRefused()
  return (await authFetch(`/warranties/${id}`, { method: 'PUT', body: input })) as Warranty
}

export async function deleteWarranty(userId: string, id: number): Promise<void> {
  if (isGuest(userId)) guestRefused()
  await authFetch(`/warranties/${id}`, { method: 'DELETE' })
}

// ── Savings goals ──────────────────────────────────────────────────────────

export type GoalInput = { name: string; targetAmount: number; targetDate?: string | null }

export async function fetchGoals(userId: string): Promise<Goal[]> {
  if (isGuest(userId)) return []
  return (await authFetch('/goals', { method: 'GET' })) as Goal[]
}

export async function createGoal(userId: string, input: GoalInput): Promise<Goal> {
  if (isGuest(userId)) guestRefused()
  return (await authFetch('/goals', { method: 'POST', body: input })) as Goal
}

export async function updateGoal(userId: string, id: number, input: GoalInput): Promise<Goal> {
  if (isGuest(userId)) guestRefused()
  return (await authFetch(`/goals/${id}`, { method: 'PUT', body: input })) as Goal
}

export async function deleteGoal(userId: string, id: number): Promise<void> {
  if (isGuest(userId)) guestRefused()
  await authFetch(`/goals/${id}`, { method: 'DELETE' })
}

/** A negative amount takes money back out. */
export async function addGoalContribution(
  userId: string,
  goalId: number,
  input: { amount: number; date: string; note?: string },
): Promise<Goal> {
  if (isGuest(userId)) guestRefused()
  return (await authFetch(`/goals/${goalId}/contributions`, { method: 'POST', body: input })) as Goal
}

export async function deleteGoalContribution(userId: string, goalId: number, contributionId: number): Promise<Goal> {
  if (isGuest(userId)) guestRefused()
  return (await authFetch(`/goals/${goalId}/contributions/${contributionId}`, { method: 'DELETE' })) as Goal
}

// ── Insights ───────────────────────────────────────────────────────────────

export async function fetchMonthInsights(userId: string, year: number, month: number): Promise<MonthInsights | null> {
  if (isGuest(userId)) return null
  return (await authFetch(`/insights?year=${year}&month=${month}`, { method: 'GET' })) as MonthInsights
}

export async function fetchYearReview(userId: string, year: number): Promise<YearReview | null> {
  if (isGuest(userId)) return null
  return (await authFetch(`/insights/year/${year}`, { method: 'GET' })) as YearReview
}
