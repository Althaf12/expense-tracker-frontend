import { useEffect, useState, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import { fetchMonthInsights } from '../../api'
import type { MonthInsights } from '../../types/app'
import { usePreferences } from '../../context/PreferencesContext'
import { useSignedIn } from '../features/useSignedIn'
import styles from '../features/Feature.module.css'

/** Two to four plain sentences about this month. */
export function insightSentences(m: MonthInsights, money: (n: number) => string): string[] {
  const out: string[] = []
  for (const c of m.categoryChanges) {
    const direction = c.changePercent >= 0 ? 'up' : 'down'
    out.push(`${c.categoryName ?? 'A category'} is ${direction} ${Math.abs(c.changePercent)}% on last month (${money(c.thisMonth)} so far).`)
  }
  const top = m.topMerchants[0]
  if (top && top.count > 1) out.push(`You spent most at ${top.name}: ${money(top.total)} across ${top.count} expenses.`)
  if (m.subscriptionsMonthly > 0) out.push(`Recurring expenses come to ${money(m.subscriptionsMonthly)} a month.`)
  if (out.length < 2 && m.biggestExpense) out.push(`Your biggest expense was ${m.biggestExpense.name} at ${money(m.biggestExpense.amount)}.`)
  return out.slice(0, 4)
}

export default function InsightsCard({ refreshKey }: { refreshKey?: unknown }): ReactElement | null {
  const { userId, isGuest } = useSignedIn()
  const { formatCurrency } = usePreferences()
  const [data, setData] = useState<MonthInsights | null>(null)

  useEffect(() => {
    if (isGuest) return
    const now = new Date()
    fetchMonthInsights(userId, now.getFullYear(), now.getMonth() + 1)
      .then(setData)
      .catch(() => setData(null))
  }, [userId, isGuest, refreshKey])

  if (isGuest || !data) return null
  const sentences = insightSentences(data, formatCurrency)
  if (sentences.length === 0) return null
  const december = new Date().getMonth() === 11

  return (
    <section className={styles.card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem' }}>
        <h2 className={styles.cardTitle}>This month so far</h2>
        <Link className={`${styles.link} ${styles.small}`} to="/insights">{december ? 'Your year in review' : 'Year in review'}</Link>
      </div>
      <ul className={styles.list} style={{ gap: '0.5rem' }}>
        {sentences.map((s) => (
          <li key={s} style={{ color: 'var(--text-1)', fontSize: '0.92rem' }}>{s}</li>
        ))}
      </ul>
    </section>
  )
}
