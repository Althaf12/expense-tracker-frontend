import { Typography } from '@mui/material'
import { useState, useEffect, type ReactElement } from 'react'
import { GripVertical, RefreshCw, ChevronDown, Settings } from 'lucide-react'
import type { UserExpense, UserExpenseCategory } from '../../types/app'
import styles from './Dashboard.shared.module.css'
import localStyles from './PlannedExpenses.module.css'
import Skeleton from '../../components/Skeleton'
import PlannedExpensesModal from './PlannedExpensesModal'

type TemplateGroup = {
  categoryId: string
  categoryName: string
  expenses: UserExpense[]
}

type Props = {
  loading?: boolean
  groupedUserExpenses: TemplateGroup[]
  completedMonthlyTemplates: number
  visibleTemplates: UserExpense[]
  monthlyTemplateProgress: number
  templateSaving: Record<string, boolean>
  handleResetMonthlyStatus: () => Promise<void>
  handleCategoryDragStart: (categoryId: string) => void
  handleCategoryDragOver: (e: React.DragEvent<HTMLElement>) => void
  handleCategoryDrop: (e: React.DragEvent<HTMLElement>, targetId: string) => void
  handleCategoryDragEnd: () => void
  handleTemplateMarkPaid: (expense: UserExpense) => Promise<void>
  expenseTemplatesTotal: number
  formatCurrency: (n: number) => string
  userExpenses: UserExpense[]
  expenseCategories: UserExpenseCategory[]
  onAddUserExpense: (payload: { userExpenseName: string; userExpenseCategoryId: string | number; amount: number }) => Promise<void>
  onEditUserExpense: (payload: { id: string | number; userExpenseName: string; amount: number }) => Promise<void>
  onDeleteUserExpense: (id: string | number) => Promise<void>
}

