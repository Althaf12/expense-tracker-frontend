import { BarChart3, CalendarClock, CalendarRange, Gauge, LayoutDashboard, Receipt, RefreshCcw, Repeat, Scale, ShieldCheck, Tag, Target, Wallet, type LucideIcon } from 'lucide-react'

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
  { to: '/operations/next-month-estimates', label: 'Next month estimates', short: 'Next month', icon: CalendarClock, primary: true },
  { to: '/operations/monthly-balance', label: 'Monthly balance', icon: Scale },
  { to: '/operations/adjustments', label: 'Adjustments', icon: RefreshCcw },
  { to: '/operations/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/budgets', label: 'Budgets', icon: Gauge },
  { to: '/subscriptions', label: 'Subscriptions', icon: Repeat },
  { to: '/warranties', label: 'Warranties', icon: ShieldCheck },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/insights', label: 'Year in review', icon: CalendarRange },
  { to: '/tags', label: 'Tags', icon: Tag },
]
