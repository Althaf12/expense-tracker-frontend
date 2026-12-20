import type { ReactElement } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import BrandMark from './BrandMark'
import { navItems } from './navItems'
import styles from './Sidebar.module.css'

type SidebarProps = {
  collapsed?: boolean
  onToggle?: () => void
}

const linkClassName = ({ isActive }: { isActive: boolean }) => `${styles.link} ${isActive ? styles.active : ''}`.trim()

export default function Sidebar({ collapsed = false, onToggle }: SidebarProps): ReactElement {
  return (
    <aside id="primary-sidebar" className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''}`.trim()}>
      <div className={styles.brandRow}>
        <Link to="/dashboard" className={styles.brand} aria-label="Expense Tracker, dashboard">
          <BrandMark />
          <span className={styles.label}>Expense Tracker</span>
        </Link>
      </div>

      <nav className={styles.navigation} aria-label="Main">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={linkClassName} title={collapsed ? label : undefined}>
            <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
            <span className={styles.label}>{label}</span>
          </NavLink>
        ))}
      </nav>

      <button
        type="button"
        className={styles.collapse}
        onClick={onToggle}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
      >
        {collapsed ? <PanelLeftOpen size={18} strokeWidth={1.5} /> : <PanelLeftClose size={18} strokeWidth={1.5} />}
        <span className={styles.label}>Collapse</span>
      </button>
    </aside>
  )
}