export default function PlannedExpenses({
  groupedUserExpenses,
  completedMonthlyTemplates,
  visibleTemplates,
  monthlyTemplateProgress,
  templateSaving,
  handleResetMonthlyStatus,
  handleCategoryDragStart,
  handleCategoryDragOver,
  handleCategoryDrop,
  handleCategoryDragEnd,
  handleTemplateMarkPaid,
  expenseTemplatesTotal,
  formatCurrency,
  userExpenses,
  expenseCategories,
  onAddUserExpense,
  onEditUserExpense,
  onDeleteUserExpense,
  loading = false,
}: Props): ReactElement {
  const [collapsed, setCollapsed] = useState(false)
  // Expenses ticked on this visit get the stamp animation; ones already paid just show it
  const [justPaid, setJustPaid] = useState<Set<string>>(() => new Set())
  const [manageOpen, setManageOpen] = useState(false)

  // Auto-collapse when all planned expenses are paid, auto-expand when any are unpaid
  useEffect(() => {
    if (visibleTemplates.length === 0) {
      return
    }

    const allPaid = visibleTemplates.every((expense) => (expense.paid ?? 'N') === 'Y')
    setCollapsed(allPaid)
  }, [visibleTemplates])

  if (loading) {
    return (
      <section className={styles.card} aria-live="polite">
        <header className={styles.cardHeader}>
          <div>
            <Typography variant="h5" component="h2" className={styles.cardTitle}>
              Planned expenses
            </Typography>
            <Typography variant="body2" component="p" className={styles.cardSubtitle}>
                  Drag categories to prioritise and track their monthly status.
                </Typography>
          </div>
          <div className={styles.headerActions}>
            <span className={styles.cardBadge}>—</span>
          </div>
        </header>
        <div style={{ padding: '1rem' }}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
              <div style={{ width: 120 }}><Skeleton /></div>
              <div style={{ flex: 1 }}><Skeleton /></div>
            </div>
          ))}
        </div>
      </section>
    )
  }
  return (
    <section className={styles.card} aria-live="polite">
      <header className={styles.cardHeader}>
        <div className={localStyles.headerWithIcon}>
          <div>
            <Typography variant="h5" component="h2" className={styles.cardTitle}>
              Planned expenses
            </Typography>
            <Typography variant="body2" component="p" className={styles.cardSubtitle}>
              Drag categories to prioritise and track their monthly status.
            </Typography>
          </div>
        </div>
        <div className={styles.headerActions}>
          <span className={styles.cardBadge}>{completedMonthlyTemplates}/{visibleTemplates.length} completed</span>
          <button
            type="button"
            className={localStyles.manageButton}
            onClick={() => setManageOpen(true)}
            aria-label="Manage planned expenses"
          >
            <Settings size={15} />
            Manage
          </button>
          <button type="button" className={localStyles.resetButton} onClick={handleResetMonthlyStatus} disabled={visibleTemplates.length === 0} aria-label="Reset month">
            <RefreshCw size={16} />
            Reset month
          </button>
          <button
            type="button"
            className={localStyles.collapseButton}
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand planned expenses' : 'Collapse planned expenses'}
          >
            <ChevronDown size={18} className={collapsed ? localStyles.chevronCollapsed : localStyles.chevronExpanded} />
          </button>
        </div>
      </header>

      <div className={`${localStyles.collapseWrapper} ${collapsed ? localStyles.collapseWrapperCollapsed : ''}`}>
        <div className={localStyles.collapseInner}>
          {visibleTemplates.length === 0 ? (
            <Typography variant="body2" component="p" className={styles.placeholder}>
              {userExpenses.length === 0
                ? 'No planned expenses yet. Add them in your profile to plan monthly spending.'
                : 'All planned expenses are inactive. Activate planned expenses in your profile to track them here.'}
            </Typography>
          ) : (
            <>
              <div className={localStyles.progressTrack} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(monthlyTemplateProgress)}>
                <div className={localStyles.progressFill} style={{ width: `${monthlyTemplateProgress}%` }} />
              </div>
          <div className={localStyles.plannedTableContainer} role="group" aria-label="Planned expenses grouped by category">
            <div className={localStyles.gridHeader}>
              <div className={localStyles.gridHeaderCell}>Category</div>
              <div className={localStyles.gridHeaderCell}>Planned expenses</div>
            </div>

            <div className={localStyles.gridBody}>
              {groupedUserExpenses.map((group) => {
                const groupTotal = group.expenses.reduce((sum, expense) => sum + Number(expense.amount ?? 0), 0)
                return (
                  <div
                    key={group.categoryId}
                    className={localStyles.plannedRow}
                    draggable
                    onDragStart={() => handleCategoryDragStart(group.categoryId)}
                    onDragOver={handleCategoryDragOver}
                    onDrop={(event) => handleCategoryDrop(event, group.categoryId)}
                    onDragEnd={handleCategoryDragEnd}
                  >
                    <div className={localStyles.plannedCategoryCell}>
                      <span className={localStyles.dragHandle} aria-hidden="true">
                        <GripVertical size={18} />
                      </span>
                      <div className={localStyles.plannedCategoryMeta}>
                        <span className={localStyles.plannedCategoryName}>{group.categoryName}</span>
                        <span className={localStyles.plannedCategoryTotal}>{formatCurrency(groupTotal)}</span>
                      </div>
                    </div>

                    <div className={localStyles.plannedExpenseListCell}>
                      {group.expenses.length === 0 ? (
                        <span className={localStyles.plannedEmpty}>No planned expenses in this category.</span>
                      ) : (
                        <ul className={localStyles.plannedExpenseList}>
                          {group.expenses.map((expense) => {
                            const expenseId = String(expense.userExpensesId)
                            const checked = (expense.paid ?? 'N') === 'Y'
                            const saving = templateSaving[expenseId] === true
                            const statusLabel = saving ? 'Saving…' : checked ? 'Paid' : 'Mark paid'
                            return (
                              <li key={expenseId} className={`${localStyles.plannedExpenseItem} ${checked ? localStyles.isPaid : ''}`}>
                                <div className={localStyles.plannedExpenseInfo}>
                                  <span className={localStyles.plannedExpenseName}>{expense.userExpenseName}</span>
                                  <span className={localStyles.plannedExpenseAmount}>{formatCurrency(Number(expense.amount ?? 0))}</span>
                                </div>
                                <label className={`${localStyles.plannedCheckboxLabel} ${checked ? localStyles.paidLabel : ''}`}>
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={checked || saving}
                                    onChange={() => {
                                      setJustPaid((set) => new Set(set).add(expenseId))
                                      handleTemplateMarkPaid(expense)
                                    }}
                                    aria-label={`Mark ${expense.userExpenseName} as paid for this month`}
                                  />
                                  {checked ? (
                                    <span className={`${localStyles.stamp} ${justPaid.has(expenseId) ? localStyles.stampIn : ''}`}>Paid</span>
                                  ) : (
                                    <span>{statusLabel}</span>
                                  )}
                                </label>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
              <div className={localStyles.plannedFooter}>
                <span className={localStyles.plannedFooterLabel}>Total planned</span>
                <span className={localStyles.plannedFooterAmount}>{formatCurrency(expenseTemplatesTotal)}</span>
              </div>
            </>
          )}
        </div>
      </div>
      <PlannedExpensesModal
        open={manageOpen}
        onClose={() => setManageOpen(false)}
        groupedUserExpenses={groupedUserExpenses}
        expenseCategories={expenseCategories}
        formatCurrency={formatCurrency}
        onAdd={onAddUserExpense}
        onEdit={onEditUserExpense}
        onDelete={onDeleteUserExpense}
      />
    </section>
  )
}
