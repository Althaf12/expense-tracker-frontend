import type { ReactElement } from 'react'
import { Link } from 'react-router-dom'
import feature from '../features/Feature.module.css'
import type { AfterSalary as Figures } from './home'
import styles from './AfterSalary.module.css'

type Props = {
  figures: Figures
  month: string
  nextMonth: string
  money: (n: number) => string
  dayName: (iso: string) => string
}

/** What the bank will hold once this month's salary is in, and how much of it this month has used up. */
export default function AfterSalary({ figures: f, month, nextMonth, money, dayName }: Props): ReactElement {
  const waiting = f.coming.length > 0
  const names = f.coming.map((e) => `${e.name} ${money(e.amount)} on ${dayName(e.date)}`).join(', ')
  return (
    <section className={`${feature.card} ${styles.card}`} aria-label="After your salary">
      <header className={styles.head}>
        <div>
          <h2 className={styles.title}>After your salary</h2>
          <p className={styles.note}>
            {waiting ? `Expected: ${names}` : `${money(f.received)} received in ${month}, for ${nextMonth}`}
            {waiting && f.received > 0 && `. ${money(f.received)} is in already`}
          </p>
        </div>
        <Link to="/operations/next-month-estimates" className={`${feature.link} ${feature.small}`}>Edit estimates</Link>
      </header>
      <dl className={styles.facts}>
        <div>
          <dt>{waiting ? 'Balance after salary' : 'Balance with salary'}</dt>
          <dd>{money(f.bankAfter)}</dd>
          <dd className={styles.hint}>{waiting ? `${money(f.bank)} now, plus ${money(f.comingTotal)}` : 'In your bank today'}</dd>
        </div>
        <div>
          <dt>{f.over > 0 ? `Overspent in ${month}` : `Left over from ${month}`}</dt>
          <dd className={f.over > 0 ? styles.over : styles.good}>{money(f.over > 0 ? f.over : f.leftOver)}</dd>
          <dd className={styles.hint}>
            {f.over > 0 && f.overToPay > 0 && f.over > f.overToPay
              ? `${money(f.over - f.overToPay)} spent, ${money(f.overToPay)} still to pay`
              : f.over > 0
                ? f.overToPay > 0 ? 'Once everything still to pay is paid' : f.keepsForNext ? 'Taken from the new salary' : 'More than you had'
                : 'After what is still to pay'}
          </dd>
        </div>
        <div>
          <dt>{nextMonth} starts with</dt>
          <dd className={f.next < 0 ? styles.over : undefined}>{money(f.next)}</dd>
          <dd className={styles.hint}>After {month} is paid for</dd>
        </div>
      </dl>
    </section>
  )
}
