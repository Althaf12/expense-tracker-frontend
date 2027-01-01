import { useEffect, useState, type FormEvent, type ReactElement } from 'react'
import { fetchBalances, setBankBalance } from '../../api'
import { useAppDataContext } from '../../context/AppDataContext'
import { usePreferences } from '../../context/PreferencesContext'
import type { Balances } from '../../types/app'
import { friendlyErrorMessage } from '../../utils/format'
import { guestStore } from '../../utils/guestStore'
import Dialog from '../features/Dialog'
import feature from '../features/Feature.module.css'

/** The bank balance the app counts, and a way to set it right. */
export default function BankBalance(): ReactElement | null {
  const { session, setStatus } = useAppDataContext()
  const { formatCurrency: money } = usePreferences()
  const userId = session?.userId ?? ''
  const signedIn = !!userId && !guestStore.isGuestUser(userId)
  const [balances, setBalances] = useState<Balances | null>(null)
  const [typed, setTyped] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!signedIn) return
    let current = true
    fetchBalances(userId).then((b) => current && setBalances(b)).catch(() => { /* the table below still works */ })
    return () => { current = false }
  }, [userId, signedIn])

  if (!signedIn || !balances) return null

  const amount = typed == null || !typed.trim() ? NaN : Number(typed.replace(/,/g, ''))
  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!Number.isFinite(amount)) return
    setSaving(true)
    try {
      setBalances(await setBankBalance(userId, amount))
      setTyped(null)
      setStatus({ type: 'success', message: 'Your bank balance is updated.' })
    } catch (error) {
      setStatus({ type: 'error', message: friendlyErrorMessage(error instanceof Error ? error.message : String(error), 'updating your bank balance') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={feature.card} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
      <div>
        <p className={feature.statLabel}>Bank balance today</p>
        <p className={feature.statValue}>{money(balances.bank)}</p>
        <p className={`${feature.muted} ${feature.small}`} style={{ margin: 0 }}>
          {balances.held > 0 ? `${money(balances.held)} received this month is for next month.` : 'Every income and expense counts on its own date.'}
        </p>
      </div>
      <button type="button" className={feature.secondary} onClick={() => setTyped('')}>Correct it</button>
      {typed != null && (
        <Dialog title="Your bank balance" onClose={() => !saving && setTyped(null)}>
          <form className={feature.form} onSubmit={(e) => void save(e)}>
            <label className={feature.field}>
              <span className={feature.label}>What your bank shows now</span>
              <input className={feature.input} inputMode="decimal" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="156531.40" />
              <span className={feature.hint}>
                {Number.isFinite(amount) && amount !== balances.bank
                  ? `“Left to spend” goes ${amount > balances.bank ? 'up' : 'down'} by ${money(Math.abs(amount - balances.bank))} too. Closed months stay as they are.`
                  : `The app has ${money(balances.bank)}.`}
              </span>
            </label>
            <div className={feature.dialogActions}>
              <button type="button" className={feature.ghost} onClick={() => setTyped(null)} disabled={saving}>Cancel</button>
              <button type="submit" className={feature.primary} disabled={saving || !Number.isFinite(amount)}>Save</button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  )
}
