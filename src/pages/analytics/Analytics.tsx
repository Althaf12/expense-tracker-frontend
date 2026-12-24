import { useCallback, useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowDownRight, ArrowUpRight, BarChart3, ChevronLeft, ChevronRight, Table2, X } from 'lucide-react'
import { fetchAnalyticsRecords, fetchBudgets } from '../../api'
import { useAppDataContext } from '../../context/AppDataContext'
import { usePreferences } from '../../context/PreferencesContext'
import type { AnalyticsRecords, BudgetItem, SpentRow } from '../../types/app'
import { categoryColors } from '../dashboard/categoryColors'
import { MONTHS, todayIso, useSignedIn, WEEKDAYS } from '../features/useSignedIn'
import feature from '../features/Feature.module.css'
import { analyze, compactNumber, dayLevels, type Analysis, type Finding } from './analyze'
import { BarsChart, PaceChart } from './charts'
import {
  addDays, dayName, daysIn, isDate, isMonth, latestAt, MAX_CUSTOM_YEARS, monthName, monthOf, resolvePeriod, shiftMonths,
  shortMonth, spanName, step, weekday, type CompareWith, type Period, type Selection, type View,
} from './period'
import styles from './Analytics.module.css'

const VIEWS: { view: View; label: string }[] = [
  { view: 'month', label: 'Month' },
  { view: '3m', label: '3 months' },
  { view: '6m', label: '6 months' },
  { view: 'year', label: 'Year' },
  { view: 'custom', label: 'Custom' },
]
const TOP_CATEGORIES = 8

/** The page's choices live in the address, so Back, reload and a saved link keep them. */
function readSelection(params: URLSearchParams, today: string): Selection {
  const view = VIEWS.find((v) => v.view === params.get('view'))?.view ?? 'month'
  const latest = latestAt(view, today)
  const asked = params.get('at')
  let at = isMonth(asked) && asked >= '2000-01' && asked <= latest ? asked : latest
  if (view === 'year') at = `${at.slice(0, 4)}-12`
  let from = params.get('from')
  let to = params.get('to')
  if (!isDate(from) || !isDate(to) || from > to || from < '2000-01-01' || shiftMonths(from, MAX_CUSTOM_YEARS * 12) < to) {
    from = `${monthOf(today)}-01`
    to = today
  }
  return { view, at, from, to, compareWith: params.get('vs') === 'lastYear' ? 'lastYear' : 'previous' }
}

