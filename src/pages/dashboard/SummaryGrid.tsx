import type { ReactElement } from 'react'
import styles from './Dashboard.shared.module.css'
import local from './SummaryGrid.module.css'
import type { TrendSummary } from './types'
import Skeleton from '../../components/Skeleton'
import { spendShare } from './passbook'
import { useCountUp } from './useCountUp'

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

/** The violet "This month" card, drawn like a bank card, holding what is left to spend. */
function MoneyCard({ label, value, hint, format }: { label: string; value: number | null; hint: string; format: (v: number) => string }) {
  const shown = useCountUp(value ?? 0)
  return (
    <div className={local.moneyCard}>
      <div className={local.cardTop}>
        <span className={local.cardPeriod}>{label}</span>
        <span className={local.chip} aria-hidden="true" />
      </div>
      <p className={local.cardLabel}>Left to spend</p>
      {value === null ? (
        <Skeleton size="large" />
      ) : (
        <p className={local.cardValue} aria-label={format(value)}>
          <span aria-hidden="true">{format(shown)}</span>
        </p>
      )}
      <p className={local.cardHint}>{hint}</p>
    </div>
  )
}

/** The month at a glance: the money card, four figures, and spending against income. */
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
  const bar = spendShare(preferredIncomeTotal, currentMonthExpenseTotal)
  const barNote = bar.empty
    ? 'No income or spending yet this month'
    : bar.over > 0
      ? `${formatCurrency(bar.over)} more spent than earned`
      : `${Math.round(bar.share * 100)}% of income spent`

  const tiles = [
    { key: 'balance', name: 'Balance today', value: totalBalance, hint: 'In your bank', tone: local.toneBalance },
    { key: 'due', name: 'Still to pay', value: unpaidPlannedExpensesTotal, hint: 'Planned, not yet paid', tone: local.toneDue },
    {
      key: 'income',
      name: 'Income',
      value: preferredIncomeTotal,
      hint: (
        <>
          {incomeMonthLabel !== label && <span>{incomeMonthLabel}</span>}
          {renderTrend(incomeTrend)} {getTrendHint(incomeTrend)}
        </>
      ),
      tone: local.toneIncome,
    },
    {
      key: 'spent',
      name: 'Spent',
      value: currentMonthExpenseTotal,
      hint: (
        <>
          {renderTrend(expenseTrend)} {getTrendHint(expenseTrend)}
        </>
      ),
      tone: local.toneSpent,
    },
  ]

  return (
    <section className={local.summary} aria-label={`${label} summary`} aria-busy={loading || undefined}>
      <MoneyCard
        label={label}
        value={loading ? null : totalAfterDueBalance}
        hint={
          loading
            ? '\u00a0'
            : unpaidPlannedExpensesTotal > 0
              ? `After the ${formatCurrency(unpaidPlannedExpensesTotal)} still to pay`
              : 'Nothing planned is left to pay'
        }
        format={formatCurrency}
      />

      <div className={`${styles.card} ${local.panel}`}>
        <dl className={local.tiles}>
          {tiles.map((t) => (
            <div key={t.key} className={`${local.tile} ${t.tone}`}>
              <dt>
                <i className={local.dot} aria-hidden="true" />
                {t.name}
              </dt>
              <dd className={local.tileValue}>{loading ? <Skeleton size="small" /> : formatCurrency(t.value)}</dd>
              <dd className={local.tileHint}>{loading ? '\u00a0' : t.hint}</dd>
            </div>
          ))}
        </dl>

        {!loading && (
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
              <span className={`${local.barNote} ${bar.over > 0 ? local.over : ''}`}>{barNote}</span>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
