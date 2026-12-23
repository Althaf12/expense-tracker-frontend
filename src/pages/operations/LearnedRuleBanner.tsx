import { useState, type ReactElement } from 'react'
import { Wand2 } from 'lucide-react'
import { deleteCategoryRule, updateCategoryRule } from '../../api'
import type { LearnedRule } from '../../types/app'
import styles from './ExpenseFeatures.module.css'

/** "From now on, SWIGGY goes to Food" with Undo, which removes the rule or puts the old category back. */
export default function LearnedRuleBanner({ rule, userId, onDone }: { rule: LearnedRule; userId: string; onDone: () => void }): ReactElement {
  const [busy, setBusy] = useState(false)
  const [undone, setUndone] = useState(false)
  const undo = async () => {
    setBusy(true)
    try {
      if (rule.previousCategoryId == null) await deleteCategoryRule(userId, rule.id)
      else await updateCategoryRule(userId, rule.id, rule.keyword, rule.previousCategoryId)
      setUndone(true)
      setTimeout(onDone, 1500)
    } catch {
      setBusy(false)
    }
  }
  return (
    <div className={styles.banner} role="status">
      <Wand2 size={16} aria-hidden />
      <span style={{ flex: 1 }}>
        {undone ? 'Rule undone.' : `From now on, expenses with ${rule.keyword} in the name go to ${rule.categoryName}.`}
      </span>
      {!undone && (
        <>
          <button type="button" onClick={() => void undo()} disabled={busy}>Undo</button>
          <button type="button" onClick={onDone} disabled={busy}>OK</button>
        </>
      )}
    </div>
  )
}
