import type { SpentRow, UserCreditCardEstimate, UserExpense } from '../../types/app'

const key = (name: string) => name.trim().toLowerCase()

/** How far back paid card bills still offer their card's name. */
export const CARD_HISTORY_MONTHS = 6

/**
 * Card names to offer when adding a card estimate. The card estimates themselves are emptied on the
 * 1st of every month, so planned expenses and recent card payments keep the names available.
 * Names in use now that differ only in capitals are separate cards; older ones only add what is missing.
 */
export function cardNames(
  estimates: Pick<UserCreditCardEstimate, 'cardName'>[],
  plans: Pick<UserExpense, 'userExpenseName'>[],
  paid: Pick<SpentRow, 'name' | 'date'>[],
): string[] {
  const names = new Set([...estimates.map((e) => e.cardName), ...plans.map((p) => p.userExpenseName)].map((n) => n.trim()).filter(Boolean))
  const known = new Set([...names].map(key))
  for (const { name } of [...paid].sort((a, b) => b.date.localeCompare(a.date))) {
    // Lines from a bank statement ("IB BILLPAY DR-HDFC8E") are payments, not card names
    if (!name.trim() || /-|\d{4}/.test(name) || known.has(key(name))) continue
    known.add(key(name))
    names.add(name.trim())
  }
  return [...names]
}

/** What to show for the text typed so far, whatever its capitals. */
export function matchingCards(names: string[], typed: string): string[] {
  const text = key(typed)
  return names.filter((n) => key(n).includes(text))
}
