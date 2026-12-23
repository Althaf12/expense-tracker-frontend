import { useCallback, useEffect, useState, type FormEvent, type ReactElement } from 'react'
import { Pencil, Plus, Trash2, Wand2 } from 'lucide-react'
import {
  apiErrorMessage,
  createCategoryRule,
  deleteCategoryRule,
  fetchCategoryRules,
  fetchUserExpenseCategoriesActive,
  updateCategoryRule,
} from '../../api'
import type { CategoryRule, UserExpenseCategory } from '../../types/app'
import { useNotifications } from '../../context/NotificationsContext'
import Dialog from '../features/Dialog'
import SignInPanel from '../features/SignInPanel'
import { useSignedIn } from '../features/useSignedIn'
import styles from '../features/Feature.module.css'

type Draft = { id: number | null; keyword: string; categoryId: string }

export default function Rules(): ReactElement {
  const { userId, isGuest } = useSignedIn()
  const { addNotification } = useNotifications()
  const [rules, setRules] = useState<CategoryRule[] | null>(null)
  const [categories, setCategories] = useState<UserExpenseCategory[]>([])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    if (isGuest) return
    try {
      const [r, c] = await Promise.all([fetchCategoryRules(userId), fetchUserExpenseCategoriesActive(userId)])
      setRules(r)
      setCategories(c)
    } catch (e) {
      addNotification({ type: 'error', message: apiErrorMessage(e, 'Rules could not be loaded. Try again.') })
    }
  }, [userId, isGuest, addNotification])

  useEffect(() => {
    void load()
  }, [load])

  if (isGuest) return <SignInPanel feature="Rules" />

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    if (draft.keyword.trim().length < 2) return setError('Use at least 2 letters, for example SWIGGY.')
    if (!draft.categoryId) return setError('Choose a category.')
    setSaving(true)
    try {
      if (draft.id == null) await createCategoryRule(userId, draft.keyword, Number(draft.categoryId))
      else await updateCategoryRule(userId, draft.id, draft.keyword, Number(draft.categoryId))
      addNotification({ type: 'success', message: 'Rule saved' })
      setDraft(null)
      await load()
    } catch (err) {
      setError(apiErrorMessage(err, 'The rule could not be saved. Try again.'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (r: CategoryRule) => {
    try {
      await deleteCategoryRule(userId, r.id)
      addNotification({ type: 'success', message: `Rule for ${r.keyword} deleted` })
      await load()
    } catch (err) {
      addNotification({ type: 'error', message: apiErrorMessage(err, 'The rule could not be deleted. Try again.') })
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>Category rules</h1>
          <p className={styles.subtitle}>
            When an expense name contains a keyword, its category is chosen for you, in the add form and in bank statement
            imports. Changing an expense’s category teaches a new rule. The longest matching keyword wins.
          </p>
        </div>
        <button
          type="button"
          className={styles.primary}
          disabled={categories.length === 0}
          onClick={() => {
            setError(null)
            setDraft({ id: null, keyword: '', categoryId: categories[0] ? String(categories[0].userExpenseCategoryId) : '' })
          }}
        >
          <Plus size={16} aria-hidden /> Add rule
        </button>
      </header>

      <section className={styles.card}>
        {rules == null ? (
          <p className={styles.muted}>Loading rules…</p>
        ) : rules.length === 0 ? (
          <div className={styles.empty}>
            <Wand2 size={28} aria-hidden />
            <span>No rules yet. Add one, or change the category of an expense such as a Swiggy order and a rule is learned.</span>
          </div>
        ) : (
          <ul className={styles.list}>
            {rules.map((r) => (
              <li key={r.id} className={styles.listRow}>
                <div className={styles.grow}>
                  <div className={styles.rowTitle}>{r.keyword}</div>
                  <div className={styles.rowMeta}>
                    → {r.categoryName}
                    {r.learned ? ' · learned from your changes' : ''}
                  </div>
                </div>
                <button type="button" className={styles.iconButton} aria-label={`Edit rule ${r.keyword}`} onClick={() => { setError(null); setDraft({ id: r.id, keyword: r.keyword, categoryId: String(r.categoryId) }) }}>
                  <Pencil size={16} aria-hidden />
                </button>
                <button type="button" className={styles.iconButton} aria-label={`Delete rule ${r.keyword}`} onClick={() => void remove(r)}>
                  <Trash2 size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {draft && (
        <Dialog title={draft.id == null ? 'Add rule' : 'Edit rule'} onClose={() => setDraft(null)}>
          <form className={styles.form} onSubmit={save}>
            <label className={styles.field}>
              <span className={styles.label}>When the name contains</span>
              <input className={styles.input} value={draft.keyword} maxLength={50} placeholder="SWIGGY" onChange={(e) => setDraft({ ...draft, keyword: e.target.value })} required />
              <span className={styles.hint}>Upper and lower case are treated the same.</span>
            </label>
            <label className={styles.field}>
              <span className={styles.label}>Use category</span>
              <select className={styles.select} value={draft.categoryId} onChange={(e) => setDraft({ ...draft, categoryId: e.target.value })}>
                {categories.map((c) => (
                  <option key={c.userExpenseCategoryId} value={String(c.userExpenseCategoryId)}>{c.userExpenseCategoryName}</option>
                ))}
              </select>
            </label>
            {error && <p className={styles.error}>{error}</p>}
            <div className={styles.dialogActions}>
              <button type="button" className={styles.secondary} onClick={() => setDraft(null)}>Cancel</button>
              <button type="submit" className={styles.primary} disabled={saving}>{saving ? 'Saving…' : 'Save rule'}</button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  )
}
