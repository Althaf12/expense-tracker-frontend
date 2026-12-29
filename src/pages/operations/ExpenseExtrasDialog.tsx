import { useState, type ReactElement } from 'react'
import { apiErrorMessage, updateExpense } from '../../api'
import type { Expense } from '../../types/app'
import Dialog from '../features/Dialog'
import shared from '../features/Feature.module.css'
import ExpenseAttachments from './ExpenseAttachments'
import TagInput from './TagInput'

type Props = {
  expense: Expense
  userId: string
  tagSuggestions: string[]
  onClose: () => void
  /** Called after any saved change, so the list can reload */
  onChanged: () => void
}

/** Tags, attachments and warranties of one expense. Tags save with the button; the rest saves as it is added. */
export default function ExpenseExtrasDialog({ expense, userId, tagSuggestions, onClose, onChanged }: Props): ReactElement {
  const expenseId = expense.expensesId ?? expense.expenseId
  const [initialTags] = useState(expense.tags ?? [])
  const [tags, setTags] = useState<string[]>(initialTags)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const tagsChanged = tags.join('\n') !== initialTags.join('\n')

  const saveTags = async () => {
    if (expenseId == null) return
    setBusy(true)
    setError('')
    try {
      await updateExpense({ expensesId: expenseId, userId, tags })
      onChanged()
      onClose()
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not save the tags.'))
    } finally {
      setBusy(false)
    }
  }

  const name = expense.expenseName ?? expense.description ?? 'Expense'

  return (
    <Dialog title={name} onClose={onClose}>
      <div className={shared.form}>
        <TagInput value={tags} onChange={setTags} suggestions={tagSuggestions} />
        {expenseId != null && (
          <ExpenseAttachments expenseId={expenseId} userId={userId} name={name} purchaseDate={expense.expenseDate ?? ''} onChanged={onChanged} />
        )}

        {error && <p className={shared.error} role="alert">{error}</p>}

        <div className={shared.dialogActions}>
          <button type="button" className={shared.secondary} onClick={onClose} disabled={busy}>
            {tagsChanged ? 'Cancel' : 'Close'}
          </button>
          {tagsChanged && (
            <button type="button" className={shared.primary} onClick={() => void saveTags()} disabled={busy}>
              Save tags
            </button>
          )}
        </div>
      </div>
    </Dialog>
  )
}
