import { useEffect, useState, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import { fetchBudgets } from '../../api'
import type { BudgetItem } from '../../types/app'
import { usePreferences } from '../../context/PreferencesContext'
import { BudgetBar, StateBadge } from '../budgets/Budgets'
import { useSignedIn } from '../features/useSignedIn'
import styles from '../features/Feature.module.css'

/** Budgets at 80% or more this month. Hidden when there are none. */
export default function BudgetAlerts({ refreshKey }: { refreshKey?: unknown }): ReactElement | null {
  const { userId, isGuest } = useSignedIn()
  const { formatCurrency } = usePreferences()
  const [items, setItems] = useState<BudgetItem[]>([])

  useEffect(() => {
    if (isGuest) return
    const now = new Date()
    fetchBudgets(userId, now.getFullYear(), now.getMonth() + 1)
      .then((m) => setItems(m.items.filter((i) => i.state === 'NEAR' || i.state === 'OVER')))
      .catch(() => setItems([]))
  }, [userId, isGuest, refreshKey])

  if (isGuest || items.length === 0) return null

  return (
    <section className={styles.card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem' }}>
        <h2 className={styles.cardTitle}>Budgets to watch</h2>
        <Link className={`${styles.link} ${styles.small}`} to="/budgets">All budgets</Link>
      </div>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.categoryId} className={styles.listRow} style={{ flexDirection: 'column', alignItems: 'stretch', gap: '0.4rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span className={styles.rowTitle}>{item.categoryName}</span>
              <StateBadge state={item.state} />
            </div>
            <BudgetBar item={item} />
            <span className={`${styles.rowMeta} ${styles.num}`}>
              {formatCurrency(item.spent)} of {formatCurrency(item.limit ?? 0)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
