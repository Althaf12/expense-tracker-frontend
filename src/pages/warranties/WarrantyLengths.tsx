import type { ReactElement } from 'react'
import styles from '../operations/ExpenseFeatures.module.css'
import { LENGTHS, addMonths } from './warranty'

/** Fills in the end date from the purchase date: 6 months, 1, 2 or 3 years. */
export default function WarrantyLengths({ from, value, onPick }: { from: string; value: string; onPick: (endDate: string) => void }): ReactElement | null {
  if (!/^\d{4}-\d\d-\d\d/.test(from)) return null
  return (
    <div className={styles.lengths} role="group" aria-label="Warranty length from the purchase date">
      {LENGTHS.map((l) => {
        const end = addMonths(from, l.months)
        return (
          <button key={l.months} type="button" className={styles.length} aria-pressed={value === end} onClick={() => onPick(end)}>
            {l.label}
          </button>
        )
      })}
    </div>
  )
}
