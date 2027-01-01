import { describe, expect, it } from 'vitest'
import type { IncomeEstimate, RecurringItem, SpentRow, UserExpense } from '../../types/app'
import { afterSalary, byDay, dayTitle, dueAs, find, paidEarlier, safePerDay, salaryStarted, stillToPay, unpaidGroups, upcoming } from './home'

const rule = (over: Partial<RecurringItem>): RecurringItem => ({
  id: 1, name: 'Netflix', amount: 649, categoryId: 1, categoryName: 'Fun', frequency: 'MONTHLY', dayOfMonth: 27, dayOfWeek: null,
  monthOfYear: null, startDate: '2026-01-01', endDate: null, active: true, nextDate: '2026-12-27', monthlyAmount: 649, ...over,
})
const plan = (name: string, amount: number, paid: 'Y' | 'N', lastUpdateTmstp?: string): UserExpense => ({
  userExpensesId: name, userId: 'u', userExpenseName: name, userExpenseCategoryName: 'Bills', amount, paid, status: 'A', lastUpdateTmstp,
})
const row = (id: number, date: string, name: string, amount: number, category = 'Food'): SpentRow => ({ id, date, name, amount, category })

describe('upcoming', () => {
  it('lists what posts itself up to the end of the month, soonest first', () => {
    const list = upcoming([rule({}), rule({ id: 2, name: 'Rent', nextDate: '2027-01-01' }), rule({ id: 3, name: 'Gym', nextDate: '2026-12-25' })], '2026-12-31')
    expect(list.map((u) => [u.name, u.date])).toEqual([['Gym', '2026-12-25'], ['Netflix', '2026-12-27']])
  })

  it('repeats a weekly one until the month or the rule ends', () => {
    const weekly = rule({ frequency: 'WEEKLY', nextDate: '2026-12-08' })
    expect(upcoming([weekly], '2026-12-31').map((u) => u.date)).toEqual(['2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29'])
    expect(upcoming([{ ...weekly, endDate: '2026-12-20' }], '2026-12-31')).toHaveLength(2)
  })

  it('keeps one that is due today, with the rule to pay it by', () => {
    expect(upcoming([rule({ id: 7, nextDate: '2026-12-31' })], '2026-12-31')).toMatchObject([{ ruleId: 7, date: '2026-12-31' }])
  })

  it('leaves out paused and ended ones', () => {
    expect(upcoming([rule({ active: false }), rule({ nextDate: null })], '2026-12-31')).toEqual([])
  })
})

describe('stillToPay', () => {
  it('adds unpaid plans and what posts itself', () => {
    expect(stillToPay([plan('Water', 360, 'N'), plan('Petrol', 2500, 'Y')], upcoming([rule({})], '2026-12-31')).total).toBe(1009)
  })

  it('counts an expense that is both planned and recurring once', () => {
    const { total, coming } = stillToPay([plan(' netflix ', 700, 'N')], upcoming([rule({})], '2026-12-31'))
    expect(total).toBe(700)
    expect(coming).toEqual([])
  })
})

describe('dueAs', () => {
  it('finds the recurring expense a plan repeats, only on its day and for the same amount', () => {
    const items = [rule({ id: 7 })]
    expect(dueAs(plan(' netflix ', 649, 'N'), items, '2026-12-27')?.ruleId).toBe(7)
    expect(dueAs(plan('Netflix', 649, 'N'), items, '2026-12-26')).toBeUndefined()
    expect(dueAs(plan('Netflix', 700, 'N'), items, '2026-12-27')).toBeUndefined()
  })
})

describe('safePerDay', () => {
  it('spreads what is left over today and the days after it', () => {
    expect(safePerDay(8000, '2026-12-24', '2026-12-31')).toEqual({ amount: 1000, days: 8 })
    expect(safePerDay(100, '2026-12-31', '2026-12-31')).toEqual({ amount: 100, days: 1 })
  })

  it('rounds down, so following it never overspends', () => {
    expect(safePerDay(1000, '2026-12-29', '2026-12-31')?.amount).toBe(333)
  })

  it('is null when nothing is left', () => {
    expect(safePerDay(0, '2026-12-24', '2026-12-31')).toBeNull()
    expect(safePerDay(-5, '2026-12-24', '2026-12-31')).toBeNull()
  })
})

