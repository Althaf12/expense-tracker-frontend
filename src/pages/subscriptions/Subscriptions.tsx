import { useCallback, useEffect, useState, type FormEvent, type ReactElement } from 'react'
import { Pause, Pencil, Play, Plus, Repeat, Trash2 } from 'lucide-react'
import {
  apiErrorMessage,
  createRecurring,
  deleteRecurring,
  fetchRecurring,
  fetchUserExpenseCategoriesActive,
  updateRecurring,
} from '../../api'
import type { Frequency, RecurringItem, RecurringList, RecurringRequest, UserExpenseCategory } from '../../types/app'
import { usePreferences } from '../../context/PreferencesContext'
import { useNotifications } from '../../context/NotificationsContext'
import Dialog from '../features/Dialog'
import SignInPanel from '../features/SignInPanel'
import { MONTHS, WEEKDAYS, shortDate, todayIso, useSignedIn } from '../features/useSignedIn'
import styles from '../features/Feature.module.css'

type Draft = {
  id: number | null
  name: string
  amount: string
  categoryId: string
  frequency: Frequency
  dayOfMonth: string
  dayOfWeek: string
  monthOfYear: string
  startDate: string
  endDate: string
  active: boolean
}

const ordinal = (n: number): string => {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}

export function describeSchedule(r: Pick<RecurringItem, 'frequency' | 'dayOfMonth' | 'dayOfWeek' | 'monthOfYear'>): string {
  if (r.frequency === 'WEEKLY') return `Every ${WEEKDAYS[(r.dayOfWeek ?? 1) - 1]}`
  if (r.frequency === 'YEARLY') return `Every year on ${r.dayOfMonth} ${MONTHS[(r.monthOfYear ?? 1) - 1]}`
  return `Monthly on the ${ordinal(r.dayOfMonth ?? 1)}`
}

function emptyDraft(categories: UserExpenseCategory[]): Draft {
  const today = new Date()
  const weekday = ((today.getDay() + 6) % 7) + 1
  return {
    id: null,
    name: '',
    amount: '',
    categoryId: categories[0] ? String(categories[0].userExpenseCategoryId) : '',
    frequency: 'MONTHLY',
    dayOfMonth: String(today.getDate()),
    dayOfWeek: String(weekday),
    monthOfYear: String(today.getMonth() + 1),
    startDate: todayIso(),
    endDate: '',
    active: true,
  }
}

function toDraft(r: RecurringItem): Draft {
  return {
    id: r.id,
    name: r.name,
    amount: String(r.amount),
    categoryId: String(r.categoryId),
    frequency: r.frequency,
    dayOfMonth: String(r.dayOfMonth ?? 1),
    dayOfWeek: String(r.dayOfWeek ?? 1),
    monthOfYear: String(r.monthOfYear ?? 1),
    startDate: r.startDate,
    endDate: r.endDate ?? '',
    active: r.active,
  }
}

function toRequest(d: Draft): RecurringRequest {
  return {
    name: d.name.trim(),
    amount: Number(d.amount),
    categoryId: Number(d.categoryId),
    frequency: d.frequency,
    dayOfMonth: d.frequency === 'WEEKLY' ? null : Number(d.dayOfMonth),
    dayOfWeek: d.frequency === 'WEEKLY' ? Number(d.dayOfWeek) : null,
    monthOfYear: d.frequency === 'YEARLY' ? Number(d.monthOfYear) : null,
    startDate: d.startDate,
    endDate: d.endDate || null,
    active: d.active,
  }
}

const PER: Record<Frequency, string> = { MONTHLY: 'a month', WEEKLY: 'a week', YEARLY: 'a year' }

