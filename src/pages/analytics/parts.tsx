import type { ReactElement } from 'react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { WEEKDAYS } from '../features/useSignedIn'
import type { Finding } from './analyze'
import styles from './Analytics.module.css'

/** Spending more is the bad direction, earning more the good one; the arrow and words say it without colour. */
export function Change({ percent, moreIsGood = false, against }: { percent: number | null; moreIsGood?: boolean; against?: string }): ReactElement | null {
  if (percent == null) return null
  const rounded = Math.round(percent)
  if (rounded === 0) return <span className={styles.change}>Same{against ? ` as ${against}` : ''}</span>
  const Arrow = rounded > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={`${styles.change} ${rounded > 0 === moreIsGood ? styles.good : styles.bad}`}>
      <Arrow size={14} aria-hidden />
      <span>
        {rounded >= 300 ? `${Math.round(rounded / 100 + 1)}×` : `${Math.abs(rounded)}%`}
        <span className={against ? undefined : styles.srOnly}>{rounded >= 300 ? ' as much' : rounded > 0 ? ' more' : ' less'}</span>
      </span>
      {against && <span className={styles.against}>{rounded >= 300 ? 'as' : 'than'} {against}</span>}
    </span>
  )
}

export const plural = (n: number, one: string) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : `${one}s`}`

export function FindingLine({ f, money, against, onCategory }: { f: Finding; money: (n: number) => string; against: string; onCategory: (name: string) => void }): ReactElement {
  const link = (name: string) => <button type="button" className={styles.inlineLink} onClick={() => onCategory(name)}>{name}</button>
  switch (f.kind) {
    case 'up':
    case 'down':
      if (f.percent >= 300) return <>{link(f.category)} is {Math.round(f.percent / 100 + 1)} times what it was: {money(f.now)}, against {money(f.before)} in {against}.</>
      return <>{link(f.category)} is {f.kind} {Math.round(f.percent).toLocaleString('en-IN')}%: {money(f.now)}, against {money(f.before)} in {against}.</>
    case 'new':
      return <>{link(f.category)} is new: {money(f.now)}, and nothing in {against}.</>
    case 'overspent':
      return <>You spent {money(f.amount)} more than came in.</>
    case 'merchant':
      return <>{f.name} comes up most often: {f.count} times, {money(f.total)} in all.</>
    case 'single':
      return <>One expense, {f.name}, is {Math.round(f.share)}% of the total: {money(f.amount)}.</>
    case 'weekday':
      return <>{WEEKDAYS[f.day]} is your costliest day: {money(f.average)} on average, {money(f.others)} on other days.</>
    case 'quiet':
      return <>{plural(f.days, 'day')} of {f.of} went by without spending.</>
  }
}

