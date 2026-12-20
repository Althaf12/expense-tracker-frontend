const pad = (n: number) => String(n).padStart(2, '0')

export const toDDMMYYYY = (date: Date): string =>
  `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`

export const formatDate = (value: unknown): string => {
  if (value == null) return '-'

  if (value instanceof Date) {
    const timestamp = value.getTime()
    return Number.isFinite(timestamp) ? toDDMMYYYY(value) : '-'
  }

  if (typeof value === 'string') {
    const parsed = new Date(value)
    return Number.isFinite(parsed.getTime()) ? toDDMMYYYY(parsed) : value
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    const asMillis = value < 1e12 ? value * 1000 : value
    const parsed = new Date(asMillis)
    return Number.isFinite(parsed.getTime()) ? toDDMMYYYY(parsed) : String(value)
  }

  return '-'
}

export const formatAmount = (value: unknown): string => {
  const parsed = parseAmount(value)
  if (!Number.isFinite(parsed)) {
    return typeof value === 'string' ? value : '-'
  }
  // Use Indian number formatting (lakhs/crores) with two decimal places and grouping commas,
  // e.g. 152000 -> "1,52,000.00"
  try {
    return new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(parsed)
  } catch {
    // Fallback
    return parsed.toFixed(2)
  }
}

export const formatCurrency = (value: unknown, currency = 'INR'): string => {
  const parsed = parseAmount(value)
  if (!Number.isFinite(parsed)) {
    return typeof value === 'string' ? value : '-'
  }
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(parsed).replace(/^-/, '−')
  } catch {
    return `${formatAmount(parsed)} ${currency}`
  }
}
export const parseAmount = (value: unknown): number => {
  if (typeof value === 'number') {
    return value
  }
  if (typeof value === 'string') {
    const numeric = Number(value)
    return Number.isFinite(numeric) ? numeric : Number.NaN
  }
  return Number.NaN
}

/**
 * Converts a raw error message (which may include API paths/URLs) into a
 * user-friendly message. Use this before displaying errors in notifications.
 */
export const friendlyErrorMessage = (raw: string, context?: string): string => {
  // If the message looks like an API error (contains http paths or Request to),
  // replace it with a generic friendly message.
  const isApiError =
    /https?:\/\/|Request to|API request error|failed:\s*\d{3}/i.test(raw)

  if (isApiError) {
    if (context) {
      return `Something went wrong while ${context}. Please try again.`
    }
    return 'Something went wrong. Please try again.'
  }

  // Otherwise keep the original message (it's likely already user-friendly).
  return raw
}

