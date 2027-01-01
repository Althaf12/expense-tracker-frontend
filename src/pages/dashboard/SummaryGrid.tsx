import type { ReactElement, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Skeleton from '../../components/Skeleton'
import feature from '../features/Feature.module.css'
import { spendShare } from './passbook'
import { useCountUp } from './useCountUp'
import local from './SummaryGrid.module.css'

export type Figures = {
  /** In the bank today */
  balance: number
  /** The part of it that is the next month's salary */
  kept: number
  keptFor: string
  due: number
  left: number
  perDay: { amount: number; days: number } | null
  income: number
  /** The month the income came in, when it is not this one */
  incomeFrom: string | null
  incomeChange: ReactNode
  spent: number
  spentChange: ReactNode
}

type Props = {
  month: string
  /** Null while loading */
  figures: Figures | null
  money: (v: number) => string
}

/** The lime "This month" card, drawn like a bank card, holding what is left to spend. */
function MoneyCard({ month, figures, money }: Props): ReactElement {
  const shown = useCountUp(figures?.left ?? 0)
  const short = figures != null && figures.left < 0
  return (
    <div className={local.moneyCard}>
      <div className={local.cardTop}>
        <span className={local.cardPeriod}>{month}</span>
        <span className={local.chip} aria-hidden="true" />
      </div>
      <p className={local.cardLabel}>{short ? 'Short this month' : 'Left to spend'}</p>
      {figures ? (
        <p className={local.cardValue} aria-label={money(Math.abs(figures.left))}>
          <span aria-hidden="true">{money(Math.abs(shown))}</span>
        </p>
      ) : (
        <Skeleton size="large" />
      )}
      <p className={local.cardHint}>
        {!figures ? '\u00a0' : figures.due > 0 ? `After the ${money(figures.due)} still to pay` : 'Nothing is left to pay this month'}
      </p>
      {figures?.perDay && (
        <p className={local.perDay}>
          {figures.perDay.days === 1
            ? <><strong>{money(figures.perDay.amount)}</strong> for today, the last day</>
            : <><strong>{money(figures.perDay.amount)}</strong> a day for {figures.perDay.days} days</>}
        </p>
      )}
    </div>
  )
}

/** The month at a glance: the money card, four figures that open their page, and spending against income. */
export default function SummaryGrid({ month, figures, money }: Props): ReactElement {
  const bar = spendShare(figures?.income ?? 0, figures?.spent ?? 0)
  const barNote = bar.empty
    ? 'No income or spending yet this month'
    : bar.over > 0
      ? `${money(bar.over)} more spent than earned`
      : `${Math.round(bar.share * 100)}% of income spent`

  const tiles: { name: string; value?: number; hint: ReactNode; tone: string; to: string }[] = [
    { name: 'Balance today', value: figures?.balance, hint: figures && figures.kept > 0 ? `${money(figures.kept)} is for ${figures.keptFor}` : 'In your bank', tone: local.toneBalance, to: '/operations/monthly-balance' },
    { name: 'Still to pay', value: figures?.due, hint: 'Until the month ends', tone: local.toneDue, to: '#to-pay' },
    { name: 'Income', value: figures?.income, hint: <>{figures?.incomeFrom && <span>{figures.incomeFrom}</span>}{figures?.incomeChange}</>, tone: local.toneIncome, to: '/operations/income' },
    { name: 'Spent', value: figures?.spent, hint: figures?.spentChange, tone: local.toneSpent, to: '/operations/expenses' },
  ]

  return (
    <section className={local.summary} aria-label={`${month} summary`} aria-busy={!figures || undefined}>
      <MoneyCard month={month} figures={figures} money={money} />
      <div className={`${feature.card} ${local.panel}`}>
        <ul className={local.tiles}>
          {tiles.map((t) => {
            const inside = (
              <>
                <span className={local.tileName}><i className={local.dot} aria-hidden="true" />{t.name}</span>
                <span className={local.tileValue}>{t.value == null ? <Skeleton size="small" /> : money(t.value)}</span>
                <span className={local.tileHint}>{figures ? t.hint : '\u00a0'}</span>
              </>
            )
            return (
              <li key={t.name}>
                {t.to.startsWith('#')
                  ? <a href={t.to} className={`${local.tile} ${t.tone}`} onClick={(e) => { e.preventDefault(); document.querySelector(t.to)?.scrollIntoView({ block: 'start' }) }}>{inside}</a>
                  : <Link to={t.to} className={`${local.tile} ${t.tone}`}>{inside}</Link>}
              </li>
            )
          })}
        </ul>
        {figures && (
          <div className={local.compare}>
            <div className={`${local.bar} ${bar.empty ? local.barEmpty : ''}`} role="img" aria-label={`Spent ${money(figures.spent)} of ${money(figures.income)} income. ${barNote}`}>
              <span className={local.barFill} style={{ width: `${bar.share * 100}%` }} />
            </div>
            <p className={`${local.barNote} ${bar.over > 0 ? local.over : ''}`}>{barNote}</p>
          </div>
        )}
      </div>
    </section>
  )
}
