import { useState, useEffect, type ReactElement } from 'react'
import { TriangleAlert, UserRound } from 'lucide-react'
import styles from './GuestWelcomeModal.module.css'
import { getRegistrationUrl } from '../auth'

const GUEST_WELCOME_SHOWN_KEY = 'guest-welcome-shown'

type GuestWelcomeModalProps = {
  isGuest: boolean
  onSignIn?: () => void
}

export default function GuestWelcomeModal({ isGuest, onSignIn }: GuestWelcomeModalProps): ReactElement | null {
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (!isGuest) return
    
    // Check if already shown in this session
    const alreadyShown = sessionStorage.getItem(GUEST_WELCOME_SHOWN_KEY)
    if (!alreadyShown) {
      setShow(true)
    }
  }, [isGuest])

  const handleContinue = () => {
    sessionStorage.setItem(GUEST_WELCOME_SHOWN_KEY, '1')
    setShow(false)
  }

  const handleSignIn = () => {
    sessionStorage.setItem(GUEST_WELCOME_SHOWN_KEY, '1')
    setShow(false)
    // Open login modal
    onSignIn?.()
  }

  const handleRegister = () => {
    window.open(getRegistrationUrl(), '_blank', 'noopener,noreferrer')
  }

  if (!show) return null

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.iconContainer}>
          <span className={styles.icon}><UserRound size={20} strokeWidth={1.5} /></span>
        </div>
        
        <h2 className={styles.title}>You are using Expense Tracker as a guest</h2>
        
        <p className={styles.message}>
          Look around with demo data, no account needed. If you already have an Eternivity account, sign in to see
          your own records.
        </p>
        
        <p className={styles.warning}>
          <TriangleAlert size={16} strokeWidth={1.5} className={styles.warningIcon} />
          <span>Changes made as a guest are cleared when you close the browser.</span>
        </p>

        <div className={styles.actions}>
          <button type="button" className={styles.signInButton} onClick={handleSignIn}>
            Sign in
          </button>
          <button type="button" className={styles.continueButton} onClick={handleContinue}>
            Continue as guest
          </button>
        </div>

        <div className={styles.registerSection}>
          <span className={styles.registerMessage}>No account yet?</span>
          <button type="button" className={styles.registerButton} onClick={handleRegister}>
            Create one on Eternivity
          </button>
        </div>
      </div>
    </div>
  )
}
