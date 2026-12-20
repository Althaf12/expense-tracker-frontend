import { Eye, EyeOff } from 'lucide-react'
import styles from './InfoToggle.module.css'

export type InfoMode = 'show' | 'hide'

export type InfoToggleProps = {
  mode?: InfoMode
  onToggle?: (nextMode: InfoMode) => void
  className?: string
  id?: string
}

/** Hides or shows every amount in the app. */
export function InfoToggle({ mode = 'show', onToggle, className = '', id }: InfoToggleProps) {
  const isHidden = mode === 'hide'
  const label = isHidden ? 'Show amounts' : 'Hide amounts'

  return (
    <button
      type="button"
      id={id}
      className={`${styles.toggle} ${isHidden ? styles.on : ''} ${className}`.trim()}
      aria-pressed={isHidden}
      aria-label={label}
      title={label}
      onClick={() => onToggle?.(isHidden ? 'show' : 'hide')}
    >
      {isHidden ? <EyeOff size={18} strokeWidth={1.5} /> : <Eye size={18} strokeWidth={1.5} />}
    </button>
  )
}

export default InfoToggle
