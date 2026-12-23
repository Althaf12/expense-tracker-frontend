import { useRef, type ReactElement } from 'react'
import { Camera, FileUp, X } from 'lucide-react'
import styles from './ExpenseFeatures.module.css'

export const RECEIPT_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf'

type Props = {
  onPick: (file: File) => void
  disabled?: boolean
  /** The file chosen so far, shown with a remove button (add form only) */
  chosen?: File | null
  onClear?: () => void
}

/** "Take photo" opens the camera on phones; "Choose file" takes a photo or a PDF. */
export default function ReceiptPicker({ onPick, disabled, chosen, onClear }: Props): ReactElement {
  const camera = useRef<HTMLInputElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const take = (input: HTMLInputElement | null) => {
    const f = input?.files?.[0]
    if (f) onPick(f)
    if (input) input.value = ''
  }
  return (
    <div className={styles.attachRow}>
      <button type="button" className={styles.attachButton} onClick={() => camera.current?.click()} disabled={disabled}>
        <Camera size={15} aria-hidden /> Take photo
      </button>
      <button type="button" className={styles.attachButton} onClick={() => file.current?.click()} disabled={disabled}>
        <FileUp size={15} aria-hidden /> Choose file
      </button>
      <input ref={camera} className={styles.hiddenInput} type="file" accept="image/*" capture="environment" tabIndex={-1} onChange={(e) => take(e.currentTarget)} />
      <input ref={file} className={styles.hiddenInput} type="file" accept={RECEIPT_ACCEPT} tabIndex={-1} onChange={(e) => take(e.currentTarget)} />
      {chosen && (
        <span className={styles.tagChip}>
          {chosen.name}
          {onClear && (
            <button type="button" onClick={onClear} aria-label="Remove the chosen receipt">
              <X size={12} aria-hidden />
            </button>
          )}
        </span>
      )}
    </div>
  )
}
