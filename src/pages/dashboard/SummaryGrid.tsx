import { Typography } from '@mui/material'
import type { ReactElement } from 'react'
import styles from './Dashboard.shared.module.css'
import localStyles from './SummaryGrid.module.css'
import type { TrendSummary } from './types'
import Skeleton from '../../components/Skeleton'

type Props = {
  loading?: boolean
  label: string
  totalBalance: number
  totalAfterDueBalance: number
  unpaidPlannedExpensesTotal: number
  preferredIncomeTotal: number
  currentMonthExpenseTotal: number
  incomeMonthLabel: string
  balanceTrend: TrendSummary | null
  incomeTrend: TrendSummary | null
  expenseTrend: TrendSummary | null
  formatCurrency: (v: number) => string
  getTrendHint: (t: TrendSummary | null) => string
  renderTrend: (t: TrendSummary | null) => ReactElement | null
}

export default function SummaryGrid({
  label,
  totalBalance,
  totalAfterDueBalance,
  unpaidPlannedExpensesTotal,
  preferredIncomeTotal,
  currentMonthExpenseTotal,
  incomeMonthLabel,
  balanceTrend,
  incomeTrend,
  expenseTrend,
  formatCurrency,
  getTrendHint,
  renderTrend,
  loading = false,
}: Props): ReactElement {
  // show simple skeletons when loading
  if (loading) {
    return (
      <div className={styles.summaryGrid}>
        <section className={`${styles.card} ${localStyles.summaryCard}`} aria-live="polite">
          <div className={localStyles.summaryHeader}>
            <Typography variant="subtitle2" component="h3" className={localStyles.metricLabel}>
              Balance
            </Typography>
          </div>
          <div>
            <Skeleton size="large" />
          </div>
          <div className={localStyles.metricFooter}>
            <span className={localStyles.metricHint}>In your bank today</span>
          </div>
        </section>

        <section className={`${styles.card} ${localStyles.summaryCard}`} aria-live="polite">
          <div className={localStyles.summaryHeader}>
            <Typography variant="subtitle2" component="h3" className={localStyles.metricLabel}>
              After dues
            </Typography>
          </div>
          <div>
            <Skeleton size="large" />
          </div>
          <div className={localStyles.metricFooter}>
            <span className={localStyles.metricHint}>—</span>
          </div>
        </section>

        <section className={`${styles.card} ${localStyles.summaryCard}`} aria-live="polite">
          <div className={localStyles.summaryHeader}>
            <Typography variant="subtitle2" component="h3" className={localStyles.metricLabel}>
              Income
            </Typography>
          </div>
          <div>
            <Skeleton size="large" />
          </div>
          <div className={localStyles.metricFooter}>
            <span className={localStyles.metricHint}>—</span>
          </div>
        </section>

        <section className={`${styles.card} ${localStyles.summaryCard}`} aria-live="polite">
          <div className={localStyles.summaryHeader}>
            <Typography variant="subtitle2" component="h3" className={localStyles.metricLabel}>
              Spent
            </Typography>
          </div>
          <div>
            <Skeleton size="large" />
          </div>
          <div className={localStyles.metricFooter}>
            <span className={localStyles.metricHint}>—</span>
          </div>
        </section>
      </div>
    )
  }
  return (
    <div className={styles.summaryGrid}>
      <section className={`${styles.card} ${localStyles.summaryCard}`} aria-live="polite">
        <div className={localStyles.summaryHeader}>
          <Typography variant="subtitle2" component="h3" className={localStyles.metricLabel}>
            Balance
          </Typography>
        </div>
        <Typography variant="h4" component="p" className={localStyles.metricValue}>
          {formatCurrency(totalBalance)}
        </Typography>
        <div className={localStyles.metricFooter}>
          <span className={localStyles.metricHint}>In your bank today</span>
        </div>
      </section>
      <section className={`${styles.card} ${localStyles.summaryCard}`} aria-live="polite">
        <div className={localStyles.summaryHeader}>
          <Typography variant="subtitle2" component="h3" className={localStyles.metricLabel}>
            After dues
          </Typography>
        </div>
        <Typography variant="h4" component="p" className={localStyles.metricValue}>
          {formatCurrency(totalAfterDueBalance)}
        </Typography>
        <div className={localStyles.metricFooter}>
            <span className={localStyles.metricHint}>{formatCurrency(unpaidPlannedExpensesTotal)} still to pay</span>
        </div>
      </section>
      <section className={`${styles.card} ${localStyles.summaryCard}`} aria-live="polite">
        <div className={localStyles.summaryHeader}>
          <Typography variant="subtitle2" component="h3" className={localStyles.metricLabel}>
            Income
          </Typography>
        </div>
        <Typography variant="h4" component="p" className={localStyles.metricValue}>
          {formatCurrency(preferredIncomeTotal)}
        </Typography>
        <div className={localStyles.metricFooter}>
          {renderTrend(incomeTrend)}
          <span className={localStyles.metricHint}>{getTrendHint(incomeTrend)}</span>
        </div>
      </section>
      <section className={`${styles.card} ${localStyles.summaryCard}`} aria-live="polite">
        <div className={localStyles.summaryHeader}>
          <Typography variant="subtitle2" component="h3" className={localStyles.metricLabel}>
            Spent
          </Typography>
        </div>
        <Typography variant="h4" component="p" className={localStyles.metricValue}>
          {formatCurrency(currentMonthExpenseTotal)}
        </Typography>
        <div className={localStyles.metricFooter}>
          {renderTrend(expenseTrend)}
          <span className={localStyles.metricHint}>{getTrendHint(expenseTrend)}</span>
        </div>
      </section>
    </div>
  )
}
