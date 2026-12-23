import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { Download, FileText, Trash2 } from 'lucide-react'
import { apiErrorMessage, deleteReceipt, fetchReceipts, receiptUrl, updateExpense } from '../../api'
import type { Expense, Receipt } from '../../types/app'
import Dialog from '../features/Dialog'
import shared from '../features/Feature.module.css'
import styles from './ExpenseFeatures.module.css'
import ReceiptPicker from './ReceiptPicker'
import TagInput from './TagInput'
import { attachReceipt } from './receipts'

type Props = {
  expense: Expense
  userId: string
  tagSuggestions: string[]
  onClose: () => void
  /** Called after any saved change, so the list can reload */
  onChanged: () => void
}

const MAX_RECEIPTS = 3

function sizeLabel(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** Tags and receipts of one expense. Tags save with the button; receipts save as soon as they are added. */
export default function ExpenseExtrasDialog({ expense, userId, tagSuggestions, onClose, onChanged }: Props): ReactElement {
  const expenseId = expense.expensesId ?? expense.expenseId
  const initialTags = expense.tags ?? []
  const [tags, setTags] = useState<string[]>(initialTags)
  const [receipts, setReceipts] = useState<Receipt[] | null>(null)
  const [viewing, setViewing] = useState<Receipt | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (expenseId == null) return
    try {
      setReceipts(await fetchReceipts(userId, expenseId))
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not load the receipts.'))
      setReceipts([])
    }
  }, [userId, expenseId])

  useEffect(() => {
    void load()
  }, [load])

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

  const add = async (file: File) => {
    if (expenseId == null) return
    setBusy(true)
    setError('')
    try {
      await attachReceipt(userId, expenseId, file)
      await load()
      onChanged()
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not attach the receipt.'))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (r: Receipt) => {
    if (!window.confirm('Delete this receipt? This cannot be undone.')) return
    setBusy(true)
    setError('')
    try {
      await deleteReceipt(userId, r.id)
      if (viewing?.id === r.id) setViewing(null)
      await load()
      onChanged()
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not delete the receipt.'))
    } finally {
      setBusy(false)
    }
  }

  const name = expense.expenseName ?? expense.description ?? 'Expense'
  const count = receipts?.length ?? 0

  return (
    <Dialog title={name} onClose={onClose}>
      <div className={shared.form}>
        <TagInput value={tags} onChange={setTags} suggestions={tagSuggestions} />

        <div className={styles.attach}>
          <span className={styles.tagLabel}>Receipts</span>
          {receipts === null ? (
            <span className={shared.muted}>Loading…</span>
          ) : count === 0 ? (
            <span className={shared.muted}>No receipt yet. Photos are shrunk before they are saved.</span>
          ) : (
            <div className={styles.receipts}>
              {receipts.map((r) => {
                const url = receiptUrl(r.id)
                const isPdf = r.contentType === 'application/pdf'
                return (
                  <div key={r.id} className={styles.receipt}>
                    {isPdf ? (
                      <a className={styles.thumb} href={url} target="_blank" rel="noreferrer" aria-label="Open PDF receipt">
                        <FileText size={28} aria-hidden />
                      </a>
                    ) : (
                      <button type="button" className={styles.thumb} onClick={() => setViewing(r)} aria-label="View receipt">
                        <img className={styles.thumb} src={url} alt="" loading="lazy" />
                      </button>
                    )}
                    <div className={styles.receiptActions}>
                      <span>{sizeLabel(r.sizeBytes)}</span>
                      <span>
                        <a className={shared.iconButton} href={url} download aria-label="Download receipt">
                          <Download size={15} aria-hidden />
                        </a>
                        <button type="button" className={shared.iconButton} onClick={() => void remove(r)} disabled={busy} aria-label="Delete receipt">
                          <Trash2 size={15} aria-hidden />
                        </button>
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {receipts !== null && count < MAX_RECEIPTS && <ReceiptPicker onPick={(f) => void add(f)} disabled={busy} />}
          {count >= MAX_RECEIPTS && <span className={shared.hint}>Up to 3 receipts per expense.</span>}
        </div>

        {viewing && <img className={styles.viewer} src={receiptUrl(viewing.id)} alt={`Receipt for ${name}`} />}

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
