import type { ReactElement } from 'react'

/** The Expense Tracker logo. The name always sits beside it, or the link around it is labelled. */
export default function BrandMark({ size = 28 }: { size?: number }): ReactElement {
  return <img src="/logo.webp" alt="" width={size} height={size} />
}