function Card({ title, note, action, wide, children }: { title: string; note?: string; action?: ReactNode; wide?: string; children: ReactNode }): ReactElement {
  return (
    <section className={`${feature.card} ${styles.card} ${wide ?? ''}`}>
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

/** Spending more is the bad direction, earning more the good one; the arrow and words say it without colour. */
function Change({ percent, moreIsGood = false, against }: { percent: number | null; moreIsGood?: boolean; against?: string }): ReactElement | null {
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

function Toggle<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }): ReactElement {
  return (
    <div className={styles.segments} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} className={o.value === value ? styles.segmentOn : undefined} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

function TableButton({ on, onClick }: { on: boolean; onClick: () => void }): ReactElement {
  return (
    <button type="button" className={feature.iconButton} onClick={onClick} aria-pressed={on} title={on ? 'Show chart' : 'Show as table'} aria-label={on ? 'Show chart' : 'Show as table'}>
      {on ? <BarChart3 size={17} aria-hidden /> : <Table2 size={17} aria-hidden />}
    </button>
  )
}

function DataTable({ head, rows }: { head: string[]; rows: string[][] }): ReactElement {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

const plural = (n: number, one: string) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : `${one}s`}`

function FindingLine({ f, money, against, onCategory }: { f: Finding; money: (n: number) => string; against: string; onCategory: (name: string) => void }): ReactElement {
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

function Calendar({ period, byDay, money }: { period: Period; byDay: Map<string, SpentRow[]>; money: (n: number) => string }): ReactElement {
  const [picked, setPicked] = useState<string | null>(null)
  useEffect(() => setPicked(null), [period.start])
  const totals = useMemo(() => new Map([...byDay].map(([d, rows]) => [d, rows.reduce((s, r) => s + r.amount, 0)])), [byDay])
  const levels = useMemo(() => dayLevels(totals), [totals])
  const days = Array.from({ length: daysIn(period.start, period.end) }, (_, i) => addDays(period.start, i))
  const rows = picked ? byDay.get(picked) ?? [] : []

  return (
    <>
      <div className={styles.calendar}>
        {WEEKDAYS.map((d) => <span key={d} className={styles.calendarHead} aria-hidden="true">{d.slice(0, 2)}</span>)}
        {days.map((d, i) => {
          const sum = totals.get(d) ?? 0
          return (
            <button
              key={d}
              type="button"
              className={styles.day}
              data-level={levels.get(d) ?? 0}
              data-future={d > period.until || undefined}
              aria-pressed={picked === d}
              style={i === 0 ? { gridColumnStart: weekday(d) + 1 } : undefined}
              title={`${dayName(d)}: ${money(sum)}`}
              aria-label={`${dayName(d)}: ${money(sum)}`}
              onClick={() => setPicked((p) => (p === d ? null : d))}
            >
              {Number(d.slice(8))}
            </button>
          )
        })}
      </div>
      <div className={styles.scale} aria-hidden="true">
        Less {[1, 2, 3, 4, 5].map((l) => <i key={l} data-level={l} />)} More
      </div>
      <div className={styles.dayDetail} aria-live="polite">
        {!picked && <p className={styles.note}>Choose a day to see its expenses.</p>}
        {picked && rows.length === 0 && <p className={styles.note}>Nothing spent on {dayName(picked)}.</p>}
        {picked && rows.length > 0 && (
          <>
            <p className={styles.dayTotal}><strong>{dayName(picked)}</strong><span className={feature.num}>{money(totals.get(picked) ?? 0)}</span></p>
            <ul className={styles.plainList}>
              {rows.map((r) => (
                <li key={r.id}><span className={styles.ellipsis}>{r.name}</span><span className={feature.num}>{money(r.amount)}</span></li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  )
}

function Categories({ a, colors, chosen, onChoose, money }: { a: Analysis; colors: Map<string, string>; chosen: string | null; onChoose: (name: string | null) => void; money: (n: number) => string }): ReactElement {
  const [all, setAll] = useState(false)
  const list = a.categories
  const spent = list.filter((c) => c.total > 0)
  const max = Math.max(...list.map((c) => c.total), 1)
  const hasBefore = list.some((c) => c.before > 0)
  if (list.length === 0) return <p className={styles.note}>No spending in this period.</p>
  return (
    <>
      {spent.length > 1 && (
        <div className={styles.ribbon} aria-hidden="true">
          {spent.map((c) => (
            <i key={c.name} style={{ flexGrow: c.total, background: colors.get(c.name) }} className={chosen && chosen !== c.name ? styles.dim : undefined} />
          ))}
        </div>
      )}
      <ul className={styles.ranked}>
        {(all ? list : list.slice(0, TOP_CATEGORIES)).map((c) => (
          <li key={c.name}>
            <button type="button" className={styles.rankedRow} aria-pressed={chosen === c.name} onClick={() => onChoose(chosen === c.name ? null : c.name)}>
              <span className={styles.rankedTop}>
                <i className={styles.dot} style={{ background: colors.get(c.name) }} aria-hidden="true" />
                <span className={`${styles.ellipsis} ${styles.rankedName}`}>{c.name}</span>
                <strong className={feature.num}>{money(c.total)}</strong>
              </span>
              <span className={styles.track}><i style={{ width: `${(c.total / max) * 100}%`, background: colors.get(c.name) }} /></span>
              <span className={styles.rankedMeta}>
                <span>{c.share > 0 && c.share < 1 ? 'under 1' : Math.round(c.share)}% · {plural(c.count, 'expense')}</span>
                {c.change != null ? <Change percent={c.change} /> : hasBefore && <span>New</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {list.length > TOP_CATEGORIES && (
        <button type="button" className={feature.ghost} onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${list.length}`}</button>
      )}
    </>
  )
}

