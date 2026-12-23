import { useCallback, useEffect, useState, type FormEvent, type ReactElement } from 'react'
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, OctagonAlert, Pencil, Trash2 } from 'lucide-react'
import { apiErrorMessage, fetchBudgets, removeBudget, setBudget } from '../../api'
import type { BudgetItem, BudgetMonth, BudgetState } from '../../types/app'
import { usePreferences } from '../../context/PreferencesContext'
import { useNotifications } from '../../context/NotificationsContext'
import Dialog from '../features/Dialog'
import SignInPanel from '../features/SignInPanel'
import { MONTHS, useSignedIn } from '../features/useSignedIn'
import styles from '../features/Feature.module.css'

/** Icon and words for a budget state, so it never relies on colour alone. */
export function StateBadge({ state }: { state: BudgetState }): ReactElement | null {
  if (state === 'NEAR') {
    return (
      <span className={`${styles.badge} ${styles.badgeNear}`}>
        <AlertTriangle size={14} aria-hidden /> Close to the limit
      </span>
    )
  }
  if (state === 'OVER') {
    return (
      <span className={`${styles.badge} ${styles.badgeOver}`}>
        <OctagonAlert size={14} aria-hidden /> Over budget
      </span>
    )
  }
  if (state === 'OK') {
    return (
      <span className={`${styles.badge} ${styles.badgeOk}`}>
        <CheckCircle2 size={14} aria-hidden /> On track
      </span>
    )
  }
  return null
}

export function BudgetBar({ item }: { item: BudgetItem }): ReactElement {
  const limit = item.limit ?? 0
  const share = limit > 0 ? Math.min(100, (item.spent / limit) * 100) : 0
  const tone = item.state === 'OVER' ? styles.fillOver : item.state === 'NEAR' ? styles.fillNear : ''
  return (
    <div
      className={styles.track}
      role="progressbar"
      aria-label={`${item.categoryName} budget used`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share)}
    >
      <div className={`${styles.fill} ${tone}`} style={{ width: `${share}%` }} />
    </div>
  )
}

type Editing = { item: BudgetItem; amount: string }

