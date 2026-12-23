import { useEffect, useState, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import { Tag } from 'lucide-react'
import { apiErrorMessage, fetchTags } from '../../api'
import type { TagSummary } from '../../types/app'
import { usePreferences } from '../../context/PreferencesContext'
import { useNotifications } from '../../context/NotificationsContext'
import SignInPanel from '../features/SignInPanel'
import { shortDate, useSignedIn } from '../features/useSignedIn'
import styles from '../features/Feature.module.css'

export default function Tags(): ReactElement {
  const { userId, isGuest } = useSignedIn()
  const { formatCurrency } = usePreferences()
  const { addNotification } = useNotifications()
  const [tags, setTags] = useState<TagSummary[] | null>(null)

  useEffect(() => {
    if (isGuest) return
    fetchTags(userId)
      .then(setTags)
      .catch((e) => addNotification({ type: 'error', message: apiErrorMessage(e, 'Tags could not be loaded. Try again.') }))
  }, [userId, isGuest, addNotification])

  if (isGuest) return <SignInPanel feature="Tags" />

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>Tags</h1>
          <p className={styles.subtitle}>
            What you spent under each tag, after refunds. Add tags such as “Goa trip” when you add or edit an expense; open
            a tag to see its expenses.
          </p>
        </div>
      </header>
      <section className={styles.card}>
        {tags == null ? (
          <p className={styles.muted}>Loading tags…</p>
        ) : tags.length === 0 ? (
          <div className={styles.empty}>
            <Tag size={28} aria-hidden />
            <span>No tags yet. Tag the expenses of a trip or a project to see what it cost in total.</span>
            <Link className={styles.link} to="/operations/expenses">Go to expenses</Link>
          </div>
        ) : (
          <ul className={styles.list}>
            {tags.map((t) => (
              <li key={t.name} className={styles.listRow}>
                <div className={styles.grow}>
                  <Link className={styles.link} to={`/operations/expenses?tag=${encodeURIComponent(t.name)}`}>
                    {t.name}
                  </Link>
                  <div className={styles.rowMeta}>
                    {t.count} {t.count === 1 ? 'expense' : 'expenses'} ·{' '}
                    {t.firstDate === t.lastDate ? shortDate(t.firstDate) : `${shortDate(t.firstDate)} to ${shortDate(t.lastDate)}`}
                  </div>
                </div>
                <span className={styles.num} style={{ fontWeight: 600 }}>{formatCurrency(t.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
