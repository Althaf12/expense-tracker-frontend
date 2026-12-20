import { useEffect, useState, type ReactElement } from 'react'
import { Outlet } from 'react-router-dom'
import type { SessionData } from '../../types/app'
import Header from './Header'
import Sidebar from './Sidebar'
import BottomNav from './BottomNav'
import Footer from './Footer'
import styles from './Layout.module.css'

type LayoutProps = {
  session: SessionData | null
  onLogout?: () => void
  isGuest?: boolean
  onSignIn?: () => void
}

const SIDEBAR_STATE_KEY = 'sidebar-collapsed'

const readCollapsedState = (): boolean => {
  if (typeof window === 'undefined') {
    return false
  }
  try {
    return window.localStorage.getItem(SIDEBAR_STATE_KEY) === '1'
  } catch {
    return false
  }
}

const PHONE_QUERY = '(max-width: 960px)'

export default function Layout({ session, onLogout, isGuest = false, onSignIn }: LayoutProps): ReactElement {
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsedState)
  const [isMobile, setIsMobile] = useState<boolean>(
    () => typeof window !== 'undefined' && window.matchMedia(PHONE_QUERY).matches,
  )

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STATE_KEY, collapsed ? '1' : '0')
    } catch {
      /* ignore storage issues */
    }
  }, [collapsed])

  useEffect(() => {
    const mediaQuery = window.matchMedia(PHONE_QUERY)
    const update = () => setIsMobile(mediaQuery.matches)
    update()
    mediaQuery.addEventListener('change', update)
    return () => mediaQuery.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('sidebar-collapsed', collapsed && !isMobile)
    document.documentElement.classList.toggle('is-phone', isMobile)
  }, [collapsed, isMobile])

  return (
    <div className={`${styles.appRoot} ${isMobile ? styles.phone : ''}`.trim()}>
      {!isMobile && <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((previous) => !previous)} />}
      <div className={styles.column}>
        <Header session={session} onLogout={onLogout} isMobile={isMobile} isGuest={isGuest} onSignIn={onSignIn} />
        <main className={styles.main} id="main">
          <Outlet />
        </main>
        {!isMobile && <Footer />}
      </div>
      {isMobile && <BottomNav />}
    </div>
  )
}
