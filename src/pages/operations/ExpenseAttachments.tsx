import { useCallback, useEffect, useState, type FormEvent, type ReactElement } from 'react'
import { Download, FileText, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  addWarranty,
  apiErrorMessage,
  deleteReceipt,
  deleteWarranty,
  fetchExpenseWarranties,
  fetchReceipts,
  receiptUrl,
  updateWarranty,
} from '../../api'
import type { AttachmentKind, Receipt, Warranty } from '../../types/app'
import shared from '../features/Feature.module.css'
import { shortDate, todayIso } from '../features/useSignedIn'
import WarrantyLengths from '../warranties/WarrantyLengths'
import { timeLeft, warrantyState } from '../warranties/warranty'
import styles from './ExpenseFeatures.module.css'
import ReceiptPicker from './ReceiptPicker'
import { attachReceipt } from './receipts'

const MAX_ATTACHMENTS = 5
const MAX_WARRANTIES = 10

const KIND_LABEL: Record<AttachmentKind, string> = { RECEIPT: 'Receipt', WARRANTY: 'Warranty card' }

type Props = {
  expenseId: number | string
  userId: string
  /** The expense's name, also the product name a new warranty starts with */
  name: string
  purchaseDate: string
  /** Called after any saved change, so the list behind can reload */
  onChanged: () => void
}

type Draft = { id: number | null; product: string; endDate: string }

