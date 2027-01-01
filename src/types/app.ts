export type SessionData = {
  userId: string
  username?: string
  email?: string
  profileImageUrl?: string
  token?: string
  subscription?: {
    plan?: string
    status?: string
    expiresAt?: string
  }
  // other session properties may exist
}

export type StatusMessage = {
  type: 'loading' | 'error' | 'success' | 'info'
  message: string
}

export type Expense = {
  expensesId?: string | number
  expenseId?: string | number
  expenseName?: string
  description?: string
  /** @deprecated prefer userExpenseCategoryId; kept for backward compatibility */
  expenseCategoryId?: string | number
  userExpenseCategoryId?: string | number
  expenseCategoryName?: string
  amount?: number | string
  expenseAmount?: number | string
  expenseDate?: string
  /** Net expense after adjustments (original - completed adjustments) */
  netExpenseAmount?: number
  /** Sum of all completed adjustments for this expense */
  totalAdjustments?: number
  /** Tag names, alphabetical (signed-in users only) */
  tags?: string[]
  /** Receipts and warranty cards attached */
  receiptCount?: number
  warrantyCount?: number
  /** Posted by a recurring expense */
  recurring?: boolean
}

// Removed ExpenseCategory type; use UserExpenseCategory everywhere

export type UserExpenseCategory = {
  userExpenseCategoryId: string | number
  userExpenseCategoryName: string
  status: 'A' | 'I'
  lastUpdateTmstp?: string
  userId?: string
}

export type UserExpense = {
  userExpensesId: string | number
  userId: string
  userExpenseName: string
  userExpenseCategoryName: string
  userExpenseCategoryId?: string | number
  amount: number
  paid?: 'Y' | 'N'
  status: 'A' | 'I'
  lastUpdateTmstp?: string
}

export type Income = {
  incomeId?: string | number
  source?: string
  amount?: number | string
  receivedDate?: string
  month?: number | string
  year?: number
}

export type FontSize = 'S' | 'M' | 'L'
export type ThemeCode = 'L' | 'D'
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AUD' | 'CAD' | 'SGD' | 'AED' | 'JPY' | 'CNY'
export type IncomeMonth = 'P' | 'C'
export type ShowHideInfo = 'S' | 'H'

export type UserPreferences = {
  userPreferencesId?: number
  userId: string
  fontSize: FontSize
  currencyCode: CurrencyCode
  theme: ThemeCode
  incomeMonth: IncomeMonth
  showHideInfo: ShowHideInfo
  /** Y: email when a budget reaches 80% or 100% in a month */
  budgetEmail?: 'Y' | 'N'
  lastUpdateTmstp?: string
}

export const INCOME_MONTH_OPTIONS: { code: IncomeMonth; label: string; description: string }[] = [
  { code: 'P', label: 'Previous Month', description: 'Use last month\'s income (recommended for salary)' },
  { code: 'C', label: 'Current Month', description: 'Use this month\'s income' },
]

export const SHOW_HIDE_INFO_OPTIONS: { code: ShowHideInfo; label: string; description: string }[] = [
  { code: 'S', label: 'Show', description: 'Show all amounts normally' },
  { code: 'H', label: 'Hide', description: 'Hide amounts with XXX...' },
]

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AUD: 'A$',
  CAD: 'C$',
  SGD: 'S$',
  AED: 'د.إ',
  JPY: '¥',
  CNY: '¥',
}

export const CURRENCY_OPTIONS: { code: CurrencyCode; symbol: string; name: string }[] = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan' },
]

export const FONT_SIZE_OPTIONS: { code: FontSize; label: string }[] = [
  { code: 'S', label: 'Small' },
  { code: 'M', label: 'Medium' },
  { code: 'L', label: 'Large' },
]

export type MonthlyBalance = {
  id?: number
  userId?: string
  openingBalance?: number
  closingBalance?: number
  month?: number
  year?: number
  createdTmstp?: string
}

export type MonthlyBalanceUpdateRequest = {
  userId: string
  year: number
  month: number
  openingBalance?: number
  closingBalance?: number
}

export type MonthlyBalanceUpdateResponse = {
  status: string
  data: MonthlyBalance
}

