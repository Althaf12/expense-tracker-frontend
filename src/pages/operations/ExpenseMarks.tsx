import type { ReactElement } from 'react'
import { Paperclip, Repeat, ShieldCheck } from 'lucide-react'
import type { Expense } from '../../types/app'
import styles from './ExpenseFeatures.module.css'

/** Small marks after an expense name: added by a recurring expense, attachments, warranties, tags. */
export default function ExpenseMarks({ expense, onOpen }: { expense: Expense; onOpen: () => void }): ReactElement | null {
  const tags = expense.tags ?? []
  const receipts = expense.receiptCount ?? 0
  const warranties = expense.warrantyCount ?? 0
  if (!expense.recurring && receipts === 0 && warranties === 0 && tags.length === 0) return null
  return (
    <span className={styles.marks}>
      {expense.recurring && (
        <span className={styles.mark} title="Added by a recurring expense" role="img" aria-label="Added by a recurring expense">
          <Repeat size={12} aria-hidden />
        </span>
      )}
      {receipts > 0 && (
        <button type="button" className={styles.markButton} onClick={onOpen} aria-label={`${receipts} ${receipts === 1 ? 'attachment' : 'attachments'}`}>
          <Paperclip size={12} aria-hidden />
          {receipts}
        </button>
      )}
      {warranties > 0 && (
        <button type="button" className={styles.markButton} onClick={onOpen} title="Has a warranty" aria-label="Has a warranty">
          <ShieldCheck size={12} aria-hidden />
        </button>
      )}
      {tags.map((t) => (
        <span key={t} className={styles.miniTag}>{t}</span>
      ))}
    </span>
  )
}
