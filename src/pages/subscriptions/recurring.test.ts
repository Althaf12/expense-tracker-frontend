import { describe, expect, it } from 'vitest'
import type { RecurringItem } from '../../types/app'
import { comingNextMonth, describeSchedule, emisLeft, sameName, typeLabel } from './recurring'

const rule = (over: Partial<RecurringItem>): RecurringItem => ({
  id: 1, name: 'Home loan', amount: 25000, categoryId: 1, categoryName: 'Loans', frequency: 'MONTHLY', dayOfMonth: 5, dayOfWeek: null,
  monthOfYear: null, startDate: '2026-12-01', endDate: null, active: true, nextDate: '2027-01-05', monthlyAmount: 25000,
  type: 'EMI', paymentsLeft: 39, nextMonthDates: ['2027-01-05'], ...over,
})

describe('comingNextMonth', () => {
  it('takes a monthly amount as it is and a weekly one for each week', () => {
    const milk = rule({ id: 2, amount: 100.1, frequency: 'WEEKLY', nextMonthDates: ['2027-01-01', '2027-01-08', '2027-01-15'] })
    expect(comingNextMonth([rule({}), milk]).map((c) => [c.item.id, c.times, c.total])).toEqual([[1, 1, 25000], [2, 3, 300.3]])
  })

  it('leaves out what is paused, not due next month, or from a server without the dates', () => {
    expect(comingNextMonth([rule({ active: false }), rule({ nextMonthDates: [] }), rule({ nextMonthDates: undefined })])).toEqual([])
  })
})

describe('the words', () => {
  it('counts the EMIs left', () => {
    expect(emisLeft(rule({}))).toBe('39 EMIs left')
    expect(emisLeft(rule({ paymentsLeft: 1 }))).toBe('1 EMI left')
    expect(emisLeft(rule({ paymentsLeft: 0 }))).toBe('All EMIs paid')
    expect(emisLeft(rule({ paymentsLeft: null }))).toBeNull()
    expect(emisLeft(rule({ type: 'SIP' }))).toBeNull()
  })

  it('names the schedule and the type', () => {
    expect(describeSchedule(rule({}))).toBe('Monthly on the 5th')
    expect(describeSchedule(rule({ frequency: 'WEEKLY', dayOfWeek: 1 }))).toBe('Every Monday')
    expect(typeLabel('SIP')).toBe('SIP')
    expect(typeLabel(undefined)).toBe('Other')
  })

  it('matches names whatever their case and spaces', () => {
    expect(sameName(' netflix ', 'Netflix')).toBe(true)
  })
})