/** Generic paginated API response type */
export type PagedResponse<T> = {
  content: T[]
  totalElements: number
  totalPages: number
  page: number
  size: number
  /** Expenses only: total of every row the filters match, across all pages */
  totalAmount?: number
}

export type ExpenseServerParams = {
  sortBy?: 'expenseName' | 'expenseAmount' | 'expenseDate' | 'categoryName'
  sortDir?: 'ASC' | 'DESC'
  filterName?: string
  filterCategory?: string
  filterAmountOp?: 'LT' | 'EQ' | 'GT'
  filterAmountValue?: number
  filterDateType?: 'Date' | 'Month' | 'Year'
  filterDateValue?: string
  /** Exact tag name, case ignored */
  filterTag?: string
  /** true: only with a receipt; false: only without */
  filterHasReceipt?: boolean
}

export type IncomeServerParams = {
  sortBy?: 'source' | 'amount' | 'receivedDate'
  sortDir?: 'ASC' | 'DESC'
  filterSource?: string
  filterAmountOp?: 'LT' | 'EQ' | 'GT'
  filterAmountValue?: number
  filterDateType?: 'Date' | 'Month' | 'Year'
  filterDateValue?: string
}

// ============================================================================
// Export/Report Types
// ============================================================================

export type ExportType = 'EXPENSES' | 'INCOME' | 'BOTH'
export type ExportFormat = 'EXCEL' | 'PDF'

// ============================================================================
// Statement Import Types
// ============================================================================

export type HdfcImportResponse = {
  expensesAdded: number
  incomesAdded: number
  skippedCount: number
  statementClosingBalance: number | null
  balanceMatchWarning: string | null
  /** Lines that were in the app already */
  alreadyThere?: number
  /** YYYY-MM-DD, the last day of the statement */
  statementDate?: string | null
  /** What the app has as the bank balance on that day */
  bankBalance?: number | null
  messages: string[]
}

/** An entry a statement line can be the same as */
export type StatementOption = {
  key: string
  kind: 'EXPENSE' | 'INCOME' | 'REFUND' | 'ESTIMATE' | 'RECURRING'
  name: string | null
  amount: number
  date: string
}

export type StatementLine = {
  ref: string
  date: string
  narration: string
  amount: number
  income: boolean
  status: 'NEW' | 'EXISTING' | 'CHECK'
  /** ADD, SKIP or the key of an option */
  choice: string
  options: StatementOption[]
}

export type StatementPreview = {
  startedFrom: 'LAST_UPLOAD' | 'BANK_BALANCE' | 'MONTH_CLOSING' | 'BEGINNING'
  startDate: string
  earlier: number
  statementDate: string
  statementClosingBalance: number
  lines: StatementLine[]
}

/** Income of this month that has not come in yet; `entered` when it is in the income list with a later date */
export type ExpectedIncome = { name: string; amount: number; date: string; entered: boolean }

export type Balances = {
  /** Every entry up to today */
  bank: number
  /** What this month has */
  budget: number
  /** Income of this month that is kept for the next one */
  held: number
  expected: ExpectedIncome[]
}

export type ExportRequest = {
  userId: string
  startDate: string
  endDate: string
  exportType?: ExportType
  format?: ExportFormat
}

export type EmailExportRequest = ExportRequest & {
  email: string
}

export type EmailExportResponse = {
  success: boolean
  message: string
  fileName: string | null
  totalRecords: number
}

// ============================================================================
// Analytics Types
// ============================================================================

export type AnalyticsExpenseRecord = {
  expensesId: number
  userId: string
  expenseName: string
  expenseAmount: number
  userExpenseCategoryName: string
  lastUpdateTmstp: string
  expenseDate: string
}

export type AnalyticsIncomeRecord = {
  incomeId: number
  userId: string
  source: string
  amount: number
  receivedDate: string
  month: number
  year: number
}

export type AnalyticsDataResponse<T> = {
  data: T[]
  totalRecords: number
  maxRecordsLimit: number
}

