import { useEffect, useRef, useState, type ReactElement } from 'react'
import { ChevronDown, Eye, EyeOff, GripVertical, Repeat, RotateCcw, Settings } from 'lucide-react'
import type { UserExpense, UserExpenseCategory } from '../../types/app'
import { dayName } from '../analytics/period'
import feature from '../features/Feature.module.css'
import { isPaid, paidEarlier, unpaidGroups, type Upcoming } from './home'
import PlannedExpensesModal from './PlannedExpensesModal'
import type { PlanGroup } from './useHomeData'
import page from './Dashboard.module.css'
import styles from './PlannedExpenses.module.css'

/** Whether paid items are left out of the list, kept on this device */
const HIDE_PAID_KEY = 'dashboard:to-pay-hide-paid'
const storedHidePaid = () => {
  try {
    return window.localStorage.getItem(HIDE_PAID_KEY) === '1'
  } catch {
    return false
  }
}

type Props = {
  month: string
  today: string
  plans: UserExpense[]
  groups: PlanGroup[]
  coming: Upcoming[]
  due: number
  saving: ReadonlySet<string>
  money: (n: number) => string
  categories: UserExpenseCategory[]
  onPaid: (plan: UserExpense) => Promise<void>
  onPayDue: (item: Upcoming) => Promise<void>
  onUnpaid: (plans: UserExpense[]) => Promise<void>
  onMove: (from: string, to: string) => void
  onAdd: (p: { userExpenseName: string; userExpenseCategoryId: string | number; amount: number }) => Promise<void>
  onEdit: (p: { id: string | number; userExpenseName: string; amount: number }) => Promise<void>
  onDelete: (id: string | number) => Promise<void>
}

