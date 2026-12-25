import { useCallback, useMemo, type ReactElement, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { OctagonAlert, TriangleAlert } from 'lucide-react'
import { usePreferences } from '../../context/PreferencesContext'
import type { Goal } from '../../types/app'
import SpeakBar from '../../voice/SpeakBar'
import { compactNumber, type Analysis } from '../analytics/analyze'
import { PaceChart } from '../analytics/charts'
import { Change, FindingLine } from '../analytics/parts'
import { addDays, addMonthsTo, dayName, daysIn, monthOf, shortMonth, type Period } from '../analytics/period'
import chart from '../analytics/Analytics.module.css'
import feature from '../features/Feature.module.css'
import { MONTHS } from '../features/useSignedIn'
import { categoryColors } from './categoryColors'
import CategorySpending from './CategorySpending'
import { safePerDay } from './home'
import PlannedExpenses from './PlannedExpenses'
import RecentExpenses from './RecentExpenses'
import SummaryGrid from './SummaryGrid'
import useHomeData from './useHomeData'
import styles from './Dashboard.module.css'

function Card({ title, note, action, className = '', children }: { title: string; note?: string; action?: ReactNode; className?: string; children: ReactNode }): ReactElement {
  return (
    <section className={`${feature.card} ${styles.card} ${className}`}>
      <header className={styles.cardHead}>
        <div>
          <h2 className={styles.cardTitle}>{title}</h2>
          {note && <p className={styles.note}>{note}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

const CardLink = ({ to, children }: { to: string; children: ReactNode }): ReactElement => (
  <Link to={to} className={`${feature.link} ${feature.small}`}>{children}</Link>
)

function Pace({ a, period, money, short }: { a: Analysis; period: Period; money: (n: number) => string; short: (n: number) => string }): ReactElement {
  const month = shortMonth(monthOf(period.start))
  const before = shortMonth(monthOf(period.compare.start))
  return (
    <Card
      title="Spending this month"
      note={a.expected != null ? `Expected to reach ${money(a.expected)} by ${dayName(period.end)}` : undefined}
      action={<CardLink to="/operations/analytics">Analytics</CardLink>}
    >
      <p className={chart.legend}>
        <span><i className={chart.keyNow} aria-hidden="true" />{month}</span>
        <span><i className={chart.keyBefore} aria-hidden="true" />{before}</span>
        {a.expected != null && <span><i className={chart.keyExpected} aria-hidden="true" />Expected</span>}
      </p>
      <PaceChart
        now={a.pace.now}
        before={a.pace.before}
        length={daysIn(period.start, period.end)}
        nowLabel={month}
        beforeLabel={before}
        dayLabel={(i) => ({ now: a.pace.days[i] ? dayName(a.pace.days[i]) : null, before: a.pace.daysBefore[i] ? dayName(a.pace.daysBefore[i]) : null })}
        tick={(i) => dayName(addDays(period.start, i))}
        expected={a.expected}
        limit={null}
        money={money}
        short={short}
      />
    </Card>
  )
}

function Goals({ goals, money }: { goals: Goal[]; money: (n: number) => string }): ReactElement | null {
  const open = goals.filter((g) => !g.reached)
  if (open.length === 0) return null
  return (
    <Card title="Goals" action={<CardLink to="/goals">All goals</CardLink>}>
      <ul className={styles.goals}>
        {open.slice(0, 3).map((g) => {
          const share = g.targetAmount > 0 ? Math.min(100, (g.saved / g.targetAmount) * 100) : 0
          return (
            <li key={g.id}>
              <span className={styles.goalTop}><span>{g.name}</span><strong>{Math.floor(share)}%</strong></span>
              <span className={feature.track} role="progressbar" aria-label={`${g.name} saved`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(share)}>
                <i className={feature.fill} style={{ display: 'block', width: `${share}%` }} />
              </span>
              <span className={styles.note}>
                {money(g.saved)} of {money(g.targetAmount)}{g.perMonthNeeded != null ? `, ${money(g.perMonthNeeded)} a month to get there` : ''}
              </span>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

/** The home page: what is left, what is still to pay, and how this month is going. */
export default function Dashboard(): ReactElement {
  const home = useHomeData()
  const { formatCurrency: money, maskAmount, currencyCode, currencySymbol } = usePreferences()
  const navigate = useNavigate()
  const { data, analysis: a, period, due } = home
  const short = useCallback((n: number) => maskAmount(`${currencySymbol}${compactNumber(n, currencyCode === 'INR')}`), [maskAmount, currencySymbol, currencyCode])

  const month = monthOf(period.start)
  const monthLabel = MONTHS[Number(month.slice(5)) - 1]
  const lastMonth = MONTHS[Number(monthOf(period.compare.start).slice(5)) - 1]
  const colors = useMemo(
    () => categoryColors([...home.expenseCategories.map((c) => c.userExpenseCategoryName), ...(data?.records.expenses.map((e) => e.category) ?? [])]),
    [home.expenseCategories, data],
  )
  const rows = useMemo(() => data?.records.expenses.filter((e) => e.date >= period.start && e.date <= period.end) ?? [], [data, period])
  const today = data?.today ?? period.until
  const left = home.balance - due.total
  const watch = (data?.budgets ?? []).filter((b) => b.state === 'OVER' || b.state === 'NEAR').sort((x, y) => (y.spent / (y.limit || 1)) - (x.spent / (x.limit || 1)))
  const pastIncome = a?.expected != null && a.income > 0 && a.expected > a.income ? a.expected - a.income : 0
  const isNew = data != null && data.records.expenses.length === 0 && data.records.incomes.length === 0 && home.plans.length === 0
  const inReview = month.endsWith('-12') || month.endsWith('-01')

  return (
    <div className={styles.page}>
      <h1 className={chart.srOnly}>Home</h1>
      <SpeakBar onAdded={() => void home.reload()} />

      {home.failed && (
        <div className={`${feature.error} ${styles.failed}`} role="alert">
          <span>{data ? 'These figures could not be updated and may be out of date.' : 'Your home page could not be loaded.'}</span>
          <button type="button" className={feature.secondary} onClick={() => void home.reload()}>Try again</button>
        </div>
      )}

      {(data || !home.failed) && (
        <SummaryGrid
          month={`${monthLabel} ${month.slice(0, 4)}`}
          money={money}
          figures={a && data ? {
            balance: home.balance,
            due: due.total,
            left,
            perDay: safePerDay(left, today, period.end),
            income: a.income,
            incomeFrom: data.records.incomeMonthPreference === 'P' ? `Received in ${MONTHS[Number(addMonthsTo(month, -1).slice(5)) - 1]}` : null,
            incomeChange: data.records.incomeMonthPreference === 'P' ? null : <Change percent={a.incomeBefore > 0 ? ((a.income - a.incomeBefore) / a.incomeBefore) * 100 : null} moreIsGood against={lastMonth} />,
            spent: a.spent,
            spentChange: a.spentChange != null ? <Change percent={a.spentChange} against={period.compare.label} /> : 'This month',
          } : null}
        />
      )}

      {!a && !home.failed && (
        <div className={styles.columns} aria-hidden="true">
          {[0, 1, 2].map((i) => <div key={i} className={`${feature.card} ${chart.skeletonTall}`} />)}
        </div>
      )}

      {a && data && isNew && (
        <Card title="Set up your month">
          <ol className={styles.steps}>
            <li><strong>Add your income.</strong> It is what the month has to live on. <CardLink to="/operations/income">Add income</CardLink></li>
            <li><strong>Add an expense.</strong> Say or type it at the top, such as “spent 250 on groceries”.</li>
            <li><strong>List what you pay every month.</strong> Rent, bills and EMIs are kept aside from what is left to spend. Use the list below.</li>
          </ol>
        </Card>
      )}

      {a && data && !isNew && (
        <div className={styles.lead}>
          <Pace a={a} period={period} money={money} short={short} />
          <Card title="Worth knowing" action={!home.isGuest && inReview ? <CardLink to="/insights">Your year in review</CardLink> : undefined}>
            <ul className={chart.findings}>
              {watch.slice(0, 3).map((b) => (
                <li key={b.categoryId}>
                  <Link to="/budgets" className={styles.alert} data-over={b.state === 'OVER' || undefined}>
                    {b.state === 'OVER' ? <OctagonAlert size={16} aria-hidden /> : <TriangleAlert size={16} aria-hidden />}
                    <span>
                      {b.state === 'OVER'
                        ? <><strong>{b.categoryName}</strong> is {money(b.spent - (b.limit ?? 0))} over its {money(b.limit ?? 0)} budget.</>
                        : <><strong>{b.categoryName}</strong> has {money((b.limit ?? 0) - b.spent)} left of its {money(b.limit ?? 0)} budget.</>}
                    </span>
                  </Link>
                </li>
              ))}
              {pastIncome > 0 && <li>This month is heading for {money(pastIncome)} more than you earned.</li>}
              {a.findings.slice(0, watch.length > 1 ? 3 : 4).map((f, i) => (
                <li key={i}><FindingLine f={f} money={money} against={period.compare.label} onCategory={(name) => navigate(`/operations/analytics?cat=${encodeURIComponent(name)}`)} /></li>
              ))}
              {watch.length === 0 && pastIncome === 0 && a.findings.length === 0 && <li>Nothing unusual so far.</li>}
            </ul>
          </Card>
        </div>
      )}

      {a && data && (
        <div className={styles.columns}>
          <PlannedExpenses
            month={monthLabel}
            today={today}
            plans={home.plans}
            groups={home.groups}
            coming={due.coming}
            due={due.total}
            saving={home.saving}
            money={money}
            categories={home.expenseCategories}
            onPaid={home.markPaid}
            onUnpaid={home.markUnpaid}
            onMove={home.moveCategory}
            onAdd={home.addPlan}
            onEdit={home.editPlan}
            onDelete={home.deletePlan}
          />
          {!isNew && (
            <>
              <RecentExpenses month={monthLabel} today={today} start={period.start} end={period.end} rows={rows} colors={colors} money={money} />
              <div className={styles.stack}>
                <CategorySpending against={period.compare.label} categories={a.categories} budgets={data.budgets} colors={colors} money={money} />
                <Goals goals={data.goals} money={money} />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
