import type { ReactElement } from 'react'
import { usePreferences } from '../context/PreferencesContext'
import { dayName } from '../pages/analytics/period'
import type { StatementLine, StatementOption, StatementPreview } from '../types/app'
import styles from './StatementReview.module.css'

type Props = {
  preview: StatementPreview
  choices: Record<string, string>
  onChoose: (ref: string, choice: string) => void
  disabled: boolean
}

const REASONS: Record<StatementPreview['startedFrom'], (day: string) => string> = {
  LAST_UPLOAD: (day) => `Continues after your last upload (${day}).`,
  BANK_BALANCE: (day) => `Continues from your bank balance in the app, which matches ${day}.`,
  MONTH_CLOSING: (day) => `Your bank balance was not in this statement, so it continues from a month's closing balance (${day}).`,
  BEGINNING: () => 'Your last upload was not found in this statement, so every line is listed. Please check the new ones.',
}

/** The statement lines before they are added: what needs a look, what is new, and what is in the app already. */
export default function StatementReview({ preview, choices, onChoose, disabled }: Props): ReactElement {
  const { formatCurrency: money } = usePreferences()
  const of = (status: StatementLine['status']) => preview.lines.filter((l) => l.status === status)
  const check = of('CHECK'), fresh = of('NEW'), existing = of('EXISTING')
  const taken = new Map(preview.lines.map((l) => [choices[l.ref], l.ref]))

  const optionName = (o: StatementOption) => {
    const what = `${o.name || 'Refund'} ${money(o.amount)}`
    if (o.kind === 'ESTIMATE') return `${what}, expected ${dayName(o.date)}`
    if (o.kind === 'RECURRING') return `${what}, subscription due ${dayName(o.date)}`
    return `Same as ${what}, ${dayName(o.date)}`
  }

  const row = (l: StatementLine) => {
    const choice = choices[l.ref]
    return (
      <li key={l.ref} className={choice === 'SKIP' ? styles.left : undefined}>
        {l.options.length === 0 && (
          <input
            type="checkbox"
            checked={choice !== 'SKIP'}
            disabled={disabled}
            aria-label={`Add ${l.narration}, ${money(l.amount)}`}
            onChange={(e) => onChoose(l.ref, e.target.checked ? 'ADD' : 'SKIP')}
          />
        )}
        <span className={styles.name}>
          <span title={l.narration}>{l.narration}</span>
          <small>{dayName(l.date)}</small>
        </span>
        <span className={l.income ? styles.in : styles.out}>{l.income ? '+' : '−'}{money(l.amount)}</span>
        {l.options.length > 0 && (
          <select value={choice} disabled={disabled} aria-label={`What ${l.narration} is`} onChange={(e) => onChoose(l.ref, e.target.value)}>
            {l.options.map((o) => (
              <option key={o.key} value={o.key} disabled={taken.has(o.key) && taken.get(o.key) !== l.ref}>{optionName(o)}</option>
            ))}
            <option value="ADD">Add as new {l.income ? 'income' : 'expense'}</option>
            <option value="SKIP">Leave out</option>
          </select>
        )}
      </li>
    )
  }

  return (
    <div className={styles.review}>
      <p className={styles.reason}>{REASONS[preview.startedFrom](dayName(preview.startDate))}</p>
      {preview.lines.length === 0 && <p className={styles.empty}>Everything in this statement is in the app already.</p>}
      {check.length > 0 && (
        <section>
          <h3>Please check ({check.length})</h3>
          <p className={styles.hint}>These look like something the app has or expects. Keeping the match means it is counted once, with the bank's amount.</p>
          <ul>{check.map(row)}</ul>
        </section>
      )}
      {fresh.length > 0 && (
        <section>
          <h3>New ({fresh.length})</h3>
          <ul>{fresh.map(row)}</ul>
        </section>
      )}
      {existing.length > 0 && (
        <details>
          <summary>Already in the app ({existing.length})</summary>
          <p className={styles.hint}>These are not added again. Change one if it is a different payment.</p>
          <ul>{existing.map(row)}</ul>
        </details>
      )}
    </div>
  )
}