export default function Budgets(): ReactElement {
  const { userId, isGuest } = useSignedIn()
  const { formatCurrency } = usePreferences()
  const { addNotification } = useNotifications()
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [data, setData] = useState<BudgetMonth | null>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    if (isGuest) return
    setLoading(true)
    try {
      setData(await fetchBudgets(userId, year, month))
    } catch (e) {
      addNotification({ type: 'error', message: apiErrorMessage(e, 'Budgets could not be loaded. Try again.') })
    } finally {
      setLoading(false)
    }
  }, [userId, isGuest, year, month, addNotification])

  useEffect(() => {
    void load()
  }, [load])

  if (isGuest) return <SignInPanel feature="Budgets" />

  const step = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1)
    setYear(d.getFullYear())
    setMonth(d.getMonth() + 1)
  }

  const openEditor = (item: BudgetItem) => {
    const start = item.limit ?? item.suggested
    setError(null)
    setEditing({ item, amount: start != null ? String(start) : '' })
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!editing) return
    const amount = Number(editing.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter an amount more than zero.')
      return
    }
    setSaving(true)
    try {
      await setBudget(userId, editing.item.categoryId, amount)
      addNotification({ type: 'success', message: `Budget for ${editing.item.categoryName} saved` })
      setEditing(null)
      await load()
    } catch (err) {
      setError(apiErrorMessage(err, 'The budget could not be saved. Try again.'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (item: BudgetItem) => {
    if (!window.confirm(`Remove the budget for ${item.categoryName}?`)) return
    try {
      await removeBudget(userId, item.categoryId)
      addNotification({ type: 'success', message: `Budget for ${item.categoryName} removed` })
      await load()
    } catch (err) {
      addNotification({ type: 'error', message: apiErrorMessage(err, 'The budget could not be removed. Try again.') })
    }
  }

  const items = data?.items ?? []
  const withBudget = items.filter((i) => i.limit != null)
  const without = items.filter((i) => i.limit == null)
  const left = (data?.totalLimit ?? 0) - (data?.totalSpent ?? 0)

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>Budgets</h1>
          <p className={styles.subtitle}>
            A monthly limit per category, compared with what you spent after refunds. You get an email when a budget
            reaches 80% and 100%; turn it off in Profile.
          </p>
        </div>
        <div className={styles.headerActions} aria-label="Month">
          <button type="button" className={styles.iconButton} onClick={() => step(-1)} aria-label="Previous month">
            <ChevronLeft size={18} aria-hidden />
          </button>
          <span className={styles.num} style={{ minWidth: '8.5rem', textAlign: 'center', fontWeight: 600 }}>
            {MONTHS[month - 1]} {year}
          </span>
          <button type="button" className={styles.iconButton} onClick={() => step(1)} aria-label="Next month">
            <ChevronRight size={18} aria-hidden />
          </button>
        </div>
      </header>

      {withBudget.length > 0 && (
        <section className={styles.card}>
          <div className={styles.stats}>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Budgeted</span>
              <span className={styles.statValue}>{formatCurrency(data?.totalLimit ?? 0)}</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Spent</span>
              <span className={styles.statValue}>{formatCurrency(data?.totalSpent ?? 0)}</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>{left >= 0 ? 'Left' : 'Over'}</span>
              <span className={styles.statValue}>{formatCurrency(Math.abs(left))}</span>
            </div>
          </div>
        </section>
      )}

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>With a budget</h2>
        {loading && !data ? (
          <p className={styles.muted}>Loading budgets…</p>
        ) : withBudget.length === 0 ? (
          <p className={styles.muted}>No budgets yet. Pick a category below and set a monthly limit.</p>
        ) : (
          <ul className={styles.list}>
            {withBudget.map((item) => {
              const remaining = (item.limit ?? 0) - item.spent
              return (
                <li key={item.categoryId} className={styles.listRow} style={{ alignItems: 'flex-start' }}>
                  <div className={styles.grow} style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <span className={styles.rowTitle}>{item.categoryName}</span>
                      <StateBadge state={item.state} />
                    </div>
                    <BudgetBar item={item} />
                    <span className={`${styles.rowMeta} ${styles.num}`}>
                      {formatCurrency(item.spent)} of {formatCurrency(item.limit ?? 0)} ·{' '}
                      {remaining >= 0 ? `${formatCurrency(remaining)} left` : `${formatCurrency(-remaining)} over`}
                    </span>
                  </div>
                  <button type="button" className={styles.iconButton} onClick={() => openEditor(item)} aria-label={`Change budget for ${item.categoryName}`}>
                    <Pencil size={16} aria-hidden />
                  </button>
                  <button type="button" className={styles.iconButton} onClick={() => void remove(item)} aria-label={`Remove budget for ${item.categoryName}`}>
                    <Trash2 size={16} aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {without.length > 0 && (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Without a budget</h2>
          <ul className={styles.list}>
            {without.map((item) => (
              <li key={item.categoryId} className={styles.listRow}>
                <div className={styles.grow}>
                  <div className={styles.rowTitle}>{item.categoryName}</div>
                  <div className={`${styles.rowMeta} ${styles.num}`}>
                    Spent {formatCurrency(item.spent)}
                    {item.suggested != null && ` · planned ${formatCurrency(item.suggested)} a month`}
                  </div>
                </div>
                <button type="button" className={styles.secondary} onClick={() => openEditor(item)}>
                  Set budget
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {editing && (
        <Dialog title={`Budget for ${editing.item.categoryName}`} onClose={() => setEditing(null)}>
          <form className={styles.form} onSubmit={save}>
            <label className={styles.field}>
              <span className={styles.label}>Monthly limit</span>
              <input
                className={styles.input}
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                value={editing.amount}
                onChange={(e) => setEditing({ ...editing, amount: e.target.value })}
                required
              />
              {editing.item.limit == null && editing.item.suggested != null && (
                <span className={styles.hint}>Filled in from this category’s planned expenses.</span>
              )}
              <span className={styles.hint}>Applies to every month until you change it.</span>
            </label>
            {error && <p className={styles.error}>{error}</p>}
            <div className={styles.dialogActions}>
              <button type="button" className={styles.secondary} onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" className={styles.primary} disabled={saving}>
                {saving ? 'Saving…' : 'Save budget'}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  )
}
