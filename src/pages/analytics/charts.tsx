import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement, type ReactNode, type RefObject } from 'react'
import { axisTicks } from './analyze'
import styles from './Analytics.module.css'

type Money = (n: number) => string

/** Charts are drawn at their real width, so text keeps its size on a phone. */
function useWidth(): [RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(el.clientWidth)
    const observer = new ResizeObserver(() => setWidth(el.clientWidth))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}

const HEIGHT = 240
const TOP = 12
const BOTTOM = 26

/** Wide enough for the longest axis label at this text size */
const gutter = (labels: string[]) => Math.max(...labels.map((l) => l.length)) * 6.6 + 12

function Axis({ ticks, left, width, height, short }: { ticks: number[]; left: number; width: number; height: number; short: Money }): ReactElement {
  const max = ticks[ticks.length - 1]
  const base = height - BOTTOM
  const plot = base - TOP
  return (
    <g aria-hidden="true">
      {ticks.map((t) => {
        const y = base - (t / max) * plot
        return (
          <g key={t}>
            <line x1={left} x2={width} y1={y} y2={y} className={t === 0 ? styles.axis : styles.gridLine} />
            <text x={left - 8} y={y + 4} textAnchor="end" className={styles.tick}>{short(t)}</text>
          </g>
        )
      })}
    </g>
  )
}

function Tooltip({ x, width, title, children }: { x: number; width: number; title: string; children: ReactNode }): ReactElement {
  // Beside the pointer, on the side that has room
  const right = x > width / 2
  return (
    <div className={styles.tooltip} style={right ? { right: width - x + 12 } : { left: x + 12 }} role="status">
      <span className={styles.tooltipTitle}>{title}</span>
      {children}
    </div>
  )
}

export function TooltipRow({ mark, value, label }: { mark?: string; value: string; label: string }): ReactElement {
  return (
    <span className={styles.tooltipRow}>
      {mark && <i className={mark} aria-hidden="true" />}
      <strong>{value}</strong>
      <span>{label}</span>
    </span>
  )
}

type PaceProps = {
  now: number[]
  before: number[]
  /** Number of days in the whole period */
  length: number
  nowLabel: string
  beforeLabel: string
  /** Name of day i in each period; null when that period is shorter */
  dayLabel: (i: number) => { now: string | null; before: string | null }
  tick: (i: number) => string
  expected: number | null
  limit: { amount: number; label: string } | null
  money: Money
  short: Money
}

/** Running total by day, against the other period. */
export function PaceChart({ now, before, length, nowLabel, beforeLabel, dayLabel, tick, expected, limit, money, short }: PaceProps): ReactElement {
  const [ref, width] = useWidth()
  const [active, setActive] = useState<number | null>(null)
  const height = HEIGHT
  const days = Math.max(length, before.length, 2)
  const ticks = axisTicks(Math.max(now[now.length - 1] ?? 0, before[before.length - 1] ?? 0, expected ?? 0, limit?.amount ?? 0))
  const max = ticks[ticks.length - 1]
  const base = height - BOTTOM
  const plot = base - TOP
  const left = gutter(ticks.map(short))
  const right = width - 10
  const x = (i: number) => left + 6 + (i / (days - 1)) * (right - left - 6)
  const y = (v: number) => base - (v / max) * plot
  const path = (values: number[]) => values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  const last = now.length - 1
  const every = Math.max(1, Math.ceil(days / Math.max(2, Math.floor((right - left) / 64))))

  const fromPointer = (e: PointerEvent<SVGSVGElement>) => {
    const at = e.clientX - e.currentTarget.getBoundingClientRect().left
    setActive(Math.min(days - 1, Math.max(0, Math.round(((at - left - 6) / (right - left - 6)) * (days - 1)))))
  }
  const onKey = (e: KeyboardEvent) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, PageUp: -7, PageDown: 7 }
    if (e.key === 'Escape') setActive(null)
    if (!(e.key in moves)) return
    e.preventDefault()
    setActive((a) => Math.min(days - 1, Math.max(0, (a ?? last) + moves[e.key])))
  }

  const names = active != null ? dayLabel(active) : null
  return (
    <div className={styles.chart} ref={ref}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          tabIndex={0}
          aria-label={`Running total of spending. ${nowLabel}: ${money(now[last] ?? 0)}. ${beforeLabel}: ${money(before[before.length - 1] ?? 0)}. Use the arrow keys to read each day.`}
          onPointerMove={fromPointer}
          onPointerDown={fromPointer}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKey}
          onFocus={(e) => e.currentTarget.matches(':focus-visible') && setActive(last)}
          onBlur={() => setActive(null)}
        >
          <Axis ticks={ticks} left={left} width={width} height={height} short={short} />
          {Array.from({ length: Math.ceil(days / every) }, (_, n) => n * every).filter((i) => i < length).map((i) => (
            <text key={i} x={x(i)} y={height - 6} textAnchor={x(i) + 20 > width ? 'end' : 'middle'} className={styles.tick} aria-hidden="true">{tick(i)}</text>
          ))}
          {limit && (
            <g>
              <line x1={left} x2={width} y1={y(limit.amount)} y2={y(limit.amount)} className={styles.limitLine} />
              <text x={left + 6} y={y(limit.amount) - 6} className={styles.limitLabel}>{limit.label}</text>
            </g>
          )}
          {before.length > 0 && <path d={path(before)} className={styles.lineBefore} />}
          {last >= 0 && (
            <>
              <path d={`${path(now)}L${x(last)},${base}L${x(0)},${base}Z`} className={styles.area} />
              <path d={path(now)} className={styles.lineNow} />
              {expected != null && (
                <>
                  <path d={`M${x(last)},${y(now[last])}L${x(length - 1)},${y(expected)}`} className={styles.lineExpected} />
                  <circle cx={x(length - 1)} cy={y(expected)} r={4} className={styles.dotExpected} />
                </>
              )}
              <circle cx={x(last)} cy={y(now[last])} r={5} className={styles.dotNow} />
            </>
          )}
          {active != null && (
            <g aria-hidden="true">
              <line x1={x(active)} x2={x(active)} y1={TOP} y2={base} className={styles.crosshair} />
              {active < before.length && <circle cx={x(active)} cy={y(before[active])} r={4} className={styles.dotBefore} />}
              {active <= last && <circle cx={x(active)} cy={y(now[active])} r={5} className={styles.dotNow} />}
            </g>
          )}
        </svg>
      )}
      {active != null && names && (
        <Tooltip x={x(active)} width={width} title={`Day ${active + 1}`}>
          {active <= last && names.now && <TooltipRow mark={styles.keyNow} value={money(now[active])} label={`by ${names.now}`} />}
          {active < before.length && names.before && <TooltipRow mark={styles.keyBefore} value={money(before[active])} label={`by ${names.before}`} />}
          {active > last && expected != null && active === length - 1 && <TooltipRow mark={styles.keyExpected} value={money(expected)} label="expected" />}
        </Tooltip>
      )}
    </div>
  )
}

