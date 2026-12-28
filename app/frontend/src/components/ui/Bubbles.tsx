const bubble = 'M5 1h16a4 4 0 0 1 4 4v11a4 4 0 0 1-4 4h-9l-6 6v-6H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4z'

type Props = { total: number; filled: number; className?: string }

// One speech bubble for each student. A dark one means that student got a
// reply. The number is always written beside it, so it is only a picture.
export function Bubbles({ total, filled, className }: Props) {
  return (
    <svg viewBox={`0 0 ${total * 32 - 4} 28`} aria-hidden="true" className={className}>
      {Array.from({ length: total }, (_, index) => (
        <path
          key={index}
          d={bubble}
          transform={`translate(${index * 32} 0)`}
          fill={index < filled ? 'var(--ink)' : '#fff'}
          stroke={index < filled ? 'var(--ink)' : 'var(--field-border)'}
          strokeWidth="1.5"
        />
      ))}
    </svg>
  )
}
