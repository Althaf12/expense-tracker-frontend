import { useEffect, useState, type ReactElement } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Ellipsis, UserRound, X } from 'lucide-react'
import { navItems } from './navItems'
import styles from './BottomNav.module.css'

const more = navItems.filter((item) => !item.primary)

/** Phone navigation: four places and More, like Cricket Scorer. */
export default function BottomNav(): ReactElement {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const inMore = more.some((item) => location.pathname.startsWith(item.to)) || location.pathname.startsWith('/profile')

  useEffect(() => setOpen(false), [location.pathname])

  return (
    <>
      {open && (
        <div className={styles.scrim} onClick={() => setOpen(false)} aria-hidden="true" />
      )}
      {open && (
        <div className={styles.sheet} role="dialog" aria-label="More">
          <div className={styles.sheetHead}>
            <span>More</span>
            <button type="button" className={styles.close} onClick={() => setOpen(false)} aria-label="Close">
              <X size={18} strokeWidth={1.5} />
            </button>
          </div>
          {[...more, { to: '/profile', label: 'Profile', icon: UserRound }].map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `${styles.sheetLink} ${isActive ? styles.active : ''}`}>
              <Icon size={18} strokeWidth={1.5} />
              {label}
            </NavLink>
          ))}
        </div>
      )}
      <nav className={styles.bar} aria-label="Main">
        {navItems
          .filter((item) => item.primary)
          .map(({ to, label, short, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}>
              <Icon size={22} strokeWidth={1.5} />
              <span>{short ?? label}</span>
            </NavLink>
          ))}
        <button
          type="button"
          className={`${styles.item} ${inMore || open ? styles.active : ''}`}
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
        >
          <Ellipsis size={22} strokeWidth={1.5} />
          <span>More</span>
        </button>
      </nav>
    </>
  )
}