export type BarGroup = { key: string; tick: string; title: string; values: number[]; faded?: boolean; note?: string }

/** Columns from one baseline: one series, or income and spending side by side. */
export function BarsChart({ groups, series, label, money, short, height = HEIGHT, onPick, pickLabel }: {
  groups: BarGroup[]
  series: { name: string; bar: string; mark: string }[]
  label: string
  money: Money
  short: Money
  height?: number
  onPick?: (key: string) => void
  pickLabel?: string
}): ReactElement {
  const [ref, width] = useWidth()
  const [active, setActive] = useState<number | null>(null)
  const ticks = axisTicks(Math.max(0, ...groups.flatMap((g) => g.values)))
  const max = ticks[ticks.length - 1]
  const base = height - BOTTOM
  const plot = base - TOP
  const left = gutter(ticks.map(short))
  const slot = (width - left) / groups.length
  const gap = 2
  const bar = Math.max(2, Math.min(24, (slot * 0.72 - gap * (series.length - 1)) / series.length))
  const block = bar * series.length + gap * (series.length - 1)
  const center = (i: number) => left + slot * (i + 0.5)
  const widest = Math.max(...groups.map((g) => g.tick.length)) * 7 + 10
  const every = Math.max(1, Math.ceil(widest / slot))
  const shown = active != null ? groups[active] : undefined

  return (
    <div className={styles.chart} ref={ref}>
      {width > 0 && (
        <svg width={width} height={height} role="group" aria-label={label} onPointerLeave={() => setActive(null)}>
          <Axis ticks={ticks} left={left} width={width} height={height} short={short} />
          {groups.map((g, i) => (
            <g key={g.key}>
              <g className={active != null && active !== i ? styles.dim : g.faded ? styles.faded : undefined}>{g.values.map((v, s) => {
                if (!(v > 0)) return null
                const h = Math.max(2, (v / max) * plot)
                const r = Math.min(4, bar / 2, h)
                const x0 = center(i) - block / 2 + s * (bar + gap)
                return <path key={series[s].name} className={series[s].bar} d={`M${x0},${base}V${base - h + r}Q${x0},${base - h} ${x0 + r},${base - h}H${x0 + bar - r}Q${x0 + bar},${base - h} ${x0 + bar},${base - h + r}V${base}Z`} />
              })}</g>
              {i % every === 0 && <text x={center(i)} y={height - 6} textAnchor="middle" className={styles.tick} aria-hidden="true">{g.tick}</text>}
            </g>
          ))}
          {groups.map((g, i) => (
            <rect
              key={g.key}
              x={left + slot * i}
              y={0}
              width={Math.max(0, slot)}
              height={height}
              className={onPick ? styles.hitButton : styles.hit}
              tabIndex={0}
              role={onPick ? 'button' : 'img'}
              aria-label={`${g.title}: ${g.values.map((v, s) => `${series[s].name} ${money(v)}`).join(', ')}${g.note ? `, ${g.note}` : ''}${onPick && pickLabel ? `. ${pickLabel}` : ''}`}
              onPointerMove={() => setActive(i)}
              onPointerDown={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => onPick?.(g.key)}
              onKeyDown={(e) => {
                if (onPick && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  onPick(g.key)
                }
              }}
            />
          ))}
        </svg>
      )}
      {active != null && shown && (
        <Tooltip x={center(active)} width={width} title={shown.title}>
          {shown.values.map((v, s) => (
            <TooltipRow key={series[s].name} mark={series[s].mark} value={money(v)} label={series[s].name} />
          ))}
          {shown.note && <span className={styles.tooltipNote}>{shown.note}</span>}
        </Tooltip>
      )}
    </div>
  )
}
