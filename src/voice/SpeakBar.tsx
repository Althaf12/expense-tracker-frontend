import { useCallback, useState, type FormEvent, type ReactElement } from 'react'
import { Mic, Plus } from 'lucide-react'
import SpeakMoney from './SpeakMoney'
import type { EntryKind } from './spokenMoney'
import styles from './SpeakMoney.module.css'

type Props = {
  kind?: EntryKind
  onAdded: (kinds: EntryKind[]) => void
}

/** One line to add money in or out in everyday words, typed or spoken. */
export default function SpeakBar({ kind = 'expense', onAdded }: Props): ReactElement {
  const [text, setText] = useState('')
  const [open, setOpen] = useState<{ text?: string } | null>(null)
  const close = useCallback(() => setOpen(null), [])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return
    setOpen({ text: text.trim() })
    setText('')
  }

  return (
    <>
      <form className={styles.bar} onSubmit={submit}>
        <Plus size={20} strokeWidth={2} className={styles.plus} aria-hidden="true" />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={kind === 'income' ? 'Say or type: received 5000 from Ravi' : 'Say or type: spent 250 on groceries'}
          aria-label={kind === 'income' ? 'Add an income in your own words' : 'Add an expense in your own words'}
          maxLength={500}
          autoComplete="off"
        />
        <button type="button" onClick={() => setOpen({})} title="Speak" aria-label={kind === 'income' ? 'Speak an income' : 'Speak an expense'}>
          <Mic size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </form>
      {open && <SpeakMoney kind={kind} text={open.text} onAdded={onAdded} onClose={close} />}
    </>
  )
}
