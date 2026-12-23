import { useEffect, useRef, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import styles from './Feature.module.css'

type DialogProps = {
  title: string
  onClose: () => void
  children: ReactNode
}

/** A small modal: Escape or the scrim closes it, focus starts on the first field. */
export default function Dialog({ title, onClose, children }: DialogProps): ReactElement {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    const first = ref.current?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])')
    first?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Outside the page's glass panes: a blurred parent would trap a fixed overlay inside itself
  return createPortal(
    <div className={styles.scrim} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className={styles.dialogHeader}>
          <h2 className={styles.dialogTitle}>{title}</h2>
          <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close" data-close>
            <X size={18} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
