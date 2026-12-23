import { useEffect, useRef, useState, type ReactElement } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LayoutGrid, LogIn, LogOut, User } from 'lucide-react'
import { MAIN_SITE_URL } from '../../auth/config'
import type { SessionData } from '../../types/app'
import { useTheme } from '../../context/ThemeContext'
import { usePreferences } from '../../context/PreferencesContext'
import ThemeToggle from './ThemeToggle'
import InfoToggle, { type InfoMode } from './InfoToggle'
import BrandMark from './BrandMark'
import { navItems } from './navItems'
import styles from './Header.module.css'

type HeaderProps = {
  session: SessionData | null
  onLogout?: () => void
  isMobile?: boolean
  isGuest?: boolean
  onSignIn?: () => void
}

const getInitial = (session: SessionData | null): string => {
  const source = session?.username ?? session?.userId ?? ''
  return source.charAt(0).toUpperCase() || 'U'
}

const titleFor = (path: string): string => {
  if (path.startsWith('/profile')) return 'Profile'
  if (path.startsWith('/rules')) return 'Rules'
  return navItems.find((item) => path.startsWith(item.to))?.label ?? 'Expense Tracker'
}

/** Phones have room for a short title only */
const SHORT_TITLES: Record<string, string> = { Dashboard: 'Home', 'Next month estimates': 'Estimates', 'Monthly balance': 'Balance' }
const shortTitle = (title: string): string => SHORT_TITLES[title] ?? title

export default function Header({ session, onLogout, isMobile = false, isGuest = false, onSignIn }: HeaderProps): ReactElement {
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const { theme, setTheme } = useTheme()
  const { showHideInfo, setShowHideInfo } = usePreferences()

  useEffect(() => {
    const handleClickAway = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickAway)
    return () => document.removeEventListener('mousedown', handleClickAway)
  }, [])

  const goToProfile = () => {
    setOpen(false)
    navigate('/profile')
  }

  const handleLogout = () => {
    setOpen(false)
    onLogout?.()
  }

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        {isMobile && (
          <Link to="/dashboard" aria-label="Dashboard" className={styles.mark}>
            <BrandMark />
          </Link>
        )}
        <h1 className={styles.title}>{isMobile ? shortTitle(titleFor(location.pathname)) : titleFor(location.pathname)}</h1>
        {isGuest && <span className={styles.guest}>Guest</span>}
      </div>

      <div className={styles.actions}>
        <InfoToggle
          mode={showHideInfo === 'H' ? 'hide' : 'show'}
          onToggle={(mode: InfoMode) => setShowHideInfo(mode === 'show' ? 'S' : 'H')}
        />
        <ThemeToggle theme={theme} onToggle={setTheme} />
        {isGuest && (
          <button type="button" className={styles.signIn} onClick={() => onSignIn?.()}>
            <LogIn size={16} strokeWidth={1.5} />
            <span>Sign in</span>
          </button>
        )}
        {!session ? (
          <Link to="/" className={styles.signIn}>
            Sign in
          </Link>
        ) : (
          <div ref={wrapperRef} className={styles.profile}>
            <button
              type="button"
              className={styles.avatar}
              aria-haspopup="true"
              aria-expanded={open}
              aria-label="Account"
              onClick={() => setOpen((previous) => !previous)}
            >
              {session.profileImageUrl ? (
                <img src={session.profileImageUrl} alt="" />
              ) : (
                getInitial(session)
              )}
            </button>
            {open && (
              <div className={styles.menu} role="menu">
                <div className={styles.who}>
                  <strong>{isGuest ? 'Guest' : session.username}</strong>
                  {!isGuest && session.email && <small>{session.email}</small>}
                </div>
                <button type="button" role="menuitem" className={styles.menuItem} onClick={goToProfile}>
                  <User size={16} strokeWidth={1.5} />
                  Profile
                </button>
                <a role="menuitem" className={styles.menuItem} href={MAIN_SITE_URL}>
                  <LayoutGrid size={16} strokeWidth={1.5} />
                  All Eternivity apps
                </a>
                {!isGuest && (
                  <button type="button" role="menuitem" className={styles.menuItem} onClick={handleLogout}>
                    <LogOut size={16} strokeWidth={1.5} />
                    Sign out
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
