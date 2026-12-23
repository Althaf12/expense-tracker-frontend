import { useEffect, useState, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import { BellOff, BellRing, Info, Wand2, ChevronRight } from 'lucide-react'
import { fetchUserPreferences, updateUserPreferences } from '../../api'
import { useNotifications } from '../../context/NotificationsContext'
import { guestStore } from '../../utils/guestStore'
import styles from './Profile.module.css'

/** Budget email switch and the way to category rules. Signed-in users only. */
export default function FeatureSettings({ userId }: { userId: string }): ReactElement | null {
  const { addNotification } = useNotifications()
  const [budgetEmail, setBudgetEmail] = useState<'Y' | 'N' | null>(null)
  const guest = !userId || guestStore.isGuestUser(userId)

  useEffect(() => {
    if (guest) return
    fetchUserPreferences(userId)
      .then((p) => setBudgetEmail(p?.budgetEmail === 'N' ? 'N' : 'Y'))
      .catch(() => setBudgetEmail('Y'))
  }, [userId, guest])

  if (guest) return null

  const choose = async (value: 'Y' | 'N') => {
    if (value === budgetEmail) return
    const before = budgetEmail
    setBudgetEmail(value)
    try {
      await updateUserPreferences({ userId, budgetEmail: value })
      addNotification({ type: 'success', message: value === 'Y' ? 'Budget emails turned on' : 'Budget emails turned off' })
    } catch {
      setBudgetEmail(before)
      addNotification({ type: 'error', message: 'The setting could not be saved. Try again.' })
    }
  }

  return (
    <>
      <div className={`${styles.settingCard} ${styles.showHideInfoCard}`}>
        <div className={styles.settingHeader}>
          {budgetEmail === 'N' ? <BellOff size={20} /> : <BellRing size={20} />}
          <span>Budget emails</span>
        </div>
        <div className={styles.showHideInfoToggle}>
          {(['Y', 'N'] as const).map((code) => (
            <button
              key={code}
              type="button"
              disabled={budgetEmail == null}
              aria-pressed={budgetEmail === code}
              className={`${styles.showHideInfoButton} ${budgetEmail === code ? styles.active : ''}`}
              onClick={() => void choose(code)}
            >
              {code === 'Y' ? <BellRing size={16} /> : <BellOff size={16} />}
              <span>{code === 'Y' ? 'Email me' : 'In the app only'}</span>
            </button>
          ))}
        </div>
        <div className={styles.showHideInfoInfo}>
          <Info size={14} />
          <span>One email when a budget reaches 80% of its limit in a month, and one when it reaches 100%.</span>
        </div>
      </div>

      <div className={`${styles.settingCard} ${styles.showHideInfoCard}`}>
        <div className={styles.settingHeader}>
          <Wand2 size={20} />
          <span>Category rules</span>
        </div>
        <Link to="/rules" className={styles.showHideInfoButton} style={{ textDecoration: 'none', justifyContent: 'space-between' }}>
          <span>Choose categories from expense names</span>
          <ChevronRight size={16} />
        </Link>
      </div>
    </>
  )
}
