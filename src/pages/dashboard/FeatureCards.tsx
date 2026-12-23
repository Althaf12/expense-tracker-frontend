import type { ReactElement } from 'react'
import BudgetAlerts from './BudgetAlerts'
import InsightsCard from './InsightsCard'
import styles from './FeatureCards.module.css'

/** Budgets to watch and this month's insights; each card hides itself when it has nothing to say. */
export default function FeatureCards({ refreshKey }: { refreshKey?: unknown }): ReactElement {
  return (
    <div className={styles.row}>
      <BudgetAlerts refreshKey={refreshKey} />
      <InsightsCard refreshKey={refreshKey} />
    </div>
  )
}
