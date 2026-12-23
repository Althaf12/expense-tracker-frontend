import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { Download, Table2, BarChart3 } from 'lucide-react'
import { apiErrorMessage, fetchYearReview } from '../../api'
import type { YearReview as Review } from '../../types/app'
import { usePreferences } from '../../context/PreferencesContext'
import SignInPanel from '../features/SignInPanel'
import { MONTHS, shortDate, useSignedIn } from '../features/useSignedIn'
import styles from '../features/Feature.module.css'
import own from './YearReview.module.css'

/** The latest year that can be reviewed: this one from December 1, otherwise last year. */
export function latestReviewYear(today = new Date()): number {
  return today.getMonth() === 11 ? today.getFullYear() : today.getFullYear() - 1
}

const SHORT = MONTHS.map((m) => m.slice(0, 3))

function MonthlyChart({ review, money }: { review: Review; money: (n: number) => string }): ReactElement {
  const [hover, setHover] = useState<number | null>(null)
  const width = 640
  const height = 220
  const top = 16
  const bottom = 28
  const left = 8
  const plotH = height - top - bottom
  const max = Math.max(...review.monthly, 1)
  const slot = (width - left * 2) / 12
  const barW = Math.min(28, slot - 8)
  const grid = [0.5, 1].map((f) => top + plotH - plotH * f)

  return (
    <div className={own.chart}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Spending by month in ${review.year}`} className={own.svg}>
        {grid.map((y) => (
          <line key={y} x1={left} x2={width - left} y1={y} y2={y} className={own.grid} />
        ))}
        <line x1={left} x2={width - left} y1={top + plotH} y2={top + plotH} className={own.axis} />
        {review.monthly.map((v, i) => {
          const h = v > 0 ? Math.max(4, (v / max) * plotH) : 0
          const x = left + slot * i + (slot - barW) / 2
          const y = top + plotH - h
          return (
            <g key={i}>
              {h > 0 && (
                <path
                  className={`${own.bar} ${hover === i ? own.barActive : ''}`}
                  d={`M${x},${top + plotH} V${y + 4} Q${x},${y} ${x + 4},${y} H${x + barW - 4} Q${x + barW},${y} ${x + barW},${y + 4} V${top + plotH} Z`}
                />
              )}
              <text x={x + barW / 2} y={height - 8} textAnchor="middle" className={own.tick}>
                {SHORT[i]}
              </text>
              {/* A hit area bigger than the bar, for pointer and keyboard */}
              <rect
                x={left + slot * i}
                y={top}
                width={slot}
                height={plotH}
                fill="transparent"
                tabIndex={0}
                aria-label={`${MONTHS[i]}: ${money(v)}`}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
              />
            </g>
          )
        })}
      </svg>
      {hover != null && (
        <div className={own.tooltip} style={{ left: `${((left + slot * hover + slot / 2) / width) * 100}%` }} role="status">
          <span className={own.tooltipLabel}>{MONTHS[hover]} {review.year}</span>
          <span className={styles.num}>{money(review.monthly[hover])}</span>
        </div>
      )}
    </div>
  )
}

function escapeXml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c] as string)
}

/** A 1080×1350 summary card as SVG markup, drawn to a PNG for sharing. */
function summarySvg(r: Review, money: (n: number) => string): string {
  const font = "font-family=\"'Segoe UI', Arial, sans-serif\""
  const cats = r.categories.slice(0, 3)
  const maxCat = Math.max(...cats.map((c) => c.total), 1)
  const rows = cats
    .map((c, i) => {
      const y = 760 + i * 120
      const w = Math.max(8, (c.total / maxCat) * 760)
      return `<text x="100" y="${y}" ${font} font-size="36" fill="#1c1638">${escapeXml(c.categoryName ?? 'Other')}</text>
<text x="980" y="${y}" ${font} font-size="36" fill="#1c1638" text-anchor="end">${escapeXml(money(c.total))}</text>
<rect x="100" y="${y + 22}" width="${w}" height="16" rx="8" fill="#5c9410"/>`
    })
    .join('\n')
  const saved = r.savedPercent != null ? `${r.savedPercent}% of income saved` : `${r.expenseCount} expenses`
  const merchant = r.topMerchants[0] ? `Most spent at ${r.topMerchants[0].name}` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
<rect width="1080" height="1350" fill="#f6f5fb"/>
<rect x="60" y="60" width="960" height="1230" rx="48" fill="#ffffff"/>
<text x="100" y="190" ${font} font-size="44" fill="#524b6e">My ${r.year} in review</text>
<text x="100" y="330" ${font} font-size="104" font-weight="600" fill="#1c1638">${escapeXml(money(r.totalSpent))}</text>
<text x="100" y="395" ${font} font-size="36" fill="#524b6e">spent across ${r.expenseCount} expenses</text>
<text x="100" y="520" ${font} font-size="44" font-weight="600" fill="#12865c">${escapeXml(saved)}</text>
<text x="100" y="580" ${font} font-size="36" fill="#524b6e">${escapeXml(merchant)}</text>
<text x="100" y="690" ${font} font-size="32" fill="#6a6485">Top categories</text>
${rows}
<text x="100" y="1230" ${font} font-size="28" fill="#6a6485">Expense Tracker</text>
</svg>`
}

async function downloadPng(r: Review, money: (n: number) => string): Promise<void> {
  const svg = new Blob([summarySvg(r, money)], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(svg)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('The image could not be drawn'))
      i.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = 1080
    canvas.height = 1350
    canvas.getContext('2d')?.drawImage(img, 0, 0)
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!png) throw new Error('The image could not be made')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(png)
    link.download = `year-in-review-${r.year}.png`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export default function YearReview(): ReactElement {
  const { userId, isGuest } = useSignedIn()
  const { formatCurrency } = usePreferences()
  const latest = latestReviewYear()
  const years = useMemo(() => Array.from({ length: 10 }, (_, i) => latest - i), [latest])
  const [year, setYear] = useState(latest)
  const [review, setReview] = useState<Review | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [asTable, setAsTable] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (isGuest) return
    setReview(null)
    setError(null)
    fetchYearReview(userId, year)
      .then(setReview)
      .catch((e) => setError(apiErrorMessage(e, 'The year in review could not be loaded. Try again.')))
  }, [userId, isGuest, year])

  if (isGuest) return <SignInPanel feature="Insights" />

  const maxCat = Math.max(...(review?.categories.map((c) => c.total) ?? [1]), 1)
  const empty = review != null && review.expenseCount === 0

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>Year in review</h1>
          <p className={styles.subtitle}>Where your money went, after refunds. This year’s review opens on December 1.</p>
        </div>
        <div className={styles.headerActions}>
          <select className={styles.select} style={{ width: 'auto' }} value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Year">
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <button
            type="button"
            className={styles.secondary}
            disabled={!review || empty || busy}
            onClick={() => {
              if (!review) return
              setBusy(true)
              downloadPng(review, formatCurrency)
                .catch(() => setError('The image could not be made in this browser.'))
                .finally(() => setBusy(false))
            }}
          >
            <Download size={16} aria-hidden /> Download image
          </button>
        </div>
      </header>

      {error && <p className={styles.error}>{error}</p>}
      {!review && !error && <p className={styles.muted}>Loading {year}…</p>}
      {empty && (
        <div className={`${styles.card} ${styles.empty}`}>
          <span>No expenses recorded in {year}.</span>
        </div>
      )}

      {review && !empty && (
        <>
          <section className={styles.card}>
            <div className={styles.stats}>
              <div className={styles.stat}>
                <span className={styles.statLabel}>Spent</span>
                <span className={styles.statValue}>{formatCurrency(review.totalSpent)}</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statLabel}>Income</span>
                <span className={styles.statValue}>{formatCurrency(review.totalIncome)}</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statLabel}>Saved</span>
                <span className={styles.statValue}>{review.savedPercent != null ? `${review.savedPercent}%` : '–'}</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statLabel}>Expenses</span>
                <span className={styles.statValue}>{review.expenseCount.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </section>

          <section className={styles.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <h2 className={styles.cardTitle} style={{ margin: 0 }}>Month by month</h2>
              <button type="button" className={styles.ghost} onClick={() => setAsTable((t) => !t)} aria-pressed={asTable}>
                {asTable ? <BarChart3 size={16} aria-hidden /> : <Table2 size={16} aria-hidden />}
                {asTable ? 'Show chart' : 'Show table'}
              </button>
            </div>
            {asTable ? (
              <table className={own.table}>
                <thead>
                  <tr><th scope="col">Month</th><th scope="col">Spent</th></tr>
                </thead>
                <tbody>
                  {review.monthly.map((v, i) => (
                    <tr key={i}><td>{MONTHS[i]}</td><td className={styles.num}>{formatCurrency(v)}</td></tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <MonthlyChart review={review} money={formatCurrency} />
            )}
          </section>

          <div className={styles.grid}>
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>Top categories</h2>
              <ol className={styles.list}>
                {review.categories.slice(0, 6).map((c) => (
                  <li key={c.categoryId} className={own.rankRow}>
                    <div className={own.rankHead}>
                      <span className={styles.rowTitle}>{c.categoryName ?? 'Deleted category'}</span>
                      <span className={styles.num}>{formatCurrency(c.total)}</span>
                    </div>
                    <div className={own.rankTrack}>
                      <div className={own.rankFill} style={{ width: `${(c.total / maxCat) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section className={styles.card}>
              <h2 className={styles.cardTitle}>Top merchants</h2>
              <ol className={styles.list}>
                {review.topMerchants.map((m) => (
                  <li key={m.name} className={styles.listRow}>
                    <div className={styles.grow}>
                      <div className={styles.rowTitle}>{m.name}</div>
                      <div className={styles.rowMeta}>{m.count} {m.count === 1 ? 'expense' : 'expenses'}</div>
                    </div>
                    <span className={styles.num}>{formatCurrency(m.total)}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section className={styles.card}>
              <h2 className={styles.cardTitle}>Biggest expense</h2>
              {review.biggestExpense && (
                <>
                  <div className={styles.statValue}>{formatCurrency(review.biggestExpense.amount)}</div>
                  <div className={styles.rowTitle}>{review.biggestExpense.name}</div>
                  <div className={styles.rowMeta}>
                    {shortDate(review.biggestExpense.date)}
                    {review.biggestExpense.categoryName ? ` · ${review.biggestExpense.categoryName}` : ''}
                  </div>
                </>
              )}
              {review.topTags.length > 0 && (
                <>
                  <p className={styles.sectionLabel} style={{ marginTop: '1.25rem' }}>Top tags</p>
                  <ul className={styles.list}>
                    {review.topTags.map((t) => (
                      <li key={t.name} className={styles.listRow}>
                        <span className={`${styles.grow} ${styles.rowTitle}`}>{t.name}</span>
                        <span className={styles.num}>{formatCurrency(t.total)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}
