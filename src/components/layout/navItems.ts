import { BarChart3, CalendarClock, LayoutDashboard, Receipt, RefreshCcw, Scale, Wallet, type LucideIcon } from 'lucide-react'

export type NavItem = {
  to: string
  label: string
  /** Shorter label for the phone bottom bar */
  short?: string
  icon: LucideIcon
  /** Shown in the phone bottom bar; the rest go under More */
  primary?: boolean
}

export const navItems: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', short: 'Home', icon: LayoutDashboard, primary: true },
  { to: '/operations/expenses', label: 'Expenses', icon: Receipt, primary: true },
  { to: '/operations/income', label: 'Income', icon: Wallet, primary: true },
  { to: '/operations/next-month-estimates', label: 'Next month estimates', icon: CalendarClock },
  { to: '/operations/monthly-balance', label: 'Monthly balance', icon: Scale },
  { to: '/operations/adjustments', label: 'Adjustments', icon: RefreshCcw },
  { to: '/operations/analytics', label: 'Analytics', icon: BarChart3, primary: true },
]
