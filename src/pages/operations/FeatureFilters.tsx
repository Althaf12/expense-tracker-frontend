import type { ReactElement } from 'react'
import { Link } from 'react-router-dom'
import styles from './ExpenseFeatures.module.css'

export type ExtraFilters = { tag: string; receipt: '' | 'with' | 'without' }

type Props = {
  value: ExtraFilters
  tags: string[]
  onChange: (next: ExtraFilters) => void
}

/** Tag and attachment filters, plus the way to rules, tags and warranties. Signed-in users only. */
export default function FeatureFilters({ value, tags, onChange }: Props): ReactElement {
  const tagOptions = value.tag && !tags.includes(value.tag) ? [value.tag, ...tags] : tags
  return (
    <div className={styles.filters}>
      <label className={styles.filterField}>
        <span>Tag</span>
        <select value={value.tag} onChange={(e) => onChange({ ...value, tag: e.target.value })}>
          <option value="">Any tag</option>
          {tagOptions.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className={styles.filterField}>
        <span>Attachment</span>
        <select value={value.receipt} onChange={(e) => onChange({ ...value, receipt: e.target.value as ExtraFilters['receipt'] })}>
          <option value="">With or without</option>
          <option value="with">Has an attachment</option>
          <option value="without">No attachment</option>
        </select>
      </label>
      <div className={styles.filterLinks}>
        <Link to="/rules">Category rules</Link>
        <Link to="/tags">Tags</Link>
        <Link to="/warranties">Warranties</Link>
      </div>
    </div>
  )
}
