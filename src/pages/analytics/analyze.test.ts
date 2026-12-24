import { describe, expect, it } from 'vitest'
import type { AnalyticsRecords, SpentRow } from '../../types/app'
import { analyze, axisTicks, compactNumber, dayLevels } from './analyze'
import { resolvePeriod, shiftMonths, spanName, step, type Selection } from './period'

const pick = (s: Partial<Selection>): Selection => ({ view: 'month', at: '2026-12', from: '', to: '', compareWith: 'previous', ...s })
let id = 0
const row = (date: string, amount: number, category = 'Food', name = category, merchant?: string): SpentRow => ({ id: ++id, date, name, merchant, category, amount })
const records = (expenses: SpentRow[], incomes: AnalyticsRecords['incomes'] = [], incomeMonthPreference: 'P' | 'C' = 'P'): AnalyticsRecords => ({ incomeMonthPreference, truncated: false, expenses, incomes })

describe('resolvePeriod', () => {
  it('compares an unfinished month with the same days of the month before', () => {
    const p = resolvePeriod(pick({}), '2026-12-25')
    expect(p).toMatchObject({ start: '2026-12-01', end: '2026-12-31', until: '2026-12-25', inProgress: true, label: 'December 2026' })
    expect(p.compare).toEqual({ start: '2026-11-01', end: '2026-11-30', until: '2026-11-25', label: '1 – 25 Nov 2026' })
    expect(p.load).toEqual({ start: '2026-07-01', end: '2026-12-31' })
  })

  it('compares a finished month with the whole month before, however long', () => {
    const p = resolvePeriod(pick({ at: '2026-03' }), '2026-12-25')
    expect(p.compare).toMatchObject({ start: '2026-02-01', until: '2026-02-28', label: 'February 2026' })
    expect(resolvePeriod(pick({ at: '2026-02' }), '2026-02-28').inProgress).toBe(false)
  })

  it('keeps the 31st inside a shorter month', () => {
    expect(shiftMonths('2026-03-31', -1)).toBe('2026-02-28')
    expect(shiftMonths('2028-03-31', -1)).toBe('2028-02-29')
    expect(shiftMonths('2026-01-15', -1)).toBe('2025-12-15')
  })

  it('covers several months, a year and the same time last year', () => {
    expect(resolvePeriod(pick({ view: '3m' }), '2026-12-25')).toMatchObject({ start: '2026-10-01', label: 'Oct – Dec 2026', compare: { start: '2026-07-01', until: '2026-09-25', end: '2026-09-30' } })
    const year = resolvePeriod(pick({ view: 'year' }), '2026-12-25')
    expect(year).toMatchObject({ start: '2026-01-01', label: '2026', compare: { start: '2025-01-01', until: '2025-12-25' } })
    expect(year.months).toHaveLength(12)
    expect(resolvePeriod(pick({ compareWith: 'lastYear' }), '2026-12-25').compare).toMatchObject({ start: '2025-12-01', until: '2025-12-25' })
  })

  it('compares a custom range with as many days just before it', () => {
    const p = resolvePeriod(pick({ view: 'custom', from: '2026-05-11', to: '2026-05-20' }), '2026-12-25')
    expect(p.compare).toMatchObject({ start: '2026-05-01', end: '2026-05-10', until: '2026-05-10' })
    expect(p.load.end).toBe('2026-05-31')
  })

  it('steps by its own length and never past now', () => {
    expect(step(pick({ view: '3m' }), -1, '2026-12-25').at).toBe('2026-09')
    expect(step(pick({ at: '2026-01' }), -1, '2026-12-25').at).toBe('2025-12')
    expect(step(pick({ view: '6m', at: '2026-10' }), 1, '2026-12-25').at).toBe('2026-12')
  })

  it('names spans briefly', () => {
    expect(spanName('2025-11-01', '2026-01-31')).toBe('Nov 2025 – Jan 2026')
    expect(spanName('2026-05-03', '2026-05-03')).toBe('3 May 2026')
    expect(spanName('2025-12-30', '2026-01-02')).toBe('30 Dec 2025 – 2 Jan 2026')
  })
})

