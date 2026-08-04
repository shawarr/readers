import { useEffect, useState } from 'react'

/**
 * Dual-thumb price filter. Two stacked range inputs share one track, so only the
 * thumbs receive pointer events (see `.range-input` in index.css) and both stay
 * grabbable no matter how they overlap.
 *
 * The track tops out at the 95th percentile rather than the catalogue maximum:
 * a handful of titles run into the hundreds, and scaling to those squeezes every
 * ordinary book into a sliver of the control. At the ceiling the upper bound is
 * dropped entirely, so "31+" genuinely means "and above".
 */
export default function PriceRangeFilter({ bounds, value, onApply }) {
  const floor = Math.floor(bounds?.min ?? 0)
  const ceil = Math.ceil(bounds?.sliderMax ?? bounds?.max ?? 0)
  const openEnded = (bounds?.max ?? 0) > ceil

  const [lo, setLo] = useState(value.min ?? floor)
  const [hi, setHi] = useState(value.max ?? ceil)

  // Re-sync when the surrounding filters change the available price window.
  useEffect(() => {
    setLo(value.min ?? floor)
    setHi(value.max ?? ceil)
  }, [value.min, value.max, floor, ceil])

  if (ceil <= floor) return null

  const atCeiling = hi >= ceil
  const dirty = lo !== (value.min ?? floor) || hi !== (value.max ?? ceil)
  const isDefault = lo === floor && atCeiling
  const leftPct = ((lo - floor) / (ceil - floor)) * 100
  const rightPct = ((Math.min(hi, ceil) - floor) / (ceil - floor)) * 100

  function apply() {
    onApply({
      min: lo === floor ? null : lo,
      // At the top of the track the filter becomes open-ended.
      max: atCeiling ? null : hi,
    })
  }

  return (
    <div>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-brand-dark/50">Price</h3>

      <div className="relative mb-4 h-5">
        <div className="absolute inset-x-0 top-2 h-1 rounded-full bg-brand-dark/10" />
        <div
          className="absolute top-2 h-1 rounded-full bg-brand-red"
          style={{ left: `${leftPct}%`, right: `${100 - rightPct}%` }}
        />
        <input
          type="range"
          min={floor}
          max={ceil}
          value={lo}
          aria-label="Minimum price"
          onChange={(e) => setLo(Math.min(Number(e.target.value), hi))}
          className="range-input absolute inset-x-0 top-0 h-5 w-full"
        />
        <input
          type="range"
          min={floor}
          max={ceil}
          value={Math.min(hi, ceil)}
          aria-label="Maximum price"
          onChange={(e) => setHi(Math.max(Number(e.target.value), lo))}
          className="range-input absolute inset-x-0 top-0 h-5 w-full"
        />
      </div>

      <div className="flex items-center justify-between text-xs font-medium text-brand-dark/70">
        <span>{lo} JOD</span>
        <span>
          {Math.min(hi, ceil)}
          {atCeiling && openEnded ? '+' : ''} JOD
        </span>
      </div>

      <div className="mt-3 flex gap-2">
        <button
          onClick={apply}
          disabled={!dirty}
          className="flex-1 rounded-md bg-brand-dark py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-slate disabled:cursor-not-allowed disabled:opacity-40"
        >
          Apply
        </button>
        {!isDefault && (
          <button
            onClick={() => {
              setLo(floor)
              setHi(ceil)
              onApply({ min: null, max: null })
            }}
            className="rounded-md border border-brand-dark/15 px-3 py-2 text-xs font-semibold text-brand-dark/60 transition-colors hover:border-brand-red hover:text-brand-red"
          >
            Reset
          </button>
        )}
      </div>
    </div>
  )
}
