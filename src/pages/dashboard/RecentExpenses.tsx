import { useMemo, useState, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import { Download, Plus, Search } from 'lucide-react'
import ExportModal from '../../components/ExportModal'
import type { SpentRow } from '../../types/app'
import { plural } from '../analytics/parts'
import feature from '../features/Feature.module.css'
import { byDay, dayTitle, find } from './home'
import page from './Dashboard.module.css'
import styles from './RecentExpenses.module.css'

const FEW = 10

type Props = {
  month: string
  today: string
  start: string
  end: string
  /** The month's expenses, newest first */
  rows: SpentRow[]
  colors: Map<string, string>
  money: (n: number) => string
}

/** The month's expenses by day, with one search over all of them. */
export default function RecentExpenses({ month, today, start, end, rows, colors, money }: Props): ReactElement {
  const [query, setQuery] = useState('')
  const [all, setAll] = useState(false)
  const [exporting, setExporting] = useState(false)
  const found = useMemo(() => find(rows, query), [rows, query])
  const searching = query.trim() !== ''
  const shown = all || searching ? found : found.slice(0, FEW)
  const dayTotals = useMemo(() => new Map(byDay(found).map((d) => [d.date, d.total])), [found])

  return (
    <section className={`${feature.card} ${page.card}`}>
      <header className={page.cardHead}>
        <div>
          <h2 className={page.cardTitle}>Expenses in {month}</h2>
          <p className={page.note} aria-live="polite">
            {searching ? `${plural(found.length, 'expense')} found, ${money(found.reduce((s, r) => s + r.amount, 0))}` : plural(rows.length, 'expense')}
          </p>
        </div>
        <div className={page.actions}>
          {rows.length > 0 && (
            <button type="button" className={feature.iconButton} onClick={() => setExporting(true)} title={`Export ${month}`} aria-label={`Export ${month}`}>
              <Download size={17} aria-hidden />
            </button>
          )}
          <Link to="/operations/expenses" className={feature.secondary}><Plus size={15} aria-hidden /> Add</Link>
        </div>
      </header>

      {rows.length > FEW && (
        <label className={styles.search}>
          <Search size={16} aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, category, amount or day" aria-label="Search this month's expenses" />
        </label>
      )}

      {rows.length === 0 && <p className={page.note}>Nothing spent yet. Say or type an expense at the top of this page to add it.</p>}
      {rows.length > 0 && found.length === 0 && <p className={page.note}>No expense in {month} matches “{query.trim()}”.</p>}

      {byDay(shown).map((d) => (
        <div key={d.date} className={styles.day}>
          <div className={styles.dayHead}>
            <h3>{dayTitle(d.date, today)}</h3>
            <span className={feature.num}>{money(dayTotals.get(d.date) ?? d.total)}</span>
          </div>
          <ul className={page.list}>
            {d.rows.map((r) => (
              <li key={r.id}>
                <i className={page.dot} style={{ background: colors.get(r.category) }} aria-hidden="true" />
                <span className={page.rowName}>
                  {r.name || 'No name'}
                  <small>{r.category}</small>
                </span>
                <span className={feature.num}>{money(r.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {!searching && rows.length > FEW && (
        <div className={page.foot}>
          <button type="button" className={feature.ghost} onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button>
          <Link to="/operations/expenses" className={feature.ghost}>Edit or filter</Link>
        </div>
      )}
      <ExportModal open={exporting} onClose={() => setExporting(false)} defaultExportType="EXPENSES" defaultStartDate={start} defaultEndDate={end} />
    </section>
  )
}
