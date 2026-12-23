import { describe, expect, it } from 'vitest'
import { filteredTotal } from './expenseTotals'

describe('filteredTotal', () => {
  const page = { totalAmount: 1170 }

  it('uses the server total when any filter is on', () => {
    expect(filteredTotal(page, { filterTag: 'Trip' })).toBe(1170)
    expect(filteredTotal(page, { filterHasReceipt: false })).toBe(1170)
    expect(filteredTotal(page, { filterName: 'uber' })).toBe(1170)
    expect(filteredTotal(page, { filterCategory: 'Food' })).toBe(1170)
    expect(filteredTotal(page, { filterAmountOp: 'GT', filterAmountValue: 0 })).toBe(1170)
    expect(filteredTotal(page, { filterDateType: 'Date', filterDateValue: '2026-10-02' })).toBe(1170)
  })

  it('keeps the existing total when nothing is filtered', () => {
    expect(filteredTotal(page, {})).toBeNull()
    expect(filteredTotal(page, { sortBy: 'expenseAmount', sortDir: 'ASC' })).toBeNull()
    expect(filteredTotal(page, { filterAmountOp: 'GT' })).toBeNull()
  })

  it('needs a total from the server (guests have none)', () => {
    expect(filteredTotal({}, { filterTag: 'Trip' })).toBeNull()
  })
})
