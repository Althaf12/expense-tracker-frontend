import type { ReactElement } from 'react'
import { LogIn } from 'lucide-react'
import { MAIN_SITE_URL } from '../../auth/config'
import styles from './Feature.module.css'

/** Shown to guests on pages that keep data on the server. Signs in through the portal, like the header button. */
export default function SignInPanel({ feature }: { feature: string }): ReactElement {
  return (
    <div className={styles.page}>
      <div className={`${styles.card} ${styles.empty}`}>
        <p className={styles.title}>{feature} need an account</p>
        <p className={styles.subtitle}>Guest data stays in this browser only. Sign in to keep {feature.toLowerCase()} with your expenses.</p>
        <a className={styles.primary} href={`${MAIN_SITE_URL}/login?redirect_uri=${encodeURIComponent(window.location.href)}`}>
          <LogIn size={16} aria-hidden /> Sign in
        </a>
      </div>
    </div>
  )
}