describe('analyze', () => {
  const december = resolvePeriod(pick({}), '2026-12-10')

  it('compares spending so far with the same days, and counts entries dated later in the total', () => {
    const a = analyze(records([row('2026-12-02', 300), row('2026-12-20', 50), row('2026-11-05', 200), row('2026-11-15', 1000)]), december, null)
    expect(a.spent).toBe(350)
    expect(a.spentBefore).toBe(200)
    expect(a.spentChange).toBe(50)
    expect(a.perDay).toBe(30)
    expect(a.pace.now).toHaveLength(10)
    expect(a.pace.before).toHaveLength(30)
    expect(a.pace.before.at(-1)).toBe(1200)
  })

  it('expects the usual rest of the month, not rent thirty times', () => {
    const a = analyze(records([row('2026-12-01', 10000, 'Rent'), row('2026-11-01', 10000, 'Rent'), row('2026-11-20', 600), row('2026-10-25', 400), row('2026-12-28', 100)]), december, null)
    expect(a.expected).toBe(10500)
    expect(analyze(records([row('2026-12-01', 5)]), december, null).expected).toBeNull()
    expect(analyze(records([row('2026-11-20', 5)]), resolvePeriod(pick({ at: '2026-11' }), '2026-12-10'), null).expected).toBeNull()
  })

  it('counts income for the month the person chose', () => {
    const incomes = [{ date: '2026-11-30', source: 'Salary', amount: 1000 }, { date: '2026-12-05', source: 'Bonus', amount: 70 }]
    const previous = analyze(records([row('2026-12-02', 250)], incomes, 'P'), december, null)
    expect(previous).toMatchObject({ income: 1000, left: 750, savedPercent: 75 })
    expect(previous.months.at(-1)).toMatchObject({ month: '2026-12', income: 1000, spent: 250 })
    expect(analyze(records([], incomes, 'C'), december, null)).toMatchObject({ income: 70, incomeBefore: 0 })
  })

  it('ranks categories with their change, and keeps ones that dropped to nothing', () => {
    const a = analyze(records([row('2026-12-01', 60), row('2026-12-02', 40, 'Travel'), row('2026-11-01', 30), row('2026-11-02', 10, 'Fun')]), december, null)
    expect(a.categories.map((c) => [c.name, c.total, c.change])).toEqual([['Food', 60, 100], ['Travel', 40, null], ['Fun', 0, -100]])
    expect(a.categories[0].share).toBe(60)
  })

  it('narrows spending to one category but keeps the category list whole', () => {
    const a = analyze(records([row('2026-12-01', 60), row('2026-12-02', 40, 'Travel')]), december, 'Travel')
    expect(a).toMatchObject({ spent: 40, shareOfAll: 40, count: 1 })
    expect(a.categories).toHaveLength(2)
    expect(a.merchants.map((m) => m.name)).toEqual(['Travel'])
  })

  it('groups merchants by their shared word', () => {
    const a = analyze(records([
      row('2026-12-01', 100, 'Food', 'UPI-SWIGGY-1', 'SWIGGY'), row('2026-12-02', 50, 'Food', 'Swiggy order', 'SWIGGY'),
      row('2026-12-03', 20, 'Food', 'Tea stall', 'TEA'), row('2026-12-04', 20, 'Food', 'tea stall', 'TEA'),
    ]), december, null)
    expect(a.merchants).toEqual([{ name: 'Swiggy', total: 150, count: 2 }, { name: 'Tea stall', total: 40, count: 2 }])
  })

  it('splits the period into days, weeks or months that add up', () => {
    const rows = ['2026-10-01', '2026-10-31', '2026-11-30', '2026-12-31'].map((d) => row(d, 10))
    const at = (view: Selection['view']) => analyze(records(rows), resolvePeriod(pick({ view }), '2027-02-01'), null)
    expect(at('month')).toMatchObject({ bucketUnit: 'day' })
    expect(at('3m')).toMatchObject({ bucketUnit: 'week' })
    expect(at('3m').buckets.reduce((s, b) => s + b.total, 0)).toBe(40)
    expect(at('year').buckets.map((b) => b.total)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 20, 10, 10])
  })

  it('points out what moved most', () => {
    const a = analyze(records([row('2026-12-01', 900, 'Travel'), row('2026-12-01', 100), row('2026-11-01', 300, 'Travel'), row('2026-11-01', 400)]), december, null)
    expect(a.findings.slice(0, 2)).toEqual([
      { kind: 'up', category: 'Travel', percent: 200, now: 900, before: 300 },
      { kind: 'down', category: 'Food', percent: 75, now: 100, before: 400 },
    ])
    expect(a.findings).toContainEqual({ kind: 'quiet', days: 9, of: 10 })
  })

  it('survives having nothing', () => {
    const a = analyze(records([]), december, null)
    expect(a).toMatchObject({ spent: 0, spentChange: null, savedPercent: null, expected: null, findings: [], categories: [] })
  })
})

describe('chart helpers', () => {
  it('picks round axis values', () => {
    expect(axisTicks(18000)).toEqual([0, 5000, 10000, 15000, 20000])
    expect(axisTicks(20000)).toEqual([0, 5000, 10000, 15000, 20000])
    expect(axisTicks(0)).toEqual([0, 1])
  })

  it('shortens rupees with lakh and crore', () => {
    expect([950, 1250, 152000, 23400000].map((n) => compactNumber(n, true))).toEqual(['950', '1.3K', '1.5L', '2.3Cr'])
    expect(compactNumber(1520000, false)).toBe('1.5M')
  })

  it('ranks calendar days so one large day does not hide the rest', () => {
    const levels = dayLevels(new Map([['a', 0], ['b', 10], ['c', 20], ['d', 30], ['e', 40], ['f', 90000]]))
    expect([...levels.values()]).toEqual([0, 1, 2, 3, 4, 5])
  })
})

describe('places', () => {
  const period = resolvePeriod(pick({ view: '3m' }), '2026-12-31')

  it("shows the merchant word instead of a bank's text, and one row per place in the biggest list", () => {
    const a = analyze(records([
      row('2026-10-01', 900, 'Rent', 'House rent', 'HOUSE'), row('2026-11-01', 950, 'Rent', 'House rent', 'HOUSE'),
      row('2026-11-02', 40, 'Food', 'UPI-SWIGGY-88@ybl', 'SWIGGY'),
    ]), period, null)
    expect(a.merchants.map((m) => m.name)).toEqual(['House rent', 'Swiggy'])
    expect(a.biggest.map((r) => r.amount)).toEqual([950, 40])
  })
})
