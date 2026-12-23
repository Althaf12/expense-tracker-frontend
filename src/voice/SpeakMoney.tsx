import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react'
import { Trash2 } from 'lucide-react'
import { addExpense, addIncome, matchCategoryRule } from '../api'
import { useAppDataContext } from '../context/AppDataContext'
import Dialog from '../pages/features/Dialog'
import { useSignedIn } from '../pages/features/useSignedIn'
import type { UserExpenseCategory } from '../types/app'
import { friendlyErrorMessage } from '../utils/format'
import { guessCategory, type PastExpense } from './guessCategory'
import { amendEntry, parseSpokenMoney, type EntryKind, type SpokenEntry } from './spokenMoney'
import { useSpeech } from './useSpeech'
import VoicePanel from './VoicePanel'
import styles from './SpeakMoney.module.css'

type Props = {
  /** What a sentence means when it does not say: the page it was opened from */
  kind: EntryKind
  /** Typed in the bar already; the microphone then waits for a tap */
  text?: string
  onAdded: (kinds: EntryKind[]) => void
  onClose: () => void
}

type Row = Omit<SpokenEntry, 'amount'> & {
  key: number
  amount: string
  /** The category is our guess, not the user's choice */
  guessed: boolean
}

type Question = { row: Row; field: 'amount' | 'name' | 'category' }

let nextKey = 1

const amountOf = (row: Row): number | null => {
  const value = Number(row.amount)
  return row.amount.trim() && Number.isFinite(value) && value > 0 ? value : null
}

const toEntry = (row: Row): SpokenEntry => ({ ...row, amount: amountOf(row) })

function firstQuestion(rows: Row[]): Question | null {
  for (const row of rows) {
    if (amountOf(row) === null) return { row, field: 'amount' }
    if (!row.name.trim()) return { row, field: 'name' }
    if (row.kind === 'expense' && !row.category) return { row, field: 'category' }
  }
  return null
}

function ask({ row, field }: Question): string {
  const name = row.name.trim()
  if (field === 'amount') return name ? `How much was “${name}”?` : 'How much was it?'
  if (field === 'name') return row.kind === 'income' ? `Where did the ${row.amount} come from?` : `What was the ${row.amount} for?`
  return row.unknownCategory ? `You have no category called “${row.unknownCategory}”. Which one is “${name}”?` : `Which category is “${name}”?`
}

/** Names the month too: the lists open on one month, so a new entry may not be in view. */
function addedMessage(rows: Row[]): string {
  if (rows.length > 1) return `${rows.length} entries added.`
  const [year, month] = rows[0].date.split('-').map(Number)
  const when = new Date(year, month - 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })
  return `${rows[0].kind === 'income' ? 'Income' : 'Expense'} added to ${when}.`
}

/**
 * Say or type expenses and income, check what was understood, add them. The sentence is read by the rules in
 * spokenMoney.ts, on this device.
 */