function sizeLabel(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** Receipts, warranty cards and warranty end dates of one expense. Each saves as soon as it is added. */
export default function ExpenseAttachments({ expenseId, userId, name, purchaseDate, onChanged }: Props): ReactElement {
  const [receipts, setReceipts] = useState<Receipt[] | null>(null)
  const [warranties, setWarranties] = useState<Warranty[] | null>(null)
  const [kind, setKind] = useState<AttachmentKind>('RECEIPT')
  const [viewing, setViewing] = useState<Receipt | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const [files, dates] = await Promise.allSettled([fetchReceipts(userId, expenseId), fetchExpenseWarranties(userId, expenseId)])
    setReceipts(files.status === 'fulfilled' ? files.value : [])
    setWarranties(dates.status === 'fulfilled' ? dates.value : [])
    if (files.status === 'rejected') setError(apiErrorMessage(files.reason, 'Could not load the attachments.'))
    else if (dates.status === 'rejected') setError(apiErrorMessage(dates.reason, 'Could not load the warranties.'))
  }, [userId, expenseId])

  useEffect(() => {
    void load()
  }, [load])

  /** Runs a change, then shows the result; false when it failed. */
  const change = async (work: () => Promise<unknown>, problem: string): Promise<boolean> => {
    setBusy(true)
    setError('')
    try {
      await work()
      await load()
      onChanged()
      return true
    } catch (e) {
      setError(apiErrorMessage(e, e instanceof Error && !e.message.includes('failed:') ? e.message : problem))
      return false
    } finally {
      setBusy(false)
    }
  }

  const add = (file: File) => change(() => attachReceipt(userId, expenseId, file, kind), 'Could not attach the file.')

  const remove = async (r: Receipt) => {
    if (!window.confirm(`Delete this ${r.kind === 'WARRANTY' ? 'warranty card' : 'receipt'}? This cannot be undone.`)) return
    if (viewing?.id === r.id) setViewing(null)
    await change(() => deleteReceipt(userId, r.id), 'Could not delete the file.')
  }

  const saveWarranty = async (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    if (!draft.endDate) return setError('Enter the date the warranty ends.')
    const input = { product: draft.product.trim(), endDate: draft.endDate }
    const saved = await change(
      () => (draft.id == null ? addWarranty(userId, expenseId, input) : updateWarranty(userId, draft.id, input)),
      'Could not save the warranty.',
    )
    if (saved) setDraft(null)
  }

  const removeWarranty = async (w: Warranty) => {
    if (!window.confirm(`Delete the warranty for ${w.product}?`)) return
    if (draft?.id === w.id) setDraft(null)
    await change(() => deleteWarranty(userId, w.id), 'Could not delete the warranty.')
  }

  const today = todayIso()
  const count = receipts?.length ?? 0

  return (
    <>
      <div className={styles.attach}>
        <span className={styles.tagLabel}>Receipts and warranty cards</span>
        {receipts === null ? (
          <span className={shared.muted}>Loading…</span>
        ) : count === 0 ? (
          <span className={shared.hint}>Nothing attached yet. Photos are shrunk before they are saved.</span>
        ) : (
          <div className={styles.receipts}>
            {receipts.map((r) => {
              const url = receiptUrl(r.id)
              const label = KIND_LABEL[r.kind ?? 'RECEIPT']
              return (
                <div key={r.id} className={styles.receipt}>
                  {r.contentType === 'application/pdf' ? (
                    <a className={styles.thumb} href={url} target="_blank" rel="noreferrer" aria-label={`Open PDF: ${label}`}>
                      <FileText size={28} aria-hidden />
                    </a>
                  ) : (
                    <button type="button" className={styles.thumb} onClick={() => setViewing(viewing?.id === r.id ? null : r)} aria-label={`View ${label}`}>
                      <img className={styles.thumb} src={url} alt="" loading="lazy" />
                    </button>
                  )}
                  <span className={styles.kind}>{label}</span>
                  <div className={styles.receiptActions}>
                    <span>{sizeLabel(r.sizeBytes)}</span>
                    <span className={styles.receiptButtons}>
                      <a className={shared.iconButton} href={url} download aria-label={`Download ${label}`}>
                        <Download size={15} aria-hidden />
                      </a>
                      <button type="button" className={shared.iconButton} onClick={() => void remove(r)} disabled={busy} aria-label={`Delete ${label}`}>
                        <Trash2 size={15} aria-hidden />
                      </button>
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
        {receipts !== null && count < MAX_ATTACHMENTS && (
          <>
            <div className={styles.lengths} role="group" aria-label="What you are attaching">
              {(Object.keys(KIND_LABEL) as AttachmentKind[]).map((k) => (
                <button key={k} type="button" className={styles.length} aria-pressed={kind === k} onClick={() => setKind(k)}>
                  {KIND_LABEL[k]}
                </button>
              ))}
            </div>
            <ReceiptPicker onPick={(f) => void add(f)} disabled={busy} />
          </>
        )}
        {count >= MAX_ATTACHMENTS && <span className={shared.hint}>Up to {MAX_ATTACHMENTS} files per expense.</span>}
      </div>

      {viewing && <img className={styles.viewer} src={receiptUrl(viewing.id)} alt={`${KIND_LABEL[viewing.kind ?? 'RECEIPT']} for ${name}`} />}

      <div className={styles.attach}>
        <span className={styles.tagLabel}>Warranty</span>
        {warranties !== null && warranties.length > 0 && (
          <ul className={shared.list}>
            {warranties.map((w) => {
              const state = warrantyState(w.endDate, today)
              return (
                <li key={w.id} className={`${shared.listRow} ${styles.warrantyRow}`}>
                  <div className={shared.grow}>
                    <div className={styles.warrantyName}>{w.product}</div>
                    <div className={shared.rowMeta}>
                      {state === 'ended' ? '' : `Until ${shortDate(w.endDate)} · `}
                      <span className={state === 'soon' ? shared.badgeNear : undefined}>{timeLeft(w.endDate, today)}</span>
                    </div>
                  </div>
                  <button type="button" className={shared.iconButton} disabled={busy} aria-label={`Edit warranty for ${w.product}`}
                    onClick={() => { setError(''); setDraft({ id: w.id, product: w.product, endDate: w.endDate }) }}>
                    <Pencil size={15} aria-hidden />
                  </button>
                  <button type="button" className={shared.iconButton} disabled={busy} aria-label={`Delete warranty for ${w.product}`} onClick={() => void removeWarranty(w)}>
                    <Trash2 size={15} aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {draft ? (
          <form className={shared.form} onSubmit={(e) => void saveWarranty(e)}>
            <div className={shared.row}>
              <label className={shared.field}>
                <span className={shared.label}>Product</span>
                <input className={shared.input} value={draft.product} maxLength={100} placeholder={name} onChange={(e) => setDraft({ ...draft, product: e.target.value })} />
              </label>
              <label className={shared.field}>
                <span className={shared.label}>Warranty ends</span>
                <input className={shared.input} type="date" value={draft.endDate} min={purchaseDate || undefined} required onChange={(e) => setDraft({ ...draft, endDate: e.target.value })} />
              </label>
            </div>
            <WarrantyLengths from={purchaseDate} value={draft.endDate} onPick={(endDate) => setDraft({ ...draft, endDate })} />
            <div className={shared.dialogActions}>
              <button type="button" className={shared.secondary} onClick={() => setDraft(null)} disabled={busy}>Cancel</button>
              <button type="submit" className={shared.primary} disabled={busy}>Save warranty</button>
            </div>
          </form>
        ) : (
          warranties !== null && warranties.length < MAX_WARRANTIES && (
            <div className={styles.attachRow}>
              <button type="button" className={styles.attachButton} disabled={busy}
                onClick={() => { setError(''); setDraft({ id: null, product: warranties.length ? '' : name.slice(0, 100), endDate: '' }) }}>
                <Plus size={15} aria-hidden /> Add warranty date
              </button>
            </div>
          )
        )}
      </div>

      {error && <p className={shared.error} role="alert">{error}</p>}
    </>
  )
}
