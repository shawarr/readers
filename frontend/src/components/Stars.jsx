import { useId } from 'react'

function Star({ fill, size }) {
  // `fill` is 0..1 so partial stars render via a gradient stop rather than a second icon.
  // useId keeps the gradient reference stable across re-renders.
  const id = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          <stop offset={`${fill * 100}%`} stopColor="var(--color-brand-gold)" />
          <stop offset={`${fill * 100}%`} stopColor="transparent" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.5l2.9 5.9 6.5.95-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.05 1.1-6.5-4.7-4.6 6.5-.95L12 2.5z"
        fill={`url(#${id})`}
        stroke="var(--color-brand-gold)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function Stars({ value = 0, count, size = 14, showCount = true, className = '' }) {
  const rating = Math.max(0, Math.min(5, Number(value) || 0))
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <span className="flex items-center gap-0.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} size={size} fill={Math.max(0, Math.min(1, rating - i))} />
        ))}
      </span>
      {showCount && (
        <span className="text-xs text-brand-dark/50">
          {count > 0 ? `(${count})` : 'No reviews'}
        </span>
      )}
    </span>
  )
}

export function StarPicker({ value, onChange }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          aria-label={`${n} star${n === 1 ? '' : 's'}`}
          className="transition-transform hover:scale-110"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 2.5l2.9 5.9 6.5.95-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.05 1.1-6.5-4.7-4.6 6.5-.95L12 2.5z"
              fill={n <= value ? 'var(--color-brand-gold)' : 'transparent'}
              stroke="var(--color-brand-gold)"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      ))}
    </div>
  )
}