export default function SpeakMoney({ kind, text, onAdded, onClose }: Props): ReactElement {
  const { session, setStatus, ensureExpenseCategories, expensesCache, reloadExpensesCache, reloadIncomesCache } = useAppDataContext()
  const signedIn = !useSignedIn().isGuest
  const [categories, setCategories] = useState<UserExpenseCategory[] | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [said, setSaid] = useState<string | null>(null)
  const [missed, setMissed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    ensureExpenseCategories()
      .then((found) => live && setCategories(found.filter((c) => c.status === 'A')))
      .catch(() => live && setCategories([]))
    return () => {
      live = false
    }
  }, [ensureExpenseCategories])

  const names = useMemo(() => (categories ?? []).map((c) => c.userExpenseCategoryName), [categories])
  const past = useMemo<PastExpense[]>(() => {
    const byId = new Map((categories ?? []).map((c) => [String(c.userExpenseCategoryId), c.userExpenseCategoryName]))
    return expensesCache.map((e) => ({
      name: e.expenseName ?? '',
      category: byId.get(String(e.userExpenseCategoryId ?? e.expenseCategoryId)) ?? e.expenseCategoryName ?? '',
    }))
  }, [expensesCache, categories])

  const change = useCallback((key: number, changes: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...changes } : r))), [])

  /** Fills an empty category: from this page's knowledge at once, then from the user's own rules, which win. */
  const withCategory = useCallback(
    (row: Row): Row => {
      if (row.kind === 'income' || row.unknownCategory || (row.category && !row.guessed) || !row.name.trim()) return row
      if (signedIn && session) {
        matchCategoryRule(session.userId, row.name)
          .then((id) => {
            const rule = id === null ? undefined : categories?.find((c) => String(c.userExpenseCategoryId) === String(id))
            if (!rule) return
            setRows((all) =>
              all.map((r) => (r.key === row.key && r.name === row.name && (r.guessed || !r.category) ? { ...r, category: rule.userExpenseCategoryName, guessed: true } : r)),
            )
          })
          .catch(() => undefined)
      }
      const category = guessCategory(row.name, names, past)
      return { ...row, category, guessed: category !== null }
    },
    [signedIn, session, categories, names, past],
  )

  const question = firstQuestion(rows)

  const hear = useCallback(
    (words: string) => {
      setSaid(words)
      setError(null)
      const context = { kind, categories: names }
      const asked = firstQuestion(rows)
      const target = asked?.row ?? rows[rows.length - 1]
      const amended = target && amendEntry(toEntry(target), words, asked?.field ?? null, context)
      if (target && amended) {
        setMissed(false)
        const chosen = amended.category !== target.category || amended.unknownCategory !== target.unknownCategory
        const next: Row = { ...target, ...amended, amount: amended.amount === null ? '' : String(amended.amount), guessed: chosen ? false : target.guessed }
        const filled = withCategory(next)
        setRows(rows.map((r) => (r.key === target.key ? filled : r)))
        return
      }
      const found = parseSpokenMoney(words, context)
      setMissed(!found.length)
      const added = found.map((e) => withCategory({ ...e, key: nextKey++, amount: e.amount === null ? '' : String(e.amount), guessed: false }))
      setRows([...rows, ...added])
    },
    [rows, kind, names, withCategory],
  )

  const speech = useSpeech(hear)
  const { status, start } = speech
  const [opened, setOpened] = useState(false)
  useEffect(() => {
    if (opened || !categories) return
    if (text) {
      setOpened(true)
      hear(text)
    } else if (status !== 'checking') {
      setOpened(true)
      // Safari opens the microphone only soon after a tap; if that has passed, the user taps once more
      if (status === 'idle' && navigator.userActivation?.isActive !== false) start()
    }
  }, [opened, categories, text, hear, status, start])

  const addAll = async () => {
    if (!session || !rows.length || question || busy) return
    setBusy(true)
    setError(null)
    // One at a time, so a failure leaves only the ones not yet added
    let left = rows
    const done: EntryKind[] = []
    let failure: string | null = null
    try {
      for (const row of rows) {
        const amount = amountOf(row)!
        if (row.kind === 'income') {
          const [year, month, day] = row.date.split('-').map(Number)
          const monthName = new Date(year, month - 1, day).toLocaleString('en-US', { month: 'long' })
          await addIncome({ userId: session.userId, source: row.name.trim(), amount, receivedDate: row.date, month: monthName, year })
        } else {
          const category = categories!.find((c) => c.userExpenseCategoryName === row.category)!
          await addExpense({
            userId: session.userId,
            userExpenseCategoryId: category.userExpenseCategoryId,
            expenseAmount: amount,
            expenseDate: row.date,
            expenseName: row.name.trim(),
          })
        }
        done.push(row.kind)
        left = left.filter((r) => r.key !== row.key)
      }
    } catch (err) {
      failure = friendlyErrorMessage(err instanceof Error ? err.message : String(err), 'adding the entry')
    }
    if (done.length) {
      await Promise.all([
        done.includes('expense') ? reloadExpensesCache(session.userId) : null,
        done.includes('income') ? reloadIncomesCache(session.userId) : null,
      ]).catch(() => undefined)
      onAdded(done)
    }
    setBusy(false)
    if (failure) {
      setRows(left)
      setError(failure)
      return
    }
    setStatus({ type: 'success', message: addedMessage(rows) })
    onClose()
  }

  const prompt = question
    ? ask(question)
    : missed
      ? 'That was not clear. Try “Spent 250 on groceries yesterday”.'
      : rows.length
        ? 'Say another one, or a change such as “make it 300”.'
        : kind === 'income'
          ? 'Say what came in, and from where.'
          : 'Say what you spent, and on what.'

  return (
    <Dialog title={kind === 'income' ? 'Speak an income' : 'Speak an expense'} onClose={onClose}>
      <div className={styles.body}>
        <VoicePanel
          speech={speech}
          prompt={prompt}
          asking={!!question}
          onSay={hear}
          examples={
            !rows.length &&
            (kind === 'income' ? (
              <>
                <span>“Received salary of 50,000 today”</span>
                <span>“Got 500 from Ravi yesterday”</span>
              </>
            ) : (
              <>
                <span>“Spent 250 on groceries and 100 on auto yesterday”</span>
                <span>“Paid 1,450 for the electricity bill”</span>
              </>
            ))
          }
        />
        {said && <p className={styles.said}>Heard: “{said}”</p>}

        {rows.map((row) => (
          <div key={row.key} className={styles.entry}>
            <div className={styles.top}>
              <select
                className={styles.kind}
                value={row.kind}
                aria-label="Expense or income"
                onChange={(e) => {
                  const next = e.target.value as EntryKind
                  setRows(rows.map((r) => (r.key === row.key ? withCategory({ ...r, kind: next, category: null, unknownCategory: null, guessed: false }) : r)))
                }}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <button type="button" className={styles.remove} onClick={() => setRows(rows.filter((r) => r.key !== row.key))} aria-label="Remove this entry" title="Remove">
                <Trash2 size={16} strokeWidth={1.5} />
              </button>
            </div>
            <div className={styles.fields}>
              <label className={styles.wide}>
                <span>{row.kind === 'income' ? 'Source' : 'Expense'}</span>
                <input
                  value={row.name}
                  onChange={(e) => change(row.key, { name: e.target.value })}
                  onBlur={() => !row.category && setRows((all) => all.map((r) => (r.key === row.key ? withCategory(r) : r)))}
                  placeholder={row.kind === 'income' ? 'Salary, freelance, rent...' : 'What did you spend on?'}
                  maxLength={100}
                  aria-invalid={!row.name.trim()}
                />
              </label>
              <label>
                <span>Amount</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={row.amount}
                  onChange={(e) => change(row.key, { amount: e.target.value })}
                  aria-invalid={amountOf(row) === null}
                />
              </label>
              <label>
                <span>{row.kind === 'income' ? 'Received date' : 'Date'}</span>
                <input type="date" value={row.date} onChange={(e) => e.target.value && change(row.key, { date: e.target.value })} />
              </label>
              {row.kind === 'expense' && (
                <label className={styles.wide}>
                  <span>{row.guessed ? 'Category (our guess, change it if needed)' : 'Category'}</span>
                  <select
                    value={row.category ?? ''}
                    onChange={(e) => change(row.key, { category: e.target.value || null, unknownCategory: null, guessed: false })}
                    aria-invalid={!row.category}
                  >
                    <option value="">Choose a category</option>
                    {names.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>
        ))}

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <button type="button" className={styles.secondary} onClick={onClose}>
            Cancel
          </button>
          {rows.length > 0 && (
            <button type="button" className={styles.primary} onClick={() => void addAll()} disabled={busy || !!question}>
              {busy ? 'Adding…' : rows.length > 1 ? `Add ${rows.length} entries` : rows[0].kind === 'income' ? 'Add income' : 'Add expense'}
            </button>
          )}
        </div>
      </div>
    </Dialog>
  )
}
