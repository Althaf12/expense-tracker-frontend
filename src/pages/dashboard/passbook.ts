/**
 * How much of the month's income has been spent, for the passbook bar.
 * `share` is capped at 1; anything spent beyond income is `over`. `empty` means there is
 * neither income nor spending yet, so the bar shows a bare track.
 */
export function spendShare(income: number, spent: number): { share: number; over: number; empty: boolean } {
  const inc = Number.isFinite(income) && income > 0 ? income : 0
  const out = Number.isFinite(spent) && spent > 0 ? spent : 0
  if (inc === 0 && out === 0) return { share: 0, over: 0, empty: true }
  if (out >= inc) return { share: 1, over: out - inc, empty: false }
  return { share: out / inc, over: 0, empty: false }
}
