import type { ReactElement } from 'react'

/** A ledger page with a ruled margin: a flat mark in the accent colour. */
export default function BrandMark({ size = 24 }: { size?: number }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="var(--accent)" />
      <path d="M9 5.5v13" stroke="var(--color-text-inverse)" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
      <path d="M12 9h5M12 12.5h5M12 16h3" stroke="var(--color-text-inverse)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
