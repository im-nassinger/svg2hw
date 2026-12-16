/**
 * The mark: a wheel drawn the way this tool exports shapes. One anchor sits on the rim with
 * its Bézier handle bar showing; the hub is the accent.
 */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg className="logo" viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <circle cx="16" cy="18" r="11" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M4 7H28" stroke="currentColor" strokeWidth="2" />
      <rect x="2" y="5" width="4" height="4" fill="currentColor" />
      <rect x="26" y="5" width="4" height="4" fill="currentColor" />
      <rect x="12.25" y="3.25" width="7.5" height="7.5" fill="var(--bg)" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="16" cy="18" r="4" fill="var(--accent)" />
    </svg>
  )
}
