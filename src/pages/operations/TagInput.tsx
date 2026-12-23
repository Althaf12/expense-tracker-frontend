import { useId, useState, type KeyboardEvent, type ReactElement } from 'react'
import { X } from 'lucide-react'
import styles from './ExpenseFeatures.module.css'

export const MAX_TAGS = 10
export const MAX_TAG_LENGTH = 30

/** Adds a tag unless it is empty, too long, already there (case ignored) or over the limit. */
export function addTag(tags: string[], raw: string): string[] {
  const name = raw.trim().replace(/\s+/g, ' ')
  if (!name || name.length > MAX_TAG_LENGTH || tags.length >= MAX_TAGS) return tags
  if (tags.some((t) => t.toLowerCase() === name.toLowerCase())) return tags
  return [...tags, name]
}

type TagInputProps = {
  value: string[]
  onChange: (tags: string[]) => void
  suggestions: string[]
  label?: string
  /** For table rows: no visible label, a shorter box */
  compact?: boolean
}

/** Tag chips: type and press Enter or comma; Backspace on an empty field removes the last one. */
export default function TagInput({ value, onChange, suggestions, label = 'Tags', compact = false }: TagInputProps): ReactElement {
  const [text, setText] = useState('')
  const listId = useId()
  const commit = (raw: string) => {
    const next = addTag(value, raw)
    if (next !== value) onChange(next)
    setText('')
  }
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      if (text.trim()) {
        e.preventDefault()
        commit(text)
      }
    } else if (e.key === 'Backspace' && !text && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }
  const full = value.length >= MAX_TAGS
  return (
    <div className={`${styles.tagField} ${compact ? styles.tagCompact : ''}`}>
      {!compact && <span className={styles.tagLabel}>{label}</span>}
      <div className={styles.tagBox}>
        {value.map((t) => (
          <span key={t.toLowerCase()} className={styles.tagChip}>
            {t}
            <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Remove tag ${t}`}>
              <X size={12} aria-hidden />
            </button>
          </span>
        ))}
        <input
          className={styles.tagText}
          value={text}
          list={listId}
          maxLength={MAX_TAG_LENGTH}
          disabled={full}
          placeholder={full ? 'Up to 10 tags' : value.length ? '' : compact ? 'Tags' : 'Goa trip, Work…'}
          onChange={(e) => {
            const v = e.target.value
            // Picking a suggestion from the list adds it straight away
            if (suggestions.some((s) => s === v)) commit(v)
            else setText(v)
          }}
          onKeyDown={onKeyDown}
          onBlur={() => text.trim() && commit(text)}
          aria-label={label}
        />
        <datalist id={listId}>
          {suggestions
            .filter((s) => !value.some((t) => t.toLowerCase() === s.toLowerCase()))
            .slice(0, 20)
            .map((s) => (
              <option key={s} value={s} />
            ))}
        </datalist>
      </div>
    </div>
  )
}
