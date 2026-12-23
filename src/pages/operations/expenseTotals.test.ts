import { describe, expect, it } from 'vitest'
import { listTotal, netAmount } from './expenseTotals'
import type { Expense } from '../../types/app'

describe('listTotal', () => {
  it("uses the list's own total, filtered or not", () => {
    expect(listTotal({ totalAmount: 1170 })).toBe(1170)
    expect(listTotal({ totalAmount: 0 })).toBe(0)
  })

  it('is null without a total from the server (guests)', () => {
    expect(listTotal({})).toBeNull()
  })
})

describe('netAmount', () => {
  it('subtracts refunds and cashback', () => {
    expect(netAmount({ expenseAmount: 500, netExpenseAmount: 300 } as Expense)).toBe(300)
    expect(netAmount({ expenseAmount: 500, netExpenseAmount: 0 } as Expense)).toBe(0)
  })

  it('is the amount itself when there is nothing to subtract', () => {
    expect(netAmount({ expenseAmount: 500 } as Expense)).toBe(500)
    expect(netAmount({ amount: 250 } as Expense)).toBe(250)
    expect(netAmount({ expenseAmount: '120.50' } as unknown as Expense)).toBe(120.5)
    expect(netAmount({} as Expense)).toBe(0)
  })
})
