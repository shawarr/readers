export default function Pagination({ page, pages, onChange }) {
  if (!pages || pages <= 1) return null

  // Build a compact window around the current page rather than materialising
  // every page number, since the catalogue can run to 1,300+ pages.
  const numbers = []
  const push = (n) => {
    if (n >= 1 && n <= pages && !numbers.includes(n)) numbers.push(n)
  }
  push(1)
  for (let n = page - 2; n <= page + 2; n++) push(n)
  push(pages)
  numbers.sort((a, b) => a - b)

  const withGaps = numbers.reduce((acc, n, i) => {
    if (i > 0 && n - numbers[i - 1] > 1) acc.push('…')
    acc.push(n)
    return acc
  }, [])

  const arrow =
    'flex h-8 w-8 items-center justify-center rounded-md text-brand-dark/60 transition-colors hover:bg-brand-cream hover:text-brand-red disabled:cursor-not-allowed disabled:opacity-25 disabled:hover:bg-transparent'

  return (
    <nav className="mt-8 flex flex-wrap items-center justify-center gap-1.5" aria-label="Pagination">
      <button onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Previous page" className={arrow}>
        ‹
      </button>

      {withGaps.map((p, i) =>
        p === '…' ? (
          <span key={`gap-${i}`} className="px-1 text-brand-dark/30">…</span>
        ) : (
          <button
            key={p}
            onClick={() => onChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={`h-8 min-w-8 rounded-md px-2 text-sm font-medium transition-colors ${
              p === page ? 'bg-brand-red text-white' : 'text-brand-dark/70 hover:bg-brand-cream'
            }`}
          >
            {p}
          </button>
        )
      )}

      <button onClick={() => onChange(page + 1)} disabled={page >= pages} aria-label="Next page" className={arrow}>
        ›
      </button>
    </nav>
  )
}
