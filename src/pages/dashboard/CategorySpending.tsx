import { useState, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import type { BudgetItem } from '../../types/app'
import type { Ranked } from '../analytics/analyze'
import { Change } from '../analytics/parts'
import { StateBadge } from '../budgets/Budgets'
import feature from '../features/Feature.module.css'
import page from './Dashboard.module.css'
import styles from './CategorySpending.module.css'

const FEW = 6

type Props = {
  against: string
  categories: Ranked[]
  budgets: BudgetItem[]
  colors: Map<string, string>
  money: (n: number) => string
}

/** Where the money went. With a budget the bar fills towards it, otherwise it is the share of all spending. */
export default function CategorySpending({ against, categories, budgets, colors, money }: Props): ReactElement {
  const [all, setAll] = useState(false)
  const list = categories.filter((c) => c.total > 0)
  const limits = new Map(budgets.filter((b) => (b.limit ?? 0) > 0).map((b) => [b.categoryName, b]))

  return (
    <section className={`${feature.card} ${page.card}`}>
      <header className={page.cardHead}>
        <div>
          <h2 className={page.cardTitle}>Categories</h2>
          {list.length > 0 && <p className={page.note}>Against {against}</p>}
        </div>
        <Link to="/budgets" className={`${feature.link} ${feature.small}`}>{limits.size > 0 ? 'Budgets' : 'Set a budget'}</Link>
      </header>
      {list.length === 0 && <p className={page.note}>Your spending by category shows here.</p>}
      {list.length > 1 && (
        <div className={styles.ribbon} aria-hidden="true">
          {list.map((c) => <i key={c.name} style={{ flexGrow: c.total, background: colors.get(c.name) }} />)}
        </div>
      )}
      <ul className={styles.rows}>
        {(all ? list : list.slice(0, FEW)).map((c) => {
          const budget = limits.get(c.name)
          const limit = budget?.limit ?? 0
          return (
            <li key={c.name}>
              <Link to={`/operations/analytics?cat=${encodeURIComponent(c.name)}`} className={styles.row}>
                <span className={styles.top}>
                  <i className={page.dot} style={{ background: colors.get(c.name) }} aria-hidden="true" />
                  <span className={styles.name}>{c.name}</span>
                  <strong className={feature.num}>{money(c.total)}</strong>
                </span>
                {budget && (
                  <span className={styles.track}><i style={{ width: `${Math.min(100, (c.total / limit) * 100)}%`, background: colors.get(c.name) }} /></span>
                )}
                <span className={styles.meta}>
                  <span>{budget ? <><span>of {money(limit)} budget</span>{(budget.state === 'NEAR' || budget.state === 'OVER') && <StateBadge state={budget.state} />}</> : `${c.share < 1 ? 'under 1' : Math.round(c.share)}% of spending`}</span>
                  <Change percent={c.change} />
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      {list.length > FEW && (
        <div className={page.foot}>
          <button type="button" className={feature.ghost} onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${list.length}`}</button>
        </div>
      )}
    </section>
  )
}
