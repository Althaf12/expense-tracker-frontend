import type { ReactElement } from 'react'
import styles from './Dashboard.shared.module.css'
import local from './SummaryGrid.module.css'
import type { TrendSummary } from './types'
import Skeleton from '../../components/Skeleton'
import { spendShare } from './passbook'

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

/**
 * The month as a passbook page: what is left to spend after planned payments, the ruled lines
 * that make it up, and a bar of spending against income.
 */
export default function SummaryGrid({
  label,
  totalBalance,
  totalAfterDueBalance,
  unpaidPlannedExpensesTotal,
  preferredIncomeTotal,
  currentMonthExpenseTotal,
  incomeMonthLabel,
  incomeTrend,
  expenseTrend,
  formatCurrency,
  getTrendHint,
  renderTrend,
  loading = false,
}: Props): ReactElement {
  if (loading) {
    return (
      <section className={`${styles.card} ${local.passbook}`} aria-busy="true" aria-label={`${label} summary`}>
        <div className={local.lead}>
          <p className={local.period}>{label}</p>
          <h2 className={local.leadLabel}>Left to spend</h2>
          <Skeleton size="large" />
        </div>
        <dl className={local.ledger}>
          {['Balance today', 'Still to pay', 'Income', 'Spent'].map((name) => (
            <div key={name} className={local.line}>
              <dt>{name}</dt>
              <dd>
                <Skeleton size="small" />
              </dd>
            </div>
          ))}
        </dl>
      </section>
    )
  }

  const bar = spendShare(preferredIncomeTotal, currentMonthExpenseTotal)
  const barNote = bar.empty
    ? 'No income or spending yet this month'
    : bar.over > 0
      ? `${formatCurrency(bar.over)} more spent than earned`
      : `${Math.round(bar.share * 100)}% of income spent`
  const out = (v: number) => (v > 0 ? `\u2212${formatCurrency(v)}` : formatCurrency(v))
  const inc = (v: number) => (v > 0 ? `+${formatCurrency(v)}` : formatCurrency(v))

  return (
    <section className={`${styles.card} ${local.passbook}`} aria-label={`${label} summary`}>
      <div className={local.lead}>
        <p className={local.period}>{label}</p>
        <h2 className={local.leadLabel}>Left to spend</h2>
        <p className={`${local.leadValue} ${totalAfterDueBalance < 0 ? local.negative : ''}`}>
          {formatCurrency(totalAfterDueBalance)}
        </p>
        <p className={local.leadHint}>
          {unpaidPlannedExpensesTotal > 0
            ? `After the ${formatCurrency(unpaidPlannedExpensesTotal)} still to pay`
            : 'Nothing planned is left to pay'}
        </p>

        <div className={local.compare}>
          <div
            className={`${local.bar} ${bar.empty ? local.barEmpty : ''}`}
            role="img"
            aria-label={`Spent ${formatCurrency(currentMonthExpenseTotal)} of ${formatCurrency(preferredIncomeTotal)} income. ${barNote}`}
          >
            <span className={local.barFill} style={{ width: `${bar.share * 100}%` }} />
          </div>
          <div className={local.barLegend}>
            <span>
              <i className={local.keyOut} aria-hidden="true" />
              Spent
            </span>
            <span>
              <i className={local.keyIn} aria-hidden="true" />
              Income
            </span>
            <span className={`${local.barNote} ${bar.over > 0 ? local.negative : ''}`}>{barNote}</span>
          </div>
        </div>
      </div>

      <dl className={local.ledger}>
        <div className={local.line}>
          <dt>
            Balance today
            <small>In your bank</small>
          </dt>
          <dd>{formatCurrency(totalBalance)}</dd>
        </div>
        <div className={local.line}>
          <dt>
            Still to pay
            <small>Planned, not yet paid</small>
          </dt>
          <dd className={unpaidPlannedExpensesTotal > 0 ? local.negative : undefined}>{out(unpaidPlannedExpensesTotal)}</dd>
        </div>
        <div className={local.line}>
          <dt>
            Income
            <small>
              {incomeMonthLabel !== label && `${incomeMonthLabel} · `}
              {renderTrend(incomeTrend)} {getTrendHint(incomeTrend)}
            </small>
          </dt>
          <dd className={local.positive}>{inc(preferredIncomeTotal)}</dd>
        </div>
        <div className={local.line}>
          <dt>
            Spent
            <small>
              {renderTrend(expenseTrend)} {getTrendHint(expenseTrend)}
            </small>
          </dt>
          <dd className={currentMonthExpenseTotal > 0 ? local.negative : undefined}>{out(currentMonthExpenseTotal)}</dd>
        </div>
      </dl>
    </section>
  )
}