describe('the expense list', () => {
  const rows = [row(3, '2026-12-24', 'Uber', 178.14, 'Transport'), row(2, '2026-12-24', 'Zomato', 301.9), row(1, '2026-12-23', 'UPI-SWIGGY-1@ybl', 1250)]

  it('groups by day with the day total', () => {
    expect(byDay(rows).map((d) => [d.date, d.total, d.rows.length])).toEqual([['2026-12-24', 480.04, 2], ['2026-12-23', 1250, 1]])
  })

  it('names the last two days in words', () => {
    expect(dayTitle('2026-12-24', '2026-12-24')).toBe('Today')
    expect(dayTitle('2026-12-23', '2026-12-24')).toBe('Yesterday')
    expect(dayTitle('2026-12-19', '2026-12-24')).toBe('Saturday, 19 Dec')
  })

  it('finds by name, category, amount or day', () => {
    expect(find(rows, 'swiggy').map((r) => r.id)).toEqual([1])
    expect(find(rows, 'transport').map((r) => r.id)).toEqual([3])
    expect(find(rows, '1,250').map((r) => r.id)).toEqual([1])
    expect(find(rows, '178.14').map((r) => r.id)).toEqual([3])
    expect(find(rows, '23 dec').map((r) => r.id)).toEqual([1])
    expect(find(rows, '  ')).toHaveLength(3)
    expect(find(rows, 'zomato food').map((r) => r.id)).toEqual([2])
  })
})

describe('unpaidGroups', () => {
  it('leaves out paid plans, and categories with nothing left to pay', () => {
    const groups = [{ categoryName: 'Bills', expenses: [plan('Rent', 1, 'Y'), plan('Water', 1, 'N')] }, { categoryName: 'Cards', expenses: [plan('HDFC', 1, 'Y')] }]
    expect(unpaidGroups(groups)).toEqual([{ categoryName: 'Bills', expenses: [groups[0].expenses[1]] }])
    expect(groups[0].expenses).toHaveLength(2)
  })
})

describe('paidEarlier', () => {
  it('finds plans still marked paid from an earlier month', () => {
    const plans = [plan('Rent', 1, 'Y', '2026-11-30T10:00:00'), plan('Gym', 1, 'Y', '2026-12-01T00:10:00'), plan('Milk', 1, 'N', '2026-11-02T10:00:00'), plan('Old', 1, 'Y')]
    expect(paidEarlier(plans, '2026-12-24').map((p) => p.userExpenseName)).toEqual(['Rent'])
  })
})

describe('afterSalary', () => {
  const salary = { name: 'Salary', amount: 100000, date: '2026-01-25', entered: false }

  it('shows the new salary on top of the bank, and what this month takes from it', () => {
    expect(afterSalary({ bank: -3000, budget: -3000, held: 0, expected: [salary] }, 5000)).toMatchObject({
      bankAfter: 97000, over: 8000, overToPay: 5000, leftOver: 0, next: 92000, received: 0,
    })
  })

  it('stays the same once the salary is in', () => {
    expect(afterSalary({ bank: 97000, budget: -3000, held: 100000, expected: [] }, 5000)).toMatchObject({
      bankAfter: 97000, over: 8000, next: 92000, received: 100000, comingTotal: 0,
    })
  })

  it('counts a salary entered with a later date once', () => {
    const entered = { ...salary, entered: true }
    expect(afterSalary({ bank: 1000, budget: 1000, held: 100000, expected: [entered] }, 0)).toMatchObject({ bankAfter: 101000, next: 101000, leftOver: 1000 })
  })

  it('is left out without a salary', () => {
    expect(afterSalary({ bank: 1, budget: 1, held: 0, expected: [] }, 0)).toBeNull()
  })
})

describe('salaryStarted', () => {
  const end = '2026-01-31'
  const estimate = (source: string, receivedDate: string): IncomeEstimate => ({ incomeEstimatesId: source, userId: 'u', source, amount: 1, receivedDate, month: 'JANUARY', year: 2026 })
  const both = [estimate('Salary', '2026-01-25'), estimate('Second', '2026-01-29')]
  const coming = [{ name: 'Salary', amount: 1, date: '2026-01-25', entered: false }, { name: 'Second', amount: 1, date: '2026-01-29', entered: false }]

  it('starts on the day of the first estimate and stays', () => {
    expect(salaryStarted(both, coming, '2026-01-24', end)).toBe(false)
    expect(salaryStarted(both, coming, '2026-01-25', end)).toBe(true)
    expect(salaryStarted(both, [], '2026-01-31', end)).toBe(true)
  })

  it('starts earlier when that salary came early, but not weeks before it', () => {
    expect(salaryStarted(both, coming.slice(1), '2026-01-23', end)).toBe(true)
    expect(salaryStarted(both, coming.slice(1), '2026-01-02', end)).toBe(false)
  })

  it('does not start for a salary entered with a later date', () => {
    expect(salaryStarted(both, [{ ...coming[0], name: 'FEDEX', entered: true }, coming[1]], '2026-01-23', end)).toBe(false)
  })

  it('never starts without an estimate for this month', () => {
    expect(salaryStarted([], [], '2026-01-31', end)).toBe(false)
    expect(salaryStarted([estimate('Salary', '2026-02-25')], [], '2026-01-31', end)).toBe(false)
  })
})