/** What is still to be paid this month: plans to tick off, and recurring expenses that add themselves. */
export default function PlannedExpenses({ month, today, plans, groups, coming, due, saving, money, categories, onPaid, onPayDue, onUnpaid, onMove, onAdd, onEdit, onDelete }: Props): ReactElement {
  const paid = plans.filter(isPaid)
  const allPaid = plans.length > 0 && paid.length === plans.length
  const stale = paidEarlier(plans, today)
  const dueToday = coming.filter((u) => u.date <= today)
  const later = coming.filter((u) => u.date > today)
  const [open, setOpen] = useState(!allPaid)
  const [hidePaid, setHidePaid] = useState(storedHidePaid)
  // Once everything is paid there is nothing else to list, so the choice rests until the next month
  const canHide = open && paid.length > 0 && !allPaid
  const hiding = canHide && hidePaid
  const listed = hiding ? unpaidGroups(groups) : groups
  const [managing, setManaging] = useState(false)
  // Ticked on this visit: these get the stamp animation, the others just show it
  const [justPaid, setJustPaid] = useState<ReadonlySet<string>>(() => new Set())
  // A short card would leave a hole beside the tall lists, so it becomes a strip across the page
  const wide = plans.length > 0 && (allPaid || !open || hiding)
  const dragged = useRef<string | null>(null)

  useEffect(() => setOpen(!allPaid), [allPaid])

  const toggleHidePaid = () => {
    const next = !hidePaid
    setHidePaid(next)
    try {
      window.localStorage.setItem(HIDE_PAID_KEY, next ? '1' : '0')
    } catch { /* the choice then lasts until the page is reloaded */ }
  }

  const reset = () => {
    if (window.confirm('Mark every planned expense as not paid? Do this when a new month starts. Expenses you already recorded stay.')) void onUnpaid(paid)
  }

  return (
    <section id="to-pay" className={`${feature.card} ${page.card} ${styles.card} ${wide ? `${page.wide} ${styles.strip}` : ''}`}>
      <header className={page.cardHead}>
        <div>
          <h2 className={page.cardTitle}>To pay in {month}</h2>
          <p className={page.note}>{due > 0 ? `${money(due)} still to pay` : plans.length > 0 ? 'Everything is paid' : 'Bills and other things you pay every month'}</p>
        </div>
        <div className={page.actions}>
          {paid.length > 0 && (
            <button type="button" className={feature.iconButton} onClick={reset} title="Mark all as not paid" aria-label="Mark all as not paid">
              <RotateCcw size={16} aria-hidden />
            </button>
          )}
          <button type="button" className={feature.iconButton} onClick={() => setManaging(true)} title="Manage planned expenses" aria-label="Manage planned expenses">
            <Settings size={17} aria-hidden />
          </button>
          {plans.length > 0 && (
            <button type="button" className={feature.iconButton} onClick={() => setOpen((o) => !o)} aria-expanded={open} title={open ? 'Hide the list' : 'Show the list'} aria-label={open ? 'Hide the list' : 'Show the list'}>
              <ChevronDown size={18} aria-hidden className={open ? styles.up : undefined} />
            </button>
          )}
        </div>
      </header>

      {stale.length > 0 && (
        <div className={styles.stale}>
          <p>{stale.length === 1 ? `${stale[0].userExpenseName} was` : `${stale.length} of these were`} marked paid in an earlier month, so {stale.length === 1 ? 'it is' : 'they are'} missing from what is still to pay.</p>
          <button type="button" className={feature.secondary} disabled={stale.some((p) => saving.has(String(p.userExpensesId)))} onClick={() => void onUnpaid(stale)}>Start {month}</button>
        </div>
      )}

      {plans.length > 0 && (
        <div className={styles.progress}>
          <div className={feature.track} role="progressbar" aria-label="Planned expenses paid" aria-valuemin={0} aria-valuemax={plans.length} aria-valuenow={paid.length}>
            <div className={`${feature.fill} ${feature.fillDone}`} style={{ width: `${(paid.length / plans.length) * 100}%` }} />
          </div>
          <span className={page.note}>{paid.length} of {plans.length} paid</span>
          {canHide && (
            <button type="button" className={styles.filter} onClick={toggleHidePaid}>
              {hidePaid ? <Eye size={15} aria-hidden /> : <EyeOff size={15} aria-hidden />}
              {hidePaid ? 'Show paid' : 'Hide paid'}
            </button>
          )}
        </div>
      )}

      {plans.length === 0 && coming.length === 0 && (
        <div className={styles.none}>
          <p className={page.note}>Add rent, bills or an EMI, and tick each one off when you pay it. It is then added to your expenses.</p>
          <button type="button" className={feature.secondary} onClick={() => setManaging(true)}>Add planned expenses</button>
        </div>
      )}

      {((open && groups.length > 0) || coming.length > 0) && (
        <div className={styles.groups}>
          {dueToday.length > 0 && (
            <div className={styles.group}>
              <div className={styles.groupHead}>
                <Repeat size={14} aria-hidden className={styles.grip} />
                <h3>Due today</h3>
              </div>
              <p className={`${page.note} ${styles.dueNote}`}>{dueToday.length === 1 ? 'Mark it paid once the money is gone. Otherwise it is' : 'Mark each one paid once the money is gone. The rest are'} added to your expenses automatically at the end of today.</p>
              <ul className={page.list}>
                {dueToday.map((u) => (
                  <li key={u.id}>
                    <span className={page.rowName}>{u.name}</span>
                    <span className={feature.num}>{money(u.amount)}</span>
                    <button type="button" className={styles.pay} disabled={saving.has(u.id)} onClick={() => void onPayDue(u)} aria-label={`Mark ${u.name} as paid`}>
                      {saving.has(u.id) ? 'Saving…' : 'Mark paid'}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {open && listed.map((g) => (
            <div
              key={g.categoryId}
              className={styles.group}
              onDragOver={(e) => dragged.current && e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                if (dragged.current) onMove(dragged.current, g.categoryId)
                dragged.current = null
              }}
            >
              <div
                className={styles.groupHead}
                draggable={groups.length > 1}
                onDragStart={(e) => { dragged.current = g.categoryId; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', g.categoryName) }}
                onDragEnd={() => { dragged.current = null }}
                title={groups.length > 1 ? 'Drag to reorder' : undefined}
              >
                {groups.length > 1 && <GripVertical size={14} aria-hidden className={styles.grip} />}
                <h3>{g.categoryName}</h3>
              </div>
              <ul className={page.list}>
                {g.expenses.map((plan) => {
                  const id = String(plan.userExpensesId)
                  const done = isPaid(plan)
                  const busy = saving.has(id)
                  return (
                    <li key={id} className={done ? styles.paid : undefined}>
                      <span className={page.rowName}>{plan.userExpenseName}</span>
                      <span className={feature.num}>{money(Number(plan.amount) || 0)}</span>
                      {done ? (
                        <span className={`${styles.stamp} ${justPaid.has(id) ? styles.stampIn : ''}`}>Paid</span>
                      ) : (
                        <button
                          type="button"
                          className={styles.pay}
                          disabled={busy}
                          onClick={() => {
                            setJustPaid((s) => new Set(s).add(id))
                            void onPaid(plan)
                          }}
                          aria-label={`Mark ${plan.userExpenseName} as paid`}
                        >
                          {busy ? 'Saving…' : 'Mark paid'}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}

          {later.length > 0 && (
            <div className={styles.group}>
              <div className={styles.groupHead}>
                <Repeat size={14} aria-hidden className={styles.grip} />
                <h3>Added automatically</h3>
              </div>
              <ul className={page.list}>
                {later.map((u) => (
                  <li key={u.id}>
                    <span className={page.rowName}>{u.name}</span>
                    <span className={feature.num}>{money(u.amount)}</span>
                    <span className={styles.on}>{dayName(u.date)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <PlannedExpensesModal open={managing} onClose={() => setManaging(false)} groupedUserExpenses={groups} expenseCategories={categories} formatCurrency={money} onAdd={onAdd} onEdit={onEdit} onDelete={onDelete} />
    </section>
  )
}
