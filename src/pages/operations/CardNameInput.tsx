import { useId, useState, type KeyboardEvent, type ReactElement } from 'react'
import { matchingCards } from './cardNames'
import styles from './NextMonthEstimates.module.css'

/** Card name with its own list of known cards: the browser's built-in one is missing or cut off on some phones. */
export default function CardNameInput({ value, onChange, names, className }: {
  value: string
  onChange: (name: string) => void
  names: string[]
  className: string
}): ReactElement {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [typing, setTyping] = useState(false)
  const [active, setActive] = useState(-1)
  // Until something is typed, a filled-in box shows every card so that it can be changed
  const shown = matchingCards(names, typing ? value : '')
  const listed = open && shown.length > 0

  const show = () => { setOpen(true); setTyping(false); setActive(-1) }
  const pick = (name: string) => { onChange(name); setOpen(false); setActive(-1) }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!listed) return show()
      setActive((i) => (e.key === 'ArrowDown' ? (i + 1) % shown.length : (i <= 0 ? shown.length : i) - 1))
    } else if (e.key === 'Enter' && listed && active >= 0) {
      e.preventDefault()
      pick(shown[active])
    } else if (e.key === 'Escape' && listed) {
      e.preventDefault()
      setOpen(false)
    }
  }

  return (
    <div className={styles.cardNameField}>
      <input
        className={className}
        value={value}
        onChange={(e) => { onChange(e.target.value); setTyping(true); setOpen(true); setActive(-1) }}
        onFocus={show}
        onClick={() => { if (!open) show() }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        placeholder="Card name *"
        aria-label="Card name"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={listed}
        aria-controls={listId}
        aria-activedescendant={listed && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        maxLength={100}
        required
      />
      {listed && (
        <ul id={listId} className={styles.cardNameList} role="listbox" aria-label="Your cards">
          {shown.map((name, i) => (
            <li
              key={name}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`${styles.cardNameOption} ${i === active ? styles.cardNameOptionActive : ''}`}
              // Keeps the box focused, so that the list does not close before the tap counts
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(name)}
            >
              {name}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
