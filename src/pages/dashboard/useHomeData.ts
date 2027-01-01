import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  addExpense, createUserExpense, deleteUserExpense, fetchAnalyticsRecords, fetchBudgets, fetchBalances, fetchGoals, fetchIncomeEstimates,
  fetchPreviousMonthlyBalance, fetchRecurring, payRecurring, resolveUserExpenseCategoryId, updateUserExpense,
} from '../../api'
import { useAppDataContext } from '../../context/AppDataContext'
import type { IncomeEstimate, AnalyticsRecords, Balances, BudgetItem, Goal, RecurringItem, UserExpense } from '../../types/app'
import { friendlyErrorMessage } from '../../utils/format'
import { guestStore } from '../../utils/guestStore'
import { analyze } from '../analytics/analyze'
import { monthOf, resolvePeriod } from '../analytics/period'
import { todayIso } from '../features/useSignedIn'
import { afterSalary, dueAs, isPaid, salaryStarted, stillToPay, upcoming, type Upcoming } from './home'

type Loaded = {
  userId: string
  today: string
  records: AnalyticsRecords
  balances: Balances
  estimates: IncomeEstimate[]
  budgets: BudgetItem[]
  recurring: RecurringItem[]
  goals: Goal[]
}

/** Kept while the app is open, so coming back to the home page shows the last figures at once */
let last: Loaded | null = null
const REFRESH_AFTER_MS = 5 * 60_000

const periodFor = (today: string) => resolvePeriod({ view: 'month', at: monthOf(today), from: '', to: '', compareWith: 'previous' }, today)

async function load(userId: string, today: string): Promise<Loaded> {
  const isGuest = guestStore.isGuestUser(userId)
  const period = periodFor(today)
  // Guests have no server: last month's closing balance and the local entries give the same figures
  const guestBalances = async (): Promise<Balances> => {
    const [before, mine, estimates] = await Promise.all([
      fetchPreviousMonthlyBalance(userId), fetchAnalyticsRecords(userId, period.load.start, period.load.end), fetchIncomeEstimates(userId),
    ])
    const a = analyze(mine, period, null)
    const budget = (before?.closingBalance ?? before?.openingBalance ?? 0) + a.income - a.spent
    const held = mine.incomeMonthPreference === 'P'
      ? mine.incomes.filter((i) => i.date >= period.start && i.date <= period.end).reduce((s, i) => s + i.amount, 0) : 0
    const expected = estimates.filter((e) => e.receivedDate.slice(0, 10) >= today && e.receivedDate.slice(0, 10) <= period.end)
      .map((e) => ({ name: e.source, amount: Number(e.amount) || 0, date: e.receivedDate.slice(0, 10), entered: false }))
    return { bank: budget + held, budget, held, expected }
  }
  const old = last?.userId === userId ? last : null
  const [records, balances, estimates, budgets, recurring, goals] = await Promise.all([
    fetchAnalyticsRecords(userId, period.load.start, period.load.end),
    isGuest ? guestBalances() : fetchBalances(userId),
    // The page works without these; keep what was there when one fails
    fetchIncomeEstimates(userId).catch(() => old?.estimates ?? []),
    fetchBudgets(userId, Number(today.slice(0, 4)), Number(today.slice(5, 7))).then((b) => b.items).catch(() => old?.budgets ?? []),
    fetchRecurring(userId).then((r) => r.items).catch(() => old?.recurring ?? []),
    fetchGoals(userId).catch(() => old?.goals ?? []),
  ])
  return { userId, today, records, balances, estimates, budgets, recurring, goals }
}

export type PlanGroup = { categoryId: string; categoryName: string; expenses: UserExpense[] }

const categoryNameOf = (plan: UserExpense) =>
  (plan.userExpenseCategoryName ?? (plan as UserExpense & { expenseCategoryName?: string }).expenseCategoryName ?? '').trim()