export type AnalyticsSummary = {
  totalExpenses: number
  totalIncome: number
  netBalance: number
  /** Sum of all completed adjustments in the date range */
  totalAdjustments?: number
  /** totalExpenses - totalAdjustments */
  netExpenses?: number
  totalExpenseCount: number
  totalIncomeCount: number
  expensesByCategory: Record<string, number>
  incomesBySource: Record<string, number>
  monthlyExpenseTrend: Record<string, number>
  monthlyIncomeTrend: Record<string, number>
  /** Actual income date range start used (may differ from requested, e.g. for 'P' preference) */
  incomeRangeStart?: string
  /** Actual income date range end used */
  incomeRangeEnd?: string
  /** Income month preference the backend applied: 'C' = current, 'P' = previous month */
  incomeMonthPreference?: string
}

/** One expense for the analytics page, net of its completed refunds and cashback */
export type SpentRow = {
  id: number | string
  date: string
  name: string
  /** The merchant word in the name; left out when there is none */
  merchant?: string
  category: string
  amount: number
}

export type AnalyticsRecords = {
  /** P: income counts for the month after it was received; C: for the same month */
  incomeMonthPreference: IncomeMonth
  /** The oldest expenses were left out because there are too many */
  truncated: boolean
  expenses: SpentRow[]
  incomes: { date: string; source: string; amount: number }[]
}

export type AnalyticsCategorySummary = {
  totalExpenses: number
  totalAdjustments: number
  netExpenses: number
  totalRecords: number
  /** Net totals per category (after adjustments) */
  categoryTotals: Record<string, number>
  /** Gross totals per category (before adjustments) */
  categoryGrossTotals: Record<string, number>
  /** Adjustment amounts per category */
  categoryAdjustments: Record<string, number>
  /** Record counts per category */
  categoryRecordCounts: Record<string, number>
}

// ============================================================================
// Expense Adjustment Types
// ============================================================================

export type AdjustmentType = 'REFUND' | 'CASHBACK' | 'REVERSAL'
export type AdjustmentStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'

export const ADJUSTMENT_TYPES: { value: AdjustmentType; label: string }[] = [
  { value: 'REFUND', label: 'Refund' },
  { value: 'CASHBACK', label: 'Cashback' },
  { value: 'REVERSAL', label: 'Reversal' },
]

export const ADJUSTMENT_STATUSES: { value: AdjustmentStatus; label: string }[] = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

export const ALLOWED_ADJUSTMENT_PAGE_SIZES = [10, 20, 50, 100] as const

export type ExpenseAdjustment = {
  expenseAdjustmentsId: number
  expensesId: number
  userId: string
  adjustmentType: AdjustmentType
  adjustmentAmount: number
  adjustmentReason?: string | null
  adjustmentDate: string
  status: AdjustmentStatus
  createdAt?: string
  lastUpdateTmstp?: string
  expenseName?: string | null
  originalExpenseAmount?: number | null
}

export type ExpenseAdjustmentRequest = {
  expenseAdjustmentsId?: number
  expensesId: number | string
  userId: string
  adjustmentType: AdjustmentType
  adjustmentAmount: number
  adjustmentReason?: string
  adjustmentDate: string
  status?: AdjustmentStatus
}

export type ExpenseAdjustmentDateRangeRequest = {
  userId: string
  startDate: string
  endDate: string
}

export type TotalAdjustmentResponse = {
  totalAdjustment: number
}

export type AllowedPageSizesResponse = {
  allowedPageSizes: number[]
}

// ============================================================================
// Next Month Estimates Types
// ============================================================================

export type UserExpensesEstimate = {
  userExpensesEstimatesId: number | string
  userId: string
  userExpenseName: string
  userExpenseCategoryId: number | string
  userExpenseCategoryName: string
  amount: number
  lastUpdateTmstp?: string
  status: 'A' | 'I'
}

export type UserCreditCardEstimate = {
  userCreditCardEstimatesId: number | string
  userId: string
  cardName: string
  expenseName?: string
  amount?: number
  lastUpdateTmstp?: string
  /** YYYY-MM-DD; only on those already copied to the planned expenses */
  copiedOn?: string | null
}

export type IncomeEstimate = {
  incomeEstimatesId: number | string
  userId: string
  source: string
  amount: number
  receivedDate: string
  lastUpdateTmstp?: string
  month: string
  year: number
}

