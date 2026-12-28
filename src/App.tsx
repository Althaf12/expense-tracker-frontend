import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/layout/Layout'
import Dashboard from './pages/dashboard/Dashboard'
import ExpensesOperations from './pages/operations/ExpensesOperations'
import IncomeOperations from './pages/operations/IncomeOperations'
import MonthlyBalance from './pages/operations/MonthlyBalance'
import ExpenseAdjustments from './pages/operations/ExpenseAdjustments'
import Analytics from './pages/analytics/Analytics'
import NextMonthEstimates from './pages/operations/NextMonthEstimates'
import Profile from './pages/profile/Profile'
import Budgets from './pages/budgets/Budgets'
import Subscriptions from './pages/subscriptions/Subscriptions'
import Warranties from './pages/warranties/Warranties'
import Goals from './pages/goals/Goals'
import YearReview from './pages/insights/YearReview'
import Tags from './pages/tags/Tags'
import Rules from './pages/rules/Rules'
import {
  fetchExpensesByMonth as apiFetchExpensesByMonth,
  fetchIncomeLastYear as apiFetchIncomeLastYear,
  fetchUserExpenseCategoriesActive as apiFetchUserExpenseCategoriesActive,
  fetchUserExpenses as apiFetchUserExpenses,
  fetchUserExpensesActive as apiFetchUserExpensesActive,
  fetchPreviousMonthlyBalance as apiFetchPreviousMonthlyBalance,
  syncUser as apiSyncUser,
} from './api'
import type { Expense, UserExpenseCategory, Income, SessionData, StatusMessage, UserExpense } from './types/app'
import { AppDataProvider } from './context/AppDataContext'
import { ThemeProvider } from './context/ThemeContext'
import { PreferencesProvider } from './context/PreferencesContext'
import { NotificationsProvider } from './context/NotificationsContext'
import Notifications from './components/notifications/Notifications'
import { checkAuth, logout as ssoLogout, toSessionData, MAIN_SITE_URL } from './auth'
import { guestStore } from './utils/guestStore'
import GuestWelcomeModal from './components/GuestWelcomeModal'
import LoginModal from './components/LoginModal'
import styles from './App.module.css'

type StatusState = StatusMessage | null

