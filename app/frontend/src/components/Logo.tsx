export function Logo({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 104 104" aria-hidden="true">
      <path
        d="M22 10h60a16 16 0 0 1 16 16v38a16 16 0 0 1-16 16H50L28 98V80h-6A16 16 0 0 1 6 64V26a16 16 0 0 1 16-16z"
        fill="var(--ink)"
      />
      <path
        d="M34 46l13 13 25-27"
        fill="none"
        stroke="var(--yellow)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
