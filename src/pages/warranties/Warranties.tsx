import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import { Paperclip, ShieldCheck } from 'lucide-react'
import { apiErrorMessage, fetchWarranties } from '../../api'
import type { Warranty } from '../../types/app'
import { useNotifications } from '../../context/NotificationsContext'
import Dialog from '../features/Dialog'
import SignInPanel from '../features/SignInPanel'
import { shortDate, todayIso, useSignedIn } from '../features/useSignedIn'
import ExpenseAttachments from '../operations/ExpenseAttachments'
import { SOON_DAYS, timeLeft, warrantyState, type WarrantyState } from './warranty'
import styles from '../features/Feature.module.css'

const GROUPS: { state: WarrantyState; label: string }[] = [
  { state: 'soon', label: `Ending in the next ${SOON_DAYS} days` },
  { state: 'active', label: 'Covered' },
  { state: 'ended', label: 'Ended' },
]

const TONE: Record<WarrantyState, string> = { soon: styles.badgeNear, active: styles.badgeDone, ended: styles.badgeOk }

export default function Warranties(): ReactElement {
  const { userId, isGuest } = useSignedIn()
  const { addNotification } = useNotifications()
  const [list, setList] = useState<Warranty[] | null>(null)
  const [open, setOpen] = useState<Warranty | null>(null)

  const load = useCallback(async () => {
    if (isGuest) return
    try {
      setList(await fetchWarranties(userId))
    } catch (e) {
      addNotification({ type: 'error', message: apiErrorMessage(e, 'Warranties could not be loaded. Try again.') })
    }
  }, [userId, isGuest, addNotification])

  useEffect(() => {
    void load()
  }, [load])

  if (isGuest) return <SignInPanel feature="Warranties" />

  const today = todayIso()
  const inState = (state: WarrantyState) => (list ?? []).filter((w) => warrantyState(w.endDate, today) === state)
  const soon = inState('soon').length

  const row = (w: Warranty, state: WarrantyState) => (
    <li key={w.id} className={styles.listRow}>
      <div className={styles.grow}>
        <div className={styles.rowTitle}>{w.product}</div>
        <div className={styles.rowMeta}>
          {state === 'ended' ? '' : `Until ${shortDate(w.endDate)} · `}bought {shortDate(w.purchaseDate)}
          {w.expenseName && w.expenseName !== w.product ? ` · ${w.expenseName}` : ''}
        </div>
      </div>
      <span className={`${styles.badge} ${TONE[state]}`}>{timeLeft(w.endDate, today)}</span>
      <button type="button" className={styles.ghost} onClick={() => setOpen(w)} aria-label={`Open warranty and attachments of ${w.product}, ${w.attachmentCount} attached`}>
        <Paperclip size={16} aria-hidden /> {w.attachmentCount}
      </button>
    </li>
  )

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>Warranties</h1>
          <p className={styles.subtitle}>
            What is still covered and until when, the soonest to end first. Add a warranty date when you add an expense, or
            from the paperclip beside one you already have.
          </p>
        </div>
      </header>

      {list != null && list.length > 0 && (
        <section className={styles.card}>
          <div className={styles.stats}>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Covered now</span>
              <span className={styles.statValue}>{soon + inState('active').length}</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Ending in {SOON_DAYS} days</span>
              <span className={`${styles.statValue} ${soon ? styles.badgeNear : ''}`} style={{ fontSize: '1.35rem' }}>{soon}</span>
            </div>
          </div>
        </section>
      )}

      <section className={styles.card}>
        {list == null ? (
          <p className={styles.muted}>Loading warranties…</p>
        ) : list.length === 0 ? (
          <div className={styles.empty}>
            <ShieldCheck size={28} aria-hidden />
            <span>No warranties yet. Open an expense, attach its receipt or warranty card and add the date it ends.</span>
            <Link className={styles.link} to="/operations/expenses">Go to expenses</Link>
          </div>
        ) : (
          GROUPS.map(({ state, label }) => {
            const items = inState(state)
            // The longest ago ended goes last
            if (state === 'ended') items.reverse()
            return items.length === 0 ? null : (
              <div key={state}>
                <p className={styles.sectionLabel}>{label}</p>
                <ul className={styles.list}>{items.map((w) => row(w, state))}</ul>
              </div>
            )
          })
        )}
      </section>

      {open && (
        <Dialog title={open.expenseName ?? open.product} onClose={() => setOpen(null)}>
          <div className={styles.form}>
            <ExpenseAttachments
              expenseId={open.expenseId}
              userId={userId}
              name={open.expenseName ?? open.product}
              purchaseDate={open.purchaseDate ?? ''}
              onChanged={() => void load()}
            />
            <div className={styles.dialogActions}>
              <button type="button" className={styles.secondary} onClick={() => setOpen(null)}>Close</button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  )
}