export default function App(): ReactElement {
  const [session, setSession] = useState<SessionData | null>(null)
  const [isAuthChecked, setIsAuthChecked] = useState(false)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [status, setStatusState] = useState<StatusState>(null)
  const [expenseCategories, setExpenseCategories] = useState<UserExpenseCategory[]>([])
  const expenseCategoriesRef = useRef<UserExpenseCategory[]>([])
  const [userExpenses, setUserExpenses] = useState<UserExpense[]>([])
  const [activeUserExpenses, setActiveUserExpenses] = useState<UserExpense[]>([])
  const [expensesCache, setExpensesCache] = useState<Expense[]>([])
  const [incomesCache, setIncomesCache] = useState<Income[]>([])

  const updateStatus = useCallback((next: StatusState) => {
    setStatusState(next)
  }, [])

  // Helper to check if current session is guest
  const isGuestSession = session?.userId === guestStore.GUEST_USER_ID

  // Redirect to eternivity.com login page with return URL
  const openLoginModal = useCallback(() => {
    const returnUrl = window.location.href
    window.location.href = `${MAIN_SITE_URL}/login?redirect_uri=${encodeURIComponent(returnUrl)}`
  }, [])

  // Close login modal
  const closeLoginModal = useCallback(() => {
    setShowLoginModal(false)
  }, [])

  // Handle successful login - refresh auth and set session
  const handleLoginSuccess = useCallback(async () => {
    setShowLoginModal(false)
    try {
      const authUser = await checkAuth()
      if (authUser) {
        const sessionData = toSessionData(authUser)
        // Sync user with backend (creates if new, updates last seen)
        try {
          await apiSyncUser(authUser.userId, authUser.email)
        } catch {
          /* Sync failed, continue anyway */
        }
        setSession(sessionData)
      }
    } catch (error) {
      console.error('Error refreshing session after login:', error)
    }
  }, [])

  /**
   * Handle logout - calls SSO logout endpoint and redirects
   * For guest users, just clears local state and reloads
   */
  const handleLogout = useCallback(async () => {
    // Clear all local state first
    setSession(null)
    setExpensesCache([])
    setExpenseCategories([])
    expenseCategoriesRef.current = []
    setUserExpenses([])
    setActiveUserExpenses([])
    setIncomesCache([])
    
    // For guest users, just reload the page to start fresh guest session
    if (isGuestSession) {
      guestStore.clearAll()
      window.location.reload()
      return
    }
    
    // For real users, call SSO logout (will redirect to login)
    await ssoLogout()
  }, [isGuestSession])

  const ensureExpenseCategories = useCallback(async (): Promise<UserExpenseCategory[]> => {
    const userId = session?.userId
    if (!userId) {
      setExpenseCategories([])
      expenseCategoriesRef.current = []
      return []
    }
    const cached = expenseCategoriesRef.current
    if (cached.length > 0) {
      return cached
    }
    const categories = await apiFetchUserExpenseCategoriesActive(userId)
    expenseCategoriesRef.current = categories
    setExpenseCategories(categories)
    return categories
  }, [session?.userId])

  const ensureUserExpenses = useCallback(async (): Promise<UserExpense[]> => {
    const userId = session?.userId
    if (!userId) {
      setUserExpenses([])
      return []
    }
    const expenses = await apiFetchUserExpenses(userId)
    setUserExpenses(expenses)
    return expenses
  }, [session?.userId])

  const ensureActiveUserExpenses = useCallback(async (): Promise<UserExpense[]> => {
    const userId = session?.userId
    if (!userId) {
      setActiveUserExpenses([])
      return []
    }
    const expenses = await apiFetchUserExpensesActive(userId)
    setActiveUserExpenses(expenses)
    return expenses
  }, [session?.userId])

  // Force refresh functions that bypass any caching
  const refreshExpenseCategories = useCallback(async (): Promise<UserExpenseCategory[]> => {
    const userId = session?.userId
    if (!userId) {
      setExpenseCategories([])
      expenseCategoriesRef.current = []
      return []
    }
    const categories = await apiFetchUserExpenseCategoriesActive(userId)
    expenseCategoriesRef.current = categories
    setExpenseCategories(categories)
    return categories
  }, [session?.userId])

  const refreshActiveUserExpenses = useCallback(async (): Promise<UserExpense[]> => {
    const userId = session?.userId
    if (!userId) {
      setActiveUserExpenses([])
      return []
    }
    const expenses = await apiFetchUserExpensesActive(userId)
    setActiveUserExpenses(expenses)
    return expenses
  }, [session?.userId])

  const reloadExpensesCache = useCallback(async (userId: string): Promise<Expense[]> => {
    if (!userId) return []
    const now = new Date()
    const month = now.getMonth() + 1
    const year = now.getFullYear()
    try {
      const paged = await apiFetchExpensesByMonth({ userId, month, year, page: 0, size: 20 })
      const list = Array.isArray((paged as any).content) ? (paged as any).content as Expense[] : []
      setExpensesCache(list)
      return list
    } catch {
      setExpensesCache([])
      return []
    }
  }, [])

  const reloadIncomesCache = useCallback(async (userId: string): Promise<Income[]> => {
    if (!userId) return []
    const currentYear = new Date().getFullYear()
    const list = await apiFetchIncomeLastYear(userId, currentYear)
    setIncomesCache(list)
    return list
  }, [])

  // Check for SSO authentication on mount via /api/auth/me
  useEffect(() => {
    const initAuth = async () => {
      try {
        // Call SSO auth check endpoint
        const authUser = await checkAuth()
        
        if (authUser) {
          // User is authenticated via SSO
          const sessionData = toSessionData(authUser)
          
          // Sync user with backend (creates if new, updates last seen)
          try {
            await apiSyncUser(authUser.userId, authUser.email)
          } catch {
            /* Sync failed, continue anyway */
          }
          
          setSession(sessionData)
        } else {
          // Not authenticated - create guest session for now
          // (User can click "Sign In" to be redirected to SSO login)
          const guestSession: SessionData = {
            userId: guestStore.GUEST_USER_ID,
            username: guestStore.GUEST_USERNAME,
            email: undefined,
            token: undefined,
          }
          setSession(guestSession)
        }
      } catch (error) {
        console.error('Auth initialization error:', error)
        // On error, fall back to guest session
        const guestSession: SessionData = {
          userId: guestStore.GUEST_USER_ID,
          username: guestStore.GUEST_USERNAME,
          email: undefined,
          token: undefined,
        }
        setSession(guestSession)
      }
      
      setIsAuthChecked(true)
    }
    
    initAuth()
  }, [])

  // Scheduler: fetch previous monthly closing balance at 00:05 on the 1st of each month
  useEffect(() => {
    if (typeof window === 'undefined') return
    let mounted = true
    let timerId: number | undefined

    const runFetchAndScheduleNext = async () => {
      try {
        const userId = session?.userId
        if (userId) {
          try {
            const mb = await apiFetchPreviousMonthlyBalance(userId)
            const now = new Date()
            const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1)
            const month = prev.getMonth() + 1
            const year = prev.getFullYear()
            let balance: number | null = null
            if (mb && typeof mb === 'object') {
              const payload = mb as Record<string, unknown>
              if (typeof payload.closingBalance === 'number') {
                balance = payload.closingBalance
              } else if (typeof payload.balance === 'number') {
                balance = payload.balance
              } else if (typeof payload.openingBalance === 'number') {
                balance = payload.openingBalance
              }
            }

            if (balance !== null) {
              const key = `dashboard:monthly-balance:${userId}:${year}-${String(month).padStart(2, '0')}`
              try {
                window.localStorage.setItem(key, JSON.stringify({ balance, month, year, storedAt: new Date().toISOString() }))
              } catch {
                /* ignore storage errors */
              }
              try {
                window.dispatchEvent(new CustomEvent('monthlyBalanceUpdated', { detail: { userId, month, year, balance } }))
              } catch {
                /* ignore event dispatch failures */
              }
            }
          } catch {
            /* swallow API errors; schedule next run */
          }
        }
      } finally {
        if (!mounted) return
        const now = new Date()
        let next = new Date(now.getFullYear(), now.getMonth(), 1, 0, 5, 0, 0)
        if (now >= next) {
          next = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 5, 0, 0)
        }
        const delay = Math.max(0, next.getTime() - Date.now())
        timerId = window.setTimeout(runFetchAndScheduleNext, delay)
      }
    }

    runFetchAndScheduleNext()

    return () => {
      mounted = false
      if (timerId) clearTimeout(timerId)
    }
  }, [session?.userId])

  const contextValue = useMemo(
    () => ({
      session,
      setSession,
      status,
      setStatus: updateStatus,
      expenseCategories,
      setExpenseCategories,
      userExpenses,
      setUserExpenses,
      activeUserExpenses,
      setActiveUserExpenses,
      expensesCache,
      setExpensesCache,
      incomesCache,
      setIncomesCache,
      ensureExpenseCategories,
      refreshExpenseCategories,
      ensureUserExpenses,
      ensureActiveUserExpenses,
      refreshActiveUserExpenses,
      reloadExpensesCache,
      reloadIncomesCache,
    }),
    [
      session,
      status,
      expenseCategories,
      userExpenses,
      activeUserExpenses,
      expensesCache,
      incomesCache,
      ensureExpenseCategories,
      refreshExpenseCategories,
      ensureUserExpenses,
      ensureActiveUserExpenses,
      refreshActiveUserExpenses,
      reloadExpensesCache,
      reloadIncomesCache,
      updateStatus,
    ],
  )

  // Show nothing while checking auth
  if (!isAuthChecked) {
    return (
      <div className={styles.appShell}>
        <div className={styles.loadingScreen}>
          <div className={styles.loadingSpinner} />
        </div>
      </div>
    )
  }

  // Session should always be present (either real user or guest)
  // But we keep a fallback just in case
  if (!session) {
    return (
      <div className={styles.appShell}>
        <div className={styles.loadingScreen}>
          <div className={styles.loadingSpinner} />
        </div>
      </div>
    )
  }

  return (
    <ThemeProvider userId={session?.userId}>
      <AppDataProvider value={contextValue}>
        <PreferencesProvider userId={session?.userId}>
          <NotificationsProvider>
            <div className={styles.appShell}>
              <Notifications />
              <GuestWelcomeModal isGuest={isGuestSession} onSignIn={openLoginModal} />
              <LoginModal 
                isOpen={showLoginModal} 
                onClose={closeLoginModal} 
                onLoginSuccess={handleLoginSuccess} 
              />
              <Routes>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                
                <Route element={<Layout session={session} onLogout={handleLogout} isGuest={isGuestSession} onSignIn={openLoginModal} />}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/operations/expenses" element={<ExpensesOperations />} />
                  <Route path="/operations/income" element={<IncomeOperations />} />
                  <Route path="/operations/next-month-estimates" element={<NextMonthEstimates />} />
                  <Route path="/operations/monthly-balance" element={<MonthlyBalance />} />
                  <Route path="/operations/adjustments" element={<ExpenseAdjustments />} />
                  <Route path="/operations/analytics" element={<Analytics />} />
                  <Route path="/profile" element={<Profile session={session} />} />
                  <Route path="/budgets" element={<Budgets />} />
                  <Route path="/subscriptions" element={<Subscriptions />} />
                  <Route path="/warranties" element={<Warranties />} />
                  <Route path="/goals" element={<Goals />} />
                  <Route path="/insights" element={<YearReview />} />
                  <Route path="/tags" element={<Tags />} />
                  <Route path="/rules" element={<Rules />} />
                </Route>

                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </div>
          </NotificationsProvider>
        </PreferencesProvider>
      </AppDataProvider>
    </ThemeProvider>
  )
}
