import { Typography } from '@mui/material'
import { useMemo, useState, type ReactElement } from 'react'
import { X } from 'lucide-react'
import styles from './Dashboard.shared.module.css'
import localStyles from './SpendByCategory.module.css'
import Skeleton from '../../components/Skeleton'
import { categoryColors } from './categoryColors'

type CategoryEntry = { name: string; total: number }

type Props = {
  loading?: boolean
  label: string
  categorySummary: CategoryEntry[]
  filteredCategorySummary: CategoryEntry[]
  categoryTableFilters: { name: string; total: string }
  handleCategoryFilterChange: (field: 'name' | 'total', value: string) => void
  clearCategoryFilters: () => void
  categoryFiltersApplied: boolean
  formatCurrency: (value: number) => string
}

export default function SpendByCategory({
  label,
  categorySummary,
  filteredCategorySummary,
  categoryTableFilters,
  handleCategoryFilterChange,
  clearCategoryFilters,
  categoryFiltersApplied,
  formatCurrency,
  loading = false,
}: Props): ReactElement {
  // Colours follow the category name, so filtering the table never repaints anything
  const colors = useMemo(() => categoryColors(categorySummary.map((c) => c.name)), [categorySummary])
  const [active, setActive] = useState<string | null>(null)
  const spent = categorySummary.filter((c) => c.total > 0)
  const spentTotal = spent.reduce((sum, c) => sum + c.total, 0)
  const activeEntry = active ? spent.find((c) => c.name === active) : undefined

  if (loading) {
    return (
      <section className={styles.card}>
        <header className={styles.cardHeader}>
          <div>
            <Typography variant="h5" component="h2" className={styles.cardTitle}>
              Spend by category
            </Typography>
            <Typography variant="body2" component="p" className={styles.cardSubtitle}>
              {label}
            </Typography>
          </div>
          <span className={styles.cardBadge}>—</span>
        </header>
        <div style={{ padding: '1rem' }}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
              <div style={{ flex: 1 }}><Skeleton /></div>
              <div style={{ width: 120 }}><Skeleton /></div>
            </div>
          ))}
        </div>
      </section>
    )
  }
  return (
    <section className={styles.card}>
      <header className={styles.cardHeader}>
        <div className={localStyles.headerWithIcon}>
          <div>
            <Typography variant="h5" component="h2" className={styles.cardTitle}>
              Spend by category
            </Typography>
            <Typography variant="body2" component="p" className={styles.cardSubtitle}>
              {label}
            </Typography>
          </div>
        </div>
        <span className={styles.cardBadge}>{filteredCategorySummary.length} items</span>
      </header>
      {spentTotal > 0 && (
        <div className={localStyles.ribbonWrap}>
          <div className={localStyles.ribbon} role="group" aria-label="Spending by category this month">
            {spent.map((c) => (
              <button
                key={c.name}
                type="button"
                className={`${localStyles.slice} ${active && active !== c.name ? localStyles.sliceDim : ''}`}
                style={{ flexGrow: c.total, background: colors.get(c.name) }}
                onMouseEnter={() => setActive(c.name)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(c.name)}
                onBlur={() => setActive(null)}
                onClick={() => setActive((a) => (a === c.name ? null : c.name))}
                aria-label={`${c.name}: ${formatCurrency(c.total)}, ${Math.round((c.total / spentTotal) * 100)}% of spending`}
              />
            ))}
          </div>
          <p className={localStyles.readout} aria-live="polite">
            {activeEntry ? (
              <>
                <i className={localStyles.dot} style={{ background: colors.get(activeEntry.name) }} aria-hidden="true" />
                <strong>{activeEntry.name}</strong>
                <span>{formatCurrency(activeEntry.total)}</span>
                <span className={localStyles.share}>{Math.round((activeEntry.total / spentTotal) * 100)}%</span>
              </>
            ) : (
              <>
                <strong>{formatCurrency(spentTotal)}</strong>
                <span>across {spent.length} {spent.length === 1 ? 'category' : 'categories'}</span>
              </>
            )}
          </p>
        </div>
      )}
      {categorySummary.length === 0 ? (
        <Typography variant="body2" component="p" className={styles.placeholder}>
          No category spend recorded.
        </Typography>
      ) : (
        <div className={styles.tableContainer}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Category</th>
                <th scope="col" className={styles.numeric}>Total</th>
              </tr>
              <tr className={styles.tableFilterRow}>
                <th scope="col">
                  <input
                    className={styles.tableFilterInput}
                    type="search"
                    placeholder="Filter category"
                    value={categoryTableFilters.name}
                    onChange={(event) => handleCategoryFilterChange('name', event.target.value)}
                  />
                </th>
                <th scope="col">
                  <div className={styles.filterControls}>
                    <input
                      className={styles.tableFilterInput}
                      type="search"
                      placeholder="Filter total"
                      value={categoryTableFilters.total}
                      onChange={(event) => handleCategoryFilterChange('total', event.target.value)}
                    />
                    {categoryFiltersApplied && (
                      <button type="button" className={styles.clearButton} onClick={clearCategoryFilters} title="Clear filters">
                        <X size={14} />
                        Clear
                      </button>
                    )}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredCategorySummary.length === 0 ? (
                <tr className={styles.emptyRow}>
                  <td colSpan={2}>No categories match the current filters.</td>
                </tr>
              ) : (
                (() => {
                  const max = Math.max(...filteredCategorySummary.map((e) => e.total), 0) || 1
                  return filteredCategorySummary.map((entry) => {
                    const pct = Math.round((entry.total / max) * 100)
                    return (
                      <tr
                        key={entry.name}
                        className={active === entry.name ? localStyles.rowActive : undefined}
                        onMouseEnter={() => setActive(entry.name)}
                        onMouseLeave={() => setActive(null)}
                      >
                        <td>
                          <span className={localStyles.nameCell}>
                            <i className={localStyles.dot} style={{ background: colors.get(entry.name) }} aria-hidden="true" />
                            {entry.name}
                          </span>
                        </td>
                        <td className={styles.numeric}>
                          <div className={localStyles.categoryBar} aria-hidden>
                            <div className={localStyles.categoryBarHeader}>
                              <div className={localStyles.categoryBarValue}>{formatCurrency(entry.total)}</div>
                            </div>
                            <div className={localStyles.categoryBarTrack}>
                              <div className={localStyles.categoryBarFill} style={{ width: `${pct}%`, background: colors.get(entry.name) }} />
                            </div>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                })()
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