export default function useHomeData() {
  const { session, setStatus, ensureExpenseCategories, ensureUserExpenses, ensureActiveUserExpenses, expenseCategories, activeUserExpenses } = useAppDataContext()
  const userId = session?.userId ?? ''
  const isGuest = !userId || guestStore.isGuestUser(userId)

  const [data, setData] = useState<Loaded | null>(() => (last && last.userId === userId ? last : null))
  const [plansReady, setPlansReady] = useState(data != null)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState<ReadonlySet<string>>(() => new Set())
  const loadedAt = useRef(0)
  const request = useRef(0)

  const reload = useCallback(async () => {
    if (!userId) return
    const mine = ++request.current
    loadedAt.current = Date.now()
    try {
      const [next] = await Promise.all([load(userId, todayIso()), ensureActiveUserExpenses(), ensureExpenseCategories()])
      if (mine !== request.current) return
      last = next
      setData(next)
      setPlansReady(true)
      setFailed(false)
    } catch {
      if (mine === request.current) setFailed(true)
    }
  }, [userId, ensureActiveUserExpenses, ensureExpenseCategories])

  useEffect(() => {
    void reload()
    return () => {
      // An answer that arrives after leaving belongs to nobody
      request.current++
    }
  }, [reload])

  // The phone app stays open for days: catch up when it comes back, and always on a new day
  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - loadedAt.current > REFRESH_AFTER_MS || (last && last.today !== todayIso())) void reload()
    }
    document.addEventListener('visibilitychange', onReturn)
    return () => {
      document.removeEventListener('visibilitychange', onReturn)
    }
  }, [reload])

  const shown = data && data.userId === userId && plansReady ? data : null
  const period = useMemo(() => periodFor(shown?.today ?? todayIso()), [shown?.today])
  const analysis = useMemo(() => (shown ? analyze(shown.records, period, null) : null), [shown, period])
  const plans = useMemo(() => activeUserExpenses.filter((p) => (p.status ?? 'A') === 'A'), [activeUserExpenses])
  const due = useMemo(() => stillToPay(plans, upcoming(shown?.recurring ?? [], period.end)), [plans, shown?.recurring, period.end])
  const balance = shown?.balances.budget ?? 0
  const salary = useMemo(
    // With income counted in its own month, the other cards show the salary already
    () => (shown && shown.records.incomeMonthPreference === 'P' && salaryStarted(shown.estimates, shown.balances.expected, shown.today, period.end)
      ? afterSalary(shown.balances, due.total) : null),
    [shown, due.total, period.end],
  )

  // ── The order of the planned categories, kept on this device ──
  const orderKey = userId ? `dashboard:template-category-order:${userId}` : null
  const [order, setOrder] = useState<string[]>([])
  useEffect(() => {
    try {
      const stored: unknown = orderKey ? JSON.parse(window.localStorage.getItem(orderKey) ?? '[]') : []
      setOrder(Array.isArray(stored) ? stored.filter((v): v is string => typeof v === 'string') : [])
    } catch {
      setOrder([])
    }
  }, [orderKey])

  const groups = useMemo(() => {
    const byId = new Map<string, PlanGroup>()
    for (const plan of plans) {
      const name = categoryNameOf(plan)
      const known = expenseCategories.find((c) =>
        plan.userExpenseCategoryId != null ? String(c.userExpenseCategoryId) === String(plan.userExpenseCategoryId) : c.userExpenseCategoryName.trim().toLowerCase() === name.toLowerCase())
      const id = String(plan.userExpenseCategoryId ?? known?.userExpenseCategoryId ?? `name:${name.toLowerCase()}`)
      const group = byId.get(id)
      if (group) group.expenses.push(plan)
      else byId.set(id, { categoryId: id, categoryName: name || known?.userExpenseCategoryName || 'Uncategorised', expenses: [plan] })
    }
    const rank = (g: PlanGroup) => (order.includes(g.categoryId) ? order.indexOf(g.categoryId) : order.length)
    return [...byId.values()].sort((a, b) => rank(a) - rank(b))
  }, [plans, expenseCategories, order])

  const moveCategory = useCallback((from: string, to: string) => {
    const ids = groups.map((g) => g.categoryId)
    const target = ids.indexOf(to)
    if (from === to || target < 0 || !ids.includes(from)) return
    const next = ids.filter((id) => id !== from)
    next.splice(target, 0, from)
    setOrder(next)
    try {
      if (orderKey) window.localStorage.setItem(orderKey, JSON.stringify(next))
    } catch { /* the order then lasts until the page is reloaded */ }
  }, [groups, orderKey])

  // ── Planned expenses ──
  const explain = useCallback((error: unknown, doing: string) => {
    setStatus({ type: 'error', message: friendlyErrorMessage(error instanceof Error ? error.message : String(error), doing) })
  }, [setStatus])

  const markPaid = useCallback(async (plan: UserExpense) => {
    const id = String(plan.userExpensesId)
    const amount = Number(plan.amount)
    if (!userId || isPaid(plan)) return
    if (!(amount > 0)) return setStatus({ type: 'error', message: `Give ${plan.userExpenseName} an amount first, under Manage.` })
    const category = categoryNameOf(plan)
    if (!category) return setStatus({ type: 'error', message: `Give ${plan.userExpenseName} a category first.` })
    setSaving((s) => new Set(s).add(id))
    let marked = false
    try {
      await updateUserExpense({ userId, id: plan.userExpensesId, paid: 'Y' })
      marked = true
      const repeats = dueAs(plan, shown?.recurring ?? [], todayIso())
      if (repeats) await payRecurring(userId, repeats.ruleId)
      else {
        const categoryId = await resolveUserExpenseCategoryId({ userId, userExpenseCategoryName: category })
        if (categoryId == null) throw new Error(`Could not find a category for "${category}".`)
        await addExpense({ userId, userExpenseCategoryId: categoryId, expenseAmount: amount, expenseDate: todayIso(), expenseName: plan.userExpenseName })
      }
      setStatus({ type: 'success', message: `${plan.userExpenseName} is paid and added to today's expenses.` })
    } catch (error) {
      // Not recorded as an expense, so it must not look paid either
      if (marked) await updateUserExpense({ userId, id: plan.userExpensesId, paid: 'N' }).catch(() => undefined)
      explain(error, 'recording the expense')
    }
    await reload()
    setSaving((s) => new Set([...s].filter((x) => x !== id)))
  }, [userId, shown?.recurring, setStatus, explain, reload])

  /** A recurring expense due today, before the end of the day adds it */
  const payDue = useCallback(async (item: Upcoming) => {
    if (!userId) return
    setSaving((s) => new Set(s).add(item.id))
    try {
      await payRecurring(userId, item.ruleId)
      setStatus({ type: 'success', message: `${item.name} is paid and added to today's expenses.` })
    } catch (error) {
      explain(error, 'recording the expense')
    }
    await reload()
    setSaving((s) => new Set([...s].filter((x) => x !== item.id)))
  }, [userId, setStatus, explain, reload])

  const markUnpaid = useCallback(async (list: UserExpense[]) => {
    if (!userId || list.length === 0) return
    const ids = list.map((p) => String(p.userExpensesId))
    setSaving((s) => new Set([...s, ...ids]))
    try {
      await Promise.all(list.map((p) => updateUserExpense({ userId, id: p.userExpensesId, paid: 'N' })))
      setStatus({ type: 'success', message: 'Your planned expenses are ready for this month.' })
    } catch (error) {
      explain(error, 'resetting the planned expenses')
    }
    await ensureActiveUserExpenses().catch(() => undefined)
    setSaving((s) => new Set([...s].filter((x) => !ids.includes(x))))
  }, [userId, setStatus, explain, ensureActiveUserExpenses])

  /** The dialog shows its own message, so the error goes on to it */
  const change = useCallback(async (work: () => Promise<unknown>, done: string, doing: string) => {
    try {
      await work()
      await Promise.all([ensureActiveUserExpenses(), ensureUserExpenses()])
      setStatus({ type: 'success', message: done })
    } catch (error) {
      explain(error, doing)
      throw error
    }
  }, [ensureActiveUserExpenses, ensureUserExpenses, setStatus, explain])

  const addPlan = (p: { userExpenseName: string; userExpenseCategoryId: string | number; amount: number }) =>
    change(() => createUserExpense({ userId, ...p, status: 'A' }), 'Planned expense added.', 'adding the planned expense')
  const editPlan = (p: { id: string | number; userExpenseName: string; amount: number }) =>
    change(() => updateUserExpense({ userId, ...p }), 'Planned expense updated.', 'updating the planned expense')
  const deletePlan = (id: string | number) =>
    change(() => deleteUserExpense({ userId, id }), 'Planned expense deleted.', 'deleting the planned expense')

  return {
    isGuest, data: shown, analysis, period, failed, reload, balance, salary, due,
    plans, groups, saving, expenseCategories, moveCategory, markPaid, payDue, markUnpaid, addPlan, editPlan, deletePlan,
  }
}