export default function Subscriptions(): ReactElement {
  const { userId, isGuest } = useSignedIn()
  const { formatCurrency } = usePreferences()
  const { addNotification } = useNotifications()
  const [data, setData] = useState<RecurringList | null>(null)
  const [categories, setCategories] = useState<UserExpenseCategory[]>([])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    if (isGuest) return
    try {
      const [list, cats] = await Promise.all([fetchRecurring(userId), fetchUserExpenseCategoriesActive(userId)])
      setData(list)
      setCategories(cats)
    } catch (e) {
      addNotification({ type: 'error', message: apiErrorMessage(e, 'Recurring expenses could not be loaded. Try again.') })
    }
  }, [userId, isGuest, addNotification])

  useEffect(() => {
    void load()
  }, [load])

  if (isGuest) return <SignInPanel feature="Subscriptions" />

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    if (!draft.name.trim()) return setError('Give it a name, for example Rent or Netflix.')
    if (!(Number(draft.amount) > 0)) return setError('Enter an amount more than zero.')
    if (!draft.categoryId) return setError('Choose a category.')
    if (draft.endDate && draft.endDate < draft.startDate) return setError('The end date cannot be before the start date.')
    setSaving(true)
    try {
      if (draft.id == null) await createRecurring(userId, toRequest(draft))
      else await updateRecurring(userId, draft.id, toRequest(draft))
      addNotification({ type: 'success', message: draft.id == null ? `${draft.name.trim()} added` : `${draft.name.trim()} saved` })
      setDraft(null)
      await load()
    } catch (err) {
      setError(apiErrorMessage(err, 'It could not be saved. Try again.'))
    } finally {
      setSaving(false)
    }
  }

  const togglePause = async (r: RecurringItem) => {
    try {
      await updateRecurring(userId, r.id, { ...toRequest(toDraft(r)), active: !r.active })
      addNotification({ type: 'success', message: r.active ? `${r.name} paused` : `${r.name} resumed` })
      await load()
    } catch (err) {
      addNotification({ type: 'error', message: apiErrorMessage(err, 'It could not be changed. Try again.') })
    }
  }

  const remove = async (r: RecurringItem) => {
    if (!window.confirm(`Delete ${r.name}? Expenses it already added stay in your list.`)) return
    try {
      await deleteRecurring(userId, r.id)
      addNotification({ type: 'success', message: `${r.name} deleted` })
      await load()
    } catch (err) {
      addNotification({ type: 'error', message: apiErrorMessage(err, 'It could not be deleted. Try again.') })
    }
  }

  const open = (d: Draft) => {
    setError(null)
    setDraft(d)
  }

  const items = data?.items ?? []
  const active = items.filter((i) => i.active)
  const paused = items.filter((i) => !i.active)

  const row = (r: RecurringItem) => (
    <li key={r.id} className={styles.listRow}>
      <div className={styles.grow}>
        <div className={styles.rowTitle}>{r.name}</div>
        <div className={styles.rowMeta}>
          {describeSchedule(r)}
          {r.categoryName ? ` · ${r.categoryName}` : ''}
          {r.active && r.nextDate ? ` · next ${shortDate(r.nextDate)}` : ''}
          {r.active && !r.nextDate ? ' · ended' : ''}
        </div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div className={styles.num} style={{ fontWeight: 600 }}>{formatCurrency(r.amount)}</div>
        <div className={`${styles.rowMeta} ${styles.num}`}>{PER[r.frequency]}</div>
      </div>
      <button type="button" className={styles.iconButton} onClick={() => void togglePause(r)} aria-label={r.active ? `Pause ${r.name}` : `Resume ${r.name}`}>
        {r.active ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
      </button>
      <button type="button" className={styles.iconButton} onClick={() => open(toDraft(r))} aria-label={`Edit ${r.name}`}>
        <Pencil size={16} aria-hidden />
      </button>
      <button type="button" className={styles.iconButton} onClick={() => void remove(r)} aria-label={`Delete ${r.name}`}>
        <Trash2 size={16} aria-hidden />
      </button>
    </li>
  )

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>Subscriptions and recurring</h1>
          <p className={styles.subtitle}>
            Rent, SIPs, EMIs and subscriptions add themselves to your expenses on the day they fall due, shortly after
            midnight.
          </p>
        </div>
        <button type="button" className={styles.primary} onClick={() => open(emptyDraft(categories))} disabled={categories.length === 0}>
          <Plus size={16} aria-hidden /> Add recurring
        </button>
      </header>

      <section className={styles.card}>
        <div className={styles.stats}>
          <div className={styles.stat}>
            <span className={styles.statLabel}>Per month</span>
            <span className={styles.statValue}>{formatCurrency(data?.monthlyTotal ?? 0)}</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statLabel}>Active</span>
            <span className={styles.statValue}>{active.length}</span>
          </div>
        </div>
        <p className={`${styles.hint}`} style={{ margin: '0.75rem 0 0' }}>
          Weekly ones count as 52 ÷ 12 times a month, yearly ones as a twelfth.
        </p>
      </section>

      <section className={styles.card}>
        {data == null ? (
          <p className={styles.muted}>Loading…</p>
        ) : items.length === 0 ? (
          <div className={styles.empty}>
            <Repeat size={28} aria-hidden />
            <span>Nothing recurring yet. Add your rent, a SIP or a subscription and it will post itself each time.</span>
          </div>
        ) : (
          <>
            <ul className={styles.list}>{active.map(row)}</ul>
            {paused.length > 0 && (
              <>
                <p className={styles.sectionLabel}>Paused</p>
                <ul className={styles.list}>{paused.map(row)}</ul>
              </>
            )}
          </>
        )}
      </section>

      {draft && (
        <Dialog title={draft.id == null ? 'Add recurring expense' : `Edit ${draft.name || 'recurring expense'}`} onClose={() => setDraft(null)}>
          <form className={styles.form} onSubmit={save}>
            <label className={styles.field}>
              <span className={styles.label}>Name</span>
              <input className={styles.input} value={draft.name} maxLength={100} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Netflix" required />
            </label>
            <div className={styles.row}>
              <label className={styles.field}>
                <span className={styles.label}>Amount</span>
                <input className={styles.input} type="number" inputMode="decimal" min="0.01" step="0.01" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} required />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>Category</span>
                <select className={styles.select} value={draft.categoryId} onChange={(e) => setDraft({ ...draft, categoryId: e.target.value })}>
                  {categories.map((c) => (
                    <option key={c.userExpenseCategoryId} value={String(c.userExpenseCategoryId)}>
                      {c.userExpenseCategoryName}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className={styles.row}>
              <label className={styles.field}>
                <span className={styles.label}>Repeats</span>
                <select className={styles.select} value={draft.frequency} onChange={(e) => setDraft({ ...draft, frequency: e.target.value as Frequency })}>
                  <option value="MONTHLY">Monthly</option>
                  <option value="WEEKLY">Weekly</option>
                  <option value="YEARLY">Yearly</option>
                </select>
              </label>
              {draft.frequency === 'WEEKLY' ? (
                <label className={styles.field}>
                  <span className={styles.label}>On</span>
                  <select className={styles.select} value={draft.dayOfWeek} onChange={(e) => setDraft({ ...draft, dayOfWeek: e.target.value })}>
                    {WEEKDAYS.map((d, i) => (
                      <option key={d} value={String(i + 1)}>{d}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <>
                  {draft.frequency === 'YEARLY' && (
                    <label className={styles.field}>
                      <span className={styles.label}>Month</span>
                      <select className={styles.select} value={draft.monthOfYear} onChange={(e) => setDraft({ ...draft, monthOfYear: e.target.value })}>
                        {MONTHS.map((m, i) => (
                          <option key={m} value={String(i + 1)}>{m}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className={styles.field}>
                    <span className={styles.label}>Day</span>
                    <select className={styles.select} value={draft.dayOfMonth} onChange={(e) => setDraft({ ...draft, dayOfMonth: e.target.value })}>
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={String(d)}>{d}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}
            </div>
            {draft.frequency !== 'WEEKLY' && Number(draft.dayOfMonth) > 28 && (
              <span className={styles.hint}>In shorter months it posts on the last day.</span>
            )}
            <div className={styles.row}>
              <label className={styles.field}>
                <span className={styles.label}>Starts</span>
                <input className={styles.input} type="date" value={draft.startDate} onChange={(e) => setDraft({ ...draft, startDate: e.target.value })} required />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>Ends (optional)</span>
                <input className={styles.input} type="date" value={draft.endDate} min={draft.startDate} onChange={(e) => setDraft({ ...draft, endDate: e.target.value })} />
              </label>
            </div>
            <span className={styles.hint}>Only dates from today onwards are added; earlier ones are not filled in.</span>
            {error && <p className={styles.error}>{error}</p>}
            <div className={styles.dialogActions}>
              <button type="button" className={styles.secondary} onClick={() => setDraft(null)}>
                Cancel
              </button>
              <button type="submit" className={styles.primary} disabled={saving}>
                {saving ? 'Saving…' : draft.id == null ? 'Add recurring' : 'Save changes'}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  )
}
