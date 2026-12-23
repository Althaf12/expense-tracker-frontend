import { useCallback, useEffect, useState, type FormEvent, type ReactElement } from 'react'
import { CheckCircle2, Minus, Pencil, Plus, Target, Trash2 } from 'lucide-react'
import {
  addGoalContribution,
  apiErrorMessage,
  createGoal,
  deleteGoal,
  deleteGoalContribution,
  fetchGoals,
  updateGoal,
} from '../../api'
import type { Goal } from '../../types/app'
import { usePreferences } from '../../context/PreferencesContext'
import { useNotifications } from '../../context/NotificationsContext'
import Dialog from '../features/Dialog'
import SignInPanel from '../features/SignInPanel'
import { MONTHS, shortDate, todayIso, useSignedIn } from '../features/useSignedIn'
import styles from '../features/Feature.module.css'

type GoalDraft = { id: number | null; name: string; targetAmount: string; targetDate: string }
type MoneyDraft = { goal: Goal; withdraw: boolean; amount: string; date: string; note: string }

function monthName(iso: string): string {
  const [y, m] = iso.split('-').map(Number)
  return `${MONTHS[m - 1]} ${y}`
}

export default function Goals(): ReactElement {
  const { userId, isGuest } = useSignedIn()
  const { formatCurrency } = usePreferences()
  const { addNotification } = useNotifications()
  const [goals, setGoals] = useState<Goal[] | null>(null)
  const [goalDraft, setGoalDraft] = useState<GoalDraft | null>(null)
  const [moneyDraft, setMoneyDraft] = useState<MoneyDraft | null>(null)
  const [history, setHistory] = useState<Goal | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    if (isGuest) return
    try {
      setGoals(await fetchGoals(userId))
    } catch (e) {
      addNotification({ type: 'error', message: apiErrorMessage(e, 'Goals could not be loaded. Try again.') })
    }
  }, [userId, isGuest, addNotification])

  useEffect(() => {
    void load()
  }, [load])

  if (isGuest) return <SignInPanel feature="Goals" />

  const replace = (g: Goal) => {
    setGoals((prev) => (prev ?? []).map((x) => (x.id === g.id ? g : x)))
    setHistory((h) => (h && h.id === g.id ? g : h))
  }

  const saveGoal = async (e: FormEvent) => {
    e.preventDefault()
    if (!goalDraft) return
    if (!goalDraft.name.trim()) return setError('Give the goal a name, for example Bike.')
    if (!(Number(goalDraft.targetAmount) > 0)) return setError('Enter a target more than zero.')
    setSaving(true)
    try {
      const input = { name: goalDraft.name.trim(), targetAmount: Number(goalDraft.targetAmount), targetDate: goalDraft.targetDate || null }
      if (goalDraft.id == null) await createGoal(userId, input)
      else await updateGoal(userId, goalDraft.id, input)
      addNotification({ type: 'success', message: goalDraft.id == null ? `${input.name} added` : `${input.name} saved` })
      setGoalDraft(null)
      await load()
    } catch (err) {
      setError(apiErrorMessage(err, 'The goal could not be saved. Try again.'))
    } finally {
      setSaving(false)
    }
  }

  const saveMoney = async (e: FormEvent) => {
    e.preventDefault()
    if (!moneyDraft) return
    const amount = Number(moneyDraft.amount)
    if (!(amount > 0)) return setError('Enter an amount more than zero.')
    setSaving(true)
    try {
      const g = await addGoalContribution(userId, moneyDraft.goal.id, {
        amount: moneyDraft.withdraw ? -amount : amount,
        date: moneyDraft.date,
        note: moneyDraft.note.trim() || undefined,
      })
      replace(g)
      addNotification({ type: 'success', message: moneyDraft.withdraw ? `Took ${formatCurrency(amount)} out of ${g.name}` : `Added ${formatCurrency(amount)} to ${g.name}` })
      setMoneyDraft(null)
    } catch (err) {
      setError(apiErrorMessage(err, 'It could not be saved. Try again.'))
    } finally {
      setSaving(false)
    }
  }

  const removeGoal = async (g: Goal) => {
    if (!window.confirm(`Delete the goal ${g.name} and its history?`)) return
    try {
      await deleteGoal(userId, g.id)
      addNotification({ type: 'success', message: `${g.name} deleted` })
      await load()
    } catch (err) {
      addNotification({ type: 'error', message: apiErrorMessage(err, 'The goal could not be deleted. Try again.') })
    }
  }

  const removeEntry = async (g: Goal, contributionId: number) => {
    try {
      replace(await deleteGoalContribution(userId, g.id, contributionId))
    } catch (err) {
      addNotification({ type: 'error', message: apiErrorMessage(err, 'The entry could not be removed. Try again.') })
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>Savings goals</h1>
          <p className={styles.subtitle}>Put money aside for something and see how much a month gets you there. Goals do not change your balance.</p>
        </div>
        <button type="button" className={styles.primary} onClick={() => { setError(null); setGoalDraft({ id: null, name: '', targetAmount: '', targetDate: '' }) }}>
          <Plus size={16} aria-hidden /> New goal
        </button>
      </header>

      {goals == null ? (
        <p className={styles.muted}>Loading goals…</p>
      ) : goals.length === 0 ? (
        <div className={`${styles.card} ${styles.empty}`}>
          <Target size={28} aria-hidden />
          <span>No goals yet. A bike, a trip, an emergency fund: add one and track what you put aside.</span>
        </div>
      ) : (
        <div className={styles.grid}>
          {goals.map((g) => {
            const share = g.targetAmount > 0 ? Math.min(100, (g.saved / g.targetAmount) * 100) : 0
            return (
              <article key={g.id} className={styles.card} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <div className={styles.grow}>
                    <h2 className={styles.cardTitle} style={{ margin: 0 }}>{g.name}</h2>
                    <span className={styles.rowMeta}>
                      {g.targetDate ? `By ${monthName(g.targetDate)}` : 'No date set'}
                    </span>
                  </div>
                  <button type="button" className={styles.iconButton} aria-label={`Edit ${g.name}`} onClick={() => { setError(null); setGoalDraft({ id: g.id, name: g.name, targetAmount: String(g.targetAmount), targetDate: g.targetDate ?? '' }) }}>
                    <Pencil size={16} aria-hidden />
                  </button>
                  <button type="button" className={styles.iconButton} aria-label={`Delete ${g.name}`} onClick={() => void removeGoal(g)}>
                    <Trash2 size={16} aria-hidden />
                  </button>
                </div>
                <div>
                  <span className={styles.statValue}>{formatCurrency(g.saved)}</span>
                  <span className={`${styles.muted} ${styles.num}`}> of {formatCurrency(g.targetAmount)}</span>
                </div>
                <div className={styles.track} role="progressbar" aria-label={`${g.name} saved`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share)}>
                  <div className={`${styles.fill} ${g.reached ? styles.fillDone : ''}`} style={{ width: `${share}%` }} />
                </div>
                {g.reached ? (
                  <span className={`${styles.badge} ${styles.badgeDone}`}>
                    <CheckCircle2 size={14} aria-hidden /> Reached
                  </span>
                ) : (
                  <span className={`${styles.small} ${styles.muted}`}>
                    {formatCurrency(g.targetAmount - g.saved)} to go
                    {g.perMonthNeeded != null && g.targetDate ? ` · ${formatCurrency(g.perMonthNeeded)} a month to reach it by ${MONTHS[Number(g.targetDate.split('-')[1]) - 1]}` : ''}
                  </span>
                )}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: 'auto' }}>
                  <button type="button" className={styles.secondary} onClick={() => { setError(null); setMoneyDraft({ goal: g, withdraw: false, amount: '', date: todayIso(), note: '' }) }}>
                    <Plus size={16} aria-hidden /> Add money
                  </button>
                  <button type="button" className={styles.ghost} disabled={g.saved <= 0} onClick={() => { setError(null); setMoneyDraft({ goal: g, withdraw: true, amount: '', date: todayIso(), note: '' }) }}>
                    <Minus size={16} aria-hidden /> Take out
                  </button>
                  {g.contributions.length > 0 && (
                    <button type="button" className={styles.ghost} onClick={() => setHistory(g)}>
                      History ({g.contributions.length})
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {goalDraft && (
        <Dialog title={goalDraft.id == null ? 'New goal' : `Edit ${goalDraft.name || 'goal'}`} onClose={() => setGoalDraft(null)}>
          <form className={styles.form} onSubmit={saveGoal}>
            <label className={styles.field}>
              <span className={styles.label}>Name</span>
              <input className={styles.input} value={goalDraft.name} maxLength={100} placeholder="Bike" onChange={(e) => setGoalDraft({ ...goalDraft, name: e.target.value })} required />
            </label>
            <div className={styles.row}>
              <label className={styles.field}>
                <span className={styles.label}>Target</span>
                <input className={styles.input} type="number" inputMode="decimal" min="0.01" step="0.01" value={goalDraft.targetAmount} onChange={(e) => setGoalDraft({ ...goalDraft, targetAmount: e.target.value })} required />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>By (optional)</span>
                <input className={styles.input} type="date" value={goalDraft.targetDate} onChange={(e) => setGoalDraft({ ...goalDraft, targetDate: e.target.value })} />
              </label>
            </div>
            {error && <p className={styles.error}>{error}</p>}
            <div className={styles.dialogActions}>
              <button type="button" className={styles.secondary} onClick={() => setGoalDraft(null)}>Cancel</button>
              <button type="submit" className={styles.primary} disabled={saving}>{saving ? 'Saving…' : goalDraft.id == null ? 'Add goal' : 'Save changes'}</button>
            </div>
          </form>
        </Dialog>
      )}

      {moneyDraft && (
        <Dialog title={moneyDraft.withdraw ? `Take money out of ${moneyDraft.goal.name}` : `Add money to ${moneyDraft.goal.name}`} onClose={() => setMoneyDraft(null)}>
          <form className={styles.form} onSubmit={saveMoney}>
            <div className={styles.row}>
              <label className={styles.field}>
                <span className={styles.label}>Amount</span>
                <input className={styles.input} type="number" inputMode="decimal" min="0.01" step="0.01" value={moneyDraft.amount} onChange={(e) => setMoneyDraft({ ...moneyDraft, amount: e.target.value })} required />
                {moneyDraft.withdraw && <span className={styles.hint}>Up to {formatCurrency(moneyDraft.goal.saved)}</span>}
              </label>
              <label className={styles.field}>
                <span className={styles.label}>Date</span>
                <input className={styles.input} type="date" value={moneyDraft.date} onChange={(e) => setMoneyDraft({ ...moneyDraft, date: e.target.value })} required />
              </label>
            </div>
            <label className={styles.field}>
              <span className={styles.label}>Note (optional)</span>
              <input className={styles.input} value={moneyDraft.note} maxLength={100} onChange={(e) => setMoneyDraft({ ...moneyDraft, note: e.target.value })} />
            </label>
            {error && <p className={styles.error}>{error}</p>}
            <div className={styles.dialogActions}>
              <button type="button" className={styles.secondary} onClick={() => setMoneyDraft(null)}>Cancel</button>
              <button type="submit" className={styles.primary} disabled={saving}>{saving ? 'Saving…' : moneyDraft.withdraw ? 'Take out' : 'Add money'}</button>
            </div>
          </form>
        </Dialog>
      )}

      {history && (
        <Dialog title={`${history.name}: history`} onClose={() => setHistory(null)}>
          <ul className={styles.list}>
            {history.contributions.map((c) => (
              <li key={c.id} className={styles.listRow}>
                <div className={styles.grow}>
                  <div className={styles.num} style={{ fontWeight: 600 }}>
                    {c.amount < 0 ? `Took out ${formatCurrency(-c.amount)}` : `Added ${formatCurrency(c.amount)}`}
                  </div>
                  <div className={styles.rowMeta}>{shortDate(c.date)}{c.note ? ` · ${c.note}` : ''}</div>
                </div>
                <button type="button" className={styles.iconButton} aria-label="Remove entry" onClick={() => void removeEntry(history, c.id)}>
                  <Trash2 size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </div>
  )
}