export default function Analytics(): ReactElement {
  const { session, ensureExpenseCategories } = useAppDataContext()
  const { userId, isGuest } = useSignedIn()
  const { formatCurrency, maskAmount, currencyCode, currencySymbol } = usePreferences()
  const [params, setParams] = useSearchParams()
  const signedInOrGuest = session != null
  const today = todayIso()
  const selection = useMemo(() => readSelection(params, today), [params, today])
  const period = useMemo(() => resolvePeriod(selection, today), [selection, today])
  const asked = params.get('cat')

  const [records, setRecords] = useState<{ data: AnalyticsRecords; load: Period['load'] } | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [categoryNames, setCategoryNames] = useState<string[]>([])
  const [budgets, setBudgets] = useState<BudgetItem[]>([])
  const [spendingView, setSpendingView] = useState<'running' | 'split'>('running')
  const [spendingTable, setSpendingTable] = useState(false)
  const [monthsTable, setMonthsTable] = useState(false)
  const [draft, setDraft] = useState({ from: selection.from, to: selection.to })

  const change = useCallback((next: Partial<Record<keyof Selection | 'cat', string | null>>) => {
    setParams((old) => {
      const p = new URLSearchParams(old)
      const set = (key: string, value: string | null | undefined, usual: string | null = null) => {
        if (value === undefined) return
        if (value === null || value === usual) p.delete(key)
        else p.set(key, value)
      }
      set('view', next.view, 'month')
      set('at', next.at, monthOf(today))
      set('from', next.from)
      set('to', next.to)
      set('vs', next.compareWith, 'previous')
      set('cat', next.cat)
      return p
    }, { replace: true })
  }, [setParams, today])

  const { start: loadStart, end: loadEnd } = period.load
  useEffect(() => {
    if (!signedInOrGuest) return
    let current = true
    setLoading(true)
    setFailed(false)
    fetchAnalyticsRecords(userId, loadStart, loadEnd)
      .then((data) => current && setRecords({ data, load: { start: loadStart, end: loadEnd } }))
      .catch(() => current && setFailed(true))
      .finally(() => current && setLoading(false))
    return () => {
      current = false
    }
  }, [signedInOrGuest, userId, loadStart, loadEnd, attempt])

  useEffect(() => {
    ensureExpenseCategories()
      .then((list) => setCategoryNames(list.map((c) => c.userExpenseCategoryName)))
      .catch(() => { /* colours then come from the loaded expenses alone */ })
  }, [ensureExpenseCategories])

  // The page keeps the last drawn period, dimmed, until the new one has arrived
  const fresh = records != null && records.load.start === loadStart && records.load.end === loadEnd
  const [shown, setShown] = useState<{ period: Period; view: View } | null>(null)
  useEffect(() => {
    if (fresh) setShown({ period, view: selection.view })
  }, [fresh, period, selection.view])
  const drawn = fresh ? { period, view: selection.view } : shown
  const data = records?.data

  const category = asked && data?.expenses.some((e) => e.category === asked) ? asked : null
  const a = useMemo(() => (data && drawn ? analyze(data, drawn.period, category) : null), [data, drawn?.period, category])
  const names = useMemo(() => [...new Set([...categoryNames, ...(data?.expenses.map((e) => e.category) ?? [])])].sort((x, y) => x.localeCompare(y)), [categoryNames, data])
  const colors = useMemo(() => categoryColors(names), [names])
  const choices = useMemo(() => [...new Set(data?.expenses.map((e) => e.category) ?? [])].sort((x, y) => x.localeCompare(y)), [data])

  // A category's monthly budget, drawn on its month
  const budgetMonth = selection.view === 'month' && category && !isGuest ? selection.at : null
  useEffect(() => {
    if (!budgetMonth) return
    let current = true
    fetchBudgets(userId, Number(budgetMonth.slice(0, 4)), Number(budgetMonth.slice(5)))
      .then((b) => current && setBudgets(b.items))
      .catch(() => current && setBudgets([]))
    return () => {
      current = false
    }
  }, [budgetMonth, userId])
  const budget = budgetMonth ? budgets.find((b) => b.categoryName === category)?.limit ?? null : null

  const money = formatCurrency
  const short = useCallback((n: number) => maskAmount(`${currencySymbol}${compactNumber(n, currencyCode === 'INR')}`), [maskAmount, currencySymbol, currencyCode])
  const chooseCategory = (cat: string | null) => change({ cat })
  const chooseView = (view: View) => {
    if (view === 'custom') {
      const range = { from: period.start, to: period.until }
      setDraft(range)
      change({ view, ...range })
    } else {
      // Stay near the period on screen
      const near = selection.view === 'custom' ? monthOf(selection.to) : selection.at
      const latest = latestAt(view, today)
      change({ view, at: view === 'year' ? `${near.slice(0, 4)}-12` : near > latest ? latest : near, from: null, to: null })
    }
  }
  const rangeProblem = !isDate(draft.from) || !isDate(draft.to) ? 'Choose both dates.'
    : draft.from > draft.to ? 'The first date is after the second.'
      : draft.from < '2000-01-01' ? 'Choose a date from 2000 on.'
        : shiftMonths(draft.from, MAX_CUSTOM_YEARS * 12) < draft.to ? `Choose ${MAX_CUSTOM_YEARS} years or less.` : null
  const changeDraft = (part: Partial<typeof draft>) => {
    const next = { ...draft, ...part }
    setDraft(next)
    if (isDate(next.from) && isDate(next.to) && next.from <= next.to && next.from >= '2000-01-01' && shiftMonths(next.from, MAX_CUSTOM_YEARS * 12) >= next.to) change(next)
  }

  const p = drawn?.period
  const against = p?.compare.label ?? ''
  const nothing = a != null && a.count === 0 && a.income === 0 && a.spentBefore === 0
  const isMonthView = drawn?.view === 'month'
  const unitName = a?.bucketUnit ?? 'day'
  const savedNote = (income: number, spent: number) => (income >= spent ? `${money(income - spent)} left over` : `${money(spent - income)} short`)

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <h1 className={styles.srOnly}>Analytics</h1>
        <div className={styles.controls}>
          <Toggle label="Period" value={selection.view} options={VIEWS.map((v) => ({ value: v.view, label: v.label }))} onChange={chooseView} />
          {selection.view === 'custom' ? (
            <div className={styles.range}>
              <input type="date" className={feature.input} aria-label="From" value={draft.from} onChange={(e) => changeDraft({ from: e.target.value })} />
              <span>to</span>
              <input type="date" className={feature.input} aria-label="To" value={draft.to} onChange={(e) => changeDraft({ to: e.target.value })} />
            </div>
          ) : (
            <div className={styles.stepper}>
              <button type="button" className={feature.iconButton} aria-label="Earlier" onClick={() => change({ at: step(selection, -1, today).at })}>
                <ChevronLeft size={18} aria-hidden />
              </button>
              <span aria-live="polite">{period.label}</span>
              <button type="button" className={feature.iconButton} aria-label="Later" disabled={selection.at >= latestAt(selection.view, today)} onClick={() => change({ at: step(selection, 1, today).at })}>
                <ChevronRight size={18} aria-hidden />
              </button>
            </div>
          )}
          {selection.view !== 'year' && (
            <select className={`${feature.select} ${styles.select}`} aria-label="Compare with" value={selection.compareWith} onChange={(e) => change({ compareWith: e.target.value as CompareWith })}>
              <option value="previous">{selection.view === 'month' ? 'vs month before' : 'vs period before'}</option>
              <option value="lastYear">vs last year</option>
            </select>
          )}
          <select className={`${feature.select} ${styles.select}`} aria-label="Category" value={category ?? ''} onChange={(e) => chooseCategory(e.target.value || null)}>
            <option value="">All categories</option>
            {choices.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {category && (
            <button type="button" className={feature.ghost} onClick={() => chooseCategory(null)}><X size={15} aria-hidden /> Clear {category}</button>
          )}
        </div>
        {selection.view === 'custom' && rangeProblem && <p className={feature.error} role="alert">{rangeProblem}</p>}
      </header>

      {failed && (
        <div className={`${feature.error} ${styles.failed}`} role="alert">
          <span>Your analytics could not be loaded.</span>
          <button type="button" className={feature.secondary} onClick={() => setAttempt((n) => n + 1)}>Try again</button>
        </div>
      )}
      {data?.truncated && <p className={styles.note}>This period has more expenses than can be shown at once, so the oldest are left out. Choose a shorter period for exact totals.</p>}

      {!a && !failed && (
        <div className={styles.grid} aria-busy="true" aria-label="Loading analytics">
          <div className={`${feature.card} ${styles.full} ${styles.skeleton}`} />
          <div className={`${feature.card} ${styles.two} ${styles.skeletonTall}`} />
          <div className={`${feature.card} ${styles.skeletonTall}`} />
        </div>
      )}

      {a && p && nothing && (
        <div className={`${feature.card} ${feature.empty}`}>
          <strong>Nothing recorded for {p.label}</strong>
          <span>Add an expense or income for this period, or look at an earlier one with the arrows.</span>
        </div>
      )}

      {a && p && !nothing && (
        <div className={`${styles.grid} ${(!fresh || loading) && !failed ? styles.stale : ''}`} aria-busy={!fresh || undefined}>
          <section className={`${feature.card} ${styles.full} ${styles.summary}`} aria-label={`Summary of ${p.label}`}>
            <div className={styles.hero}>
              <span className={styles.label}>{category ? `Spent on ${category}` : 'Spent'}</span>
              <strong className={styles.heroValue}>{money(a.spent)}</strong>
              {a.spentChange != null ? <Change percent={a.spentChange} against={against} /> : <span className={styles.change}>Nothing in {against} to compare with</span>}
            </div>
            <dl className={styles.tiles}>
              {category ? (
                <div>
                  <dt>Share of spending</dt>
                  <dd>{Math.round(a.shareOfAll ?? 0)}%</dd>
                </div>
              ) : (
                <>
                  <div>
                    <dt>Income</dt>
                    <dd>{money(a.income)}</dd>
                    <Change percent={a.incomeBefore > 0 ? ((a.income - a.incomeBefore) / a.incomeBefore) * 100 : null} moreIsGood />
                  </div>
                  <div>
                    <dt>{a.left >= 0 ? 'Left over' : 'Overspent'}</dt>
                    <dd>{money(Math.abs(a.left))}</dd>
                    {a.savedPercent != null && a.left >= 0 && <span className={styles.change}>{Math.round(a.savedPercent)}% of income</span>}
                  </div>
                </>
              )}
              <div>
                <dt>Average a day</dt>
                <dd>{money(a.perDay)}</dd>
                {a.perDayBefore > 0 && <span className={styles.change}>{money(a.perDayBefore)} before</span>}
              </div>
              {a.expected != null ? (
                <div>
                  <dt>Expected by {dayName(p.end)}</dt>
                  <dd>{money(a.expected)}</dd>
                  <span className={styles.change}>from your last months</span>
                </div>
              ) : (
                <div>
                  <dt>Expenses</dt>
                  <dd>{a.count.toLocaleString('en-IN')}</dd>
                  {a.count > 0 && <span className={styles.change}>{money(a.spent / a.count)} each</span>}
                </div>
              )}
            </dl>
          </section>

          <Card
            title={category ? `Spending on ${category}` : 'Spending'}
            wide={styles.two}
            action={
              <div className={styles.cardActions}>
                <Toggle label="Spending chart" value={spendingView} onChange={setSpendingView} options={[{ value: 'running', label: 'Running total' }, { value: 'split', label: `By ${unitName}` }]} />
                <TableButton on={spendingTable} onClick={() => setSpendingTable((v) => !v)} />
              </div>
            }
          >
            {spendingView === 'running' && !spendingTable && (
              <p className={styles.legend}>
                <span><i className={styles.keyNow} aria-hidden="true" />{p.label}</span>
                <span><i className={styles.keyBefore} aria-hidden="true" />{selectionName(p)}</span>
                {a.expected != null && <span><i className={styles.keyExpected} aria-hidden="true" />Expected</span>}
              </p>
            )}
            {spendingTable ? (
              spendingView === 'running' ? (
                <DataTable
                  head={['Day', p.label, selectionName(p)]}
                  rows={Array.from({ length: Math.max(a.pace.now.length, a.pace.before.length) }, (_, i) => [
                    String(i + 1), i < a.pace.now.length ? money(a.pace.now[i]) : '–', i < a.pace.before.length ? money(a.pace.before[i]) : '–',
                  ])}
                />
              ) : (
                <DataTable head={[unitName.charAt(0).toUpperCase() + unitName.slice(1), 'Spent']} rows={a.buckets.map((b) => [b.title, money(b.total)])} />
              )
            ) : spendingView === 'running' ? (
              <PaceChart
                now={a.pace.now}
                before={a.pace.before}
                length={daysIn(p.start, p.end)}
                nowLabel={p.label}
                beforeLabel={selectionName(p)}
                dayLabel={(i) => ({ now: a.pace.days[i] ? dayName(a.pace.days[i]) : null, before: a.pace.daysBefore[i] ? dayName(a.pace.daysBefore[i]) : null })}
                tick={(i) => dayName(addDays(p.start, i))}
                expected={a.expected}
                limit={budget != null && isMonthView ? { amount: budget, label: `Budget ${money(budget)}` } : null}
                money={money}
                short={short}
              />
            ) : (
              <BarsChart
                label={`Spending by ${unitName}, ${p.label}`}
                groups={a.buckets.map((b) => ({ key: b.key, tick: b.tick, title: b.title, values: [b.total] }))}
                series={[{ name: 'spent', bar: styles.barSpent, mark: styles.keyNow }]}
                money={money}
                short={short}
              />
            )}
          </Card>

          <Card title="What stands out">
            {a.findings.length === 0 ? (
              <p className={styles.note}>Nothing unusual in {p.label}.</p>
            ) : (
              <ul className={styles.findings}>
                {a.findings.map((f, i) => <li key={i}><FindingLine f={f} money={money} against={against} onCategory={chooseCategory} /></li>)}
              </ul>
            )}
          </Card>

          <Card title="Categories" note={`Change is against ${against}. Choose one to see only its spending.`} wide={styles.two}>
            <Categories a={a} colors={colors} chosen={category} onChoose={chooseCategory} money={money} />
          </Card>

          <Card title={isMonthView ? 'Day by day' : 'Days of the week'} note={isMonthView ? undefined : 'Average spent on each'}>
            {isMonthView ? (
              <Calendar period={p} byDay={a.byDay} money={money} />
            ) : (
              <ul className={styles.weekdays}>
                {a.weekdays.map((w, i) => (
                  <li key={i}>
                    <span>{WEEKDAYS[i]}</span>
                    <span className={styles.track}><i className={styles.fillSpent} style={{ width: `${(w.average / Math.max(...a.weekdays.map((d) => d.average), 1)) * 100}%` }} /></span>
                    <span className={feature.num}>{money(w.average)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title={category ? `${category} month by month` : 'Income and spending by month'}
            note="Choose a month to open it."
            wide={styles.two}
            action={<TableButton on={monthsTable} onClick={() => setMonthsTable((v) => !v)} />}
          >
            {!category && !monthsTable && (
              <p className={styles.legend}>
                <span><i className={styles.boxIncome} aria-hidden="true" />Income</span>
                <span><i className={styles.boxSpent} aria-hidden="true" />Spent</span>
              </p>
            )}
            {monthsTable ? (
              <DataTable
                head={category ? ['Month', 'Spent'] : ['Month', 'Income', 'Spent', 'Left over']}
                rows={a.months.map((m) => (category ? [monthName(m.month), money(m.spent)] : [monthName(m.month), money(m.income), money(m.spent), money(m.income - m.spent)]))}
              />
            ) : (
              <BarsChart
                label={category ? `Spending on ${category} by month` : 'Income and spending by month'}
                groups={a.months.map((m) => ({
                  key: m.month,
                  tick: m.month.endsWith('-01') ? `${shortMonth(m.month)} ’${m.month.slice(2, 4)}` : shortMonth(m.month),
                  title: `${MONTHS[Number(m.month.slice(5)) - 1]} ${m.month.slice(0, 4)}`,
                  values: category ? [m.spent] : [m.income, m.spent],
                  faded: !m.inPeriod,
                  note: category ? undefined : savedNote(m.income, m.spent),
                }))}
                series={category
                  ? [{ name: 'spent', bar: styles.barSpent, mark: styles.keyNow }]
                  : [{ name: 'income', bar: styles.barIncome, mark: styles.keyIncome }, { name: 'spent', bar: styles.barSpent, mark: styles.keyNow }]}
                money={money}
                short={short}
                height={300}
                onPick={(month) => change({ view: 'month', at: month > monthOf(today) ? monthOf(today) : month })}
                pickLabel="Open this month"
              />
            )}
          </Card>

          <Card title="Where it goes" note="Shops and services, by total">
            {a.merchants.length === 0 ? <p className={styles.note}>No spending in this period.</p> : (
              <ol className={styles.plainList}>
                {a.merchants.slice(0, 6).map((m) => (
                  <li key={m.name}>
                    <span className={styles.ellipsis}>{m.name}<small>{plural(m.count, 'expense')}</small></span>
                    <span className={feature.num}>{money(m.total)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card title="Biggest expenses" note="The largest from each place" wide={category ? styles.full : styles.two}>
            {a.biggest.length === 0 ? <p className={styles.note}>No spending in this period.</p> : (
              <ol className={styles.plainList}>
                {a.biggest.map((r) => (
                  <li key={r.id}>
                    <span className={styles.ellipsis}>{r.name}<small>{dayName(r.date)} · {r.category}</small></span>
                    <span className={feature.num}>{money(r.amount)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          {!category && (
            <Card title="Where income comes from" note={data?.incomeMonthPreference === 'P' ? 'Income counts for the month after you receive it, as set in your profile.' : undefined}>
              {a.sources.length === 0 ? <p className={styles.note}>No income for this period.</p> : (
                <ul className={styles.plainList}>
                  {a.sources.slice(0, 6).map((s) => (
                    <li key={s.name}>
                      <span className={styles.ellipsis}>{s.name}<small>{Math.round((s.total / a.income) * 100)}% of income</small></span>
                      <span className={feature.num}>{money(s.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  )
}

/** The running total draws the whole other period, not only the days compared. */
const selectionName = (p: Period): string => spanName(p.compare.start, p.compare.end)
