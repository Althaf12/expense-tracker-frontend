import type { ExpenseServerParams } from '../../types/app'

/**
 * "Total (all pages)" while filters are on: the list response's totalAmount, which covers every
 * row the filters match. Null when nothing is filtered or the response has no total (guests),
 * so the existing month or range total is used instead.
 */
export function filteredTotal(response: { totalAmount?: number }, params: ExpenseServerParams): number | null {
  const filtered =
    !!params.filterName ||
    !!params.filterCategory ||
    (!!params.filterAmountOp && params.filterAmountValue != null) ||
    (!!params.filterDateType && !!params.filterDateValue) ||
    !!params.filterTag ||
    typeof params.filterHasReceipt === 'boolean'
  if (!filtered || typeof response.totalAmount !== 'number') return null
  return response.totalAmount
}