// ============================================================================
// Budgets, recurring expenses, rules, tags, receipts, goals, insights
// ============================================================================

export type BudgetState = 'NONE' | 'OK' | 'NEAR' | 'OVER'

export type BudgetItem = {
  categoryId: number
  categoryName: string
  limit: number | null
  spent: number
  /** Sum of the category's active planned expenses, or null */
  suggested: number | null
  state: BudgetState
}

export type BudgetMonth = {
  year: number
  month: number
  items: BudgetItem[]
  totalLimit: number
  totalSpent: number
}

export type Frequency = 'MONTHLY' | 'WEEKLY' | 'YEARLY'

export type RecurringType = 'RENT' | 'EMI' | 'SIP' | 'SUBSCRIPTION' | 'OTHER'

export type RecurringRequest = {
  name: string
  amount: number
  categoryId: number
  frequency: Frequency
  dayOfMonth?: number | null
  /** 1 (Monday) to 7 */
  dayOfWeek?: number | null
  monthOfYear?: number | null
  startDate: string
  endDate?: string | null
  active?: boolean
  type?: RecurringType
  /** Counts the next payment too, and decides the end date in place of endDate */
  paymentsLeft?: number | null
}

export type RecurringItem = {
  id: number
  name: string
  amount: number
  categoryId: number
  categoryName: string | null
  frequency: Frequency
  dayOfMonth: number | null
  dayOfWeek: number | null
  monthOfYear: number | null
  startDate: string
  endDate: string | null
  active: boolean
  nextDate: string | null
  monthlyAmount: number
  type?: RecurringType
  /** Null without an end date */
  paymentsLeft?: number | null
  /** The days it falls on in the coming calendar month */
  nextMonthDates?: string[]
}

export type RecurringList = { items: RecurringItem[]; monthlyTotal: number }

export type CategoryRule = {
  id: number
  keyword: string
  categoryId: number
  categoryName: string
  learned: boolean
}

/** A rule learned from changing an expense's category; previousCategoryId lets Undo restore an older rule */
export type LearnedRule = CategoryRule & { previousCategoryId: number | null }

export type TagSummary = {
  name: string
  count: number
  total: number
  firstDate: string
  lastDate: string
}

export type AttachmentKind = 'RECEIPT' | 'WARRANTY'

/** A photo or PDF on an expense: a receipt or a warranty card. */
export type Receipt = {
  id: number
  expenseId: number
  kind: AttachmentKind
  contentType: string
  sizeBytes: number
  createdAt: string
}

export type Warranty = {
  id: number
  expenseId: number
  product: string
  /** The last day covered, YYYY-MM-DD */
  endDate: string
  expenseName: string | null
  purchaseDate: string | null
  attachmentCount: number
}

export type GoalContribution = { id: number; amount: number; date: string; note: string | null }

export type Goal = {
  id: number
  name: string
  targetAmount: number
  targetDate: string | null
  saved: number
  reached: boolean
  perMonthNeeded: number | null
  contributions: GoalContribution[]
}

export type CategoryChange = {
  categoryId: number
  categoryName: string
  thisMonth: number
  lastMonth: number
  changePercent: number
}

export type Merchant = { name: string; total: number; count: number }

export type ExpenseRef = { id: number; name: string; amount: number; date: string; categoryName: string | null }

export type MonthInsights = {
  year: number
  month: number
  totalThisMonth: number
  totalLastMonth: number
  categoryChanges: CategoryChange[]
  topMerchants: Merchant[]
  biggestExpense: ExpenseRef | null
  subscriptionsMonthly: number
  budgetsAtRisk: BudgetItem[]
}

export type YearReview = {
  year: number
  totalSpent: number
  totalIncome: number
  /** Share of income not spent, in percent; null without income */
  savedPercent: number | null
  expenseCount: number
  /** Twelve totals, January first */
  monthly: number[]
  categories: { categoryId: number; categoryName: string | null; total: number }[]
  topMerchants: Merchant[]
  biggestExpense: ExpenseRef | null
  topTags: { name: string; total: number; count: number }[]
}
