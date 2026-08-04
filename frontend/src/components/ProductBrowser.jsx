import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api'
import ProductCard from './ProductCard'
import ProductListItem from './ProductListItem'
import Pagination from './Pagination'
import PriceRangeFilter from './PriceRangeFilter'
import QuickView from './QuickView'

const SORTS = [
  { value: 'relevance', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Rating: Highest' },
  { value: 'title', label: 'Title A-Z' },
  { value: 'title_desc', label: 'Title Z-A' },
]

const PAGE_SIZES = [12, 24, 48, 100]

function GridIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  )
}

function ListIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="3" y="4" width="18" height="3" rx="1" />
      <rect x="3" y="10.5" width="18" height="3" rx="1" />
      <rect x="3" y="17" width="18" height="3" rx="1" />
    </svg>
  )
}

function FilterIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M3 6h18M7 12h10M11 18h2" />
    </svg>
  )
}

const selectClass =
  'rounded-md border border-brand-dark/15 bg-white px-3 py-2 text-sm outline-none focus:border-brand-red'

/**
 * Shared catalogue browser: filter sidebar, toolbar, grid/list results and paging.
 * All state lives in the URL so any view is linkable and survives a refresh.
 */
export default function ProductBrowser({ baseParams, heading, subheading, sidebarExtra, emptyState }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [bounds, setBounds] = useState(null)
  const [loading, setLoading] = useState(true)
  const [quickViewId, setQuickViewId] = useState(null)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const sort = searchParams.get('sort') || 'relevance'
  const page = Number(searchParams.get('page') || 1)
  const pageSize = Number(searchParams.get('per_page') || 24)
  const view = searchParams.get('view') === 'list' ? 'list' : 'grid'
  const inStock = searchParams.get('in_stock') === '1'
  const onSale = searchParams.get('on_sale') === '1'
  const minPrice = searchParams.get('min_price')
  const maxPrice = searchParams.get('max_price')

  // Serialised so the effects below compare by value, not identity.
  const baseKey = JSON.stringify(baseParams)

  const filterParams = {
    ...baseParams,
    in_stock: inStock || undefined,
    on_sale: onSale || undefined,
    min_price: minPrice || undefined,
    max_price: maxPrice || undefined,
  }

  useEffect(() => {
    setLoading(true)
    let cancelled = false
    api
      .products({ ...filterParams, sort, page, page_size: pageSize })
      .then((res) => {
        if (!cancelled) setData(res)
      })
      .catch(() => {
        if (!cancelled) setData(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    window.scrollTo({ top: 0, behavior: 'smooth' })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseKey, sort, page, pageSize, inStock, onSale, minPrice, maxPrice])

  // Price bounds ignore the active price filter, so the slider keeps its full scale.
  useEffect(() => {
    let cancelled = false
    api
      .facets({ ...baseParams, in_stock: inStock || undefined, on_sale: onSale || undefined })
      .then((res) => {
        if (!cancelled) setBounds({ min: res.min_price, max: res.max_price, sliderMax: res.slider_max })
      })
      .catch(() => {
        if (!cancelled) setBounds(null)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseKey, inStock, onSale])

  function updateParams(changes) {
    const next = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || value === null || value === '') next.delete(key)
      else next.set(key, String(value))
    }
    // Any filter or sort change invalidates the current page offset.
    if (!('page' in changes)) next.delete('page')
    setSearchParams(next)
  }

  const activeFilters = [
    inStock && { key: 'in_stock', label: 'In stock only' },
    onSale && { key: 'on_sale', label: 'On sale' },
    (minPrice || maxPrice) && {
      key: 'price',
      label: maxPrice
        ? `Price ${minPrice || Math.floor(bounds?.min ?? 0)}-${maxPrice} JOD`
        : `Price ${minPrice}+ JOD`,
    },
  ].filter(Boolean)

  function clearFilter(key) {
    if (key === 'price') updateParams({ min_price: null, max_price: null })
    else updateParams({ [key]: null })
  }

  const sortSelect = (
    <select
      value={sort}
      onChange={(e) => updateParams({ sort: e.target.value === 'relevance' ? null : e.target.value })}
      aria-label="Sort by"
      className={selectClass}
    >
      {SORTS.map((s) => (
        <option key={s.value} value={s.value}>
          {s.label}
        </option>
      ))}
    </select>
  )

  return (
    <>
      <div className="mb-4">
        {heading}
        {data && !loading && (
          <p className="mt-0.5 text-sm text-brand-dark/50">
            {data.total.toLocaleString()} item{data.total === 1 ? '' : 's'}
            {subheading ? ` · ${subheading}` : ''}
          </p>
        )}
      </div>

      {/* Mobile control bar. Filters collapse behind a toggle so results start
          near the top of the screen instead of below a full sidebar. */}
      <div className="mb-4 flex items-center gap-2 md:hidden">
        <button
          onClick={() => setFiltersOpen((v) => !v)}
          aria-expanded={filtersOpen}
          className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold transition-colors ${
            filtersOpen || activeFilters.length > 0
              ? 'border-brand-red text-brand-red'
              : 'border-brand-dark/15 text-brand-dark/75'
          }`}
        >
          <FilterIcon />
          Filters
          {activeFilters.length > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-red px-1 text-[11px] font-bold text-white">
              {activeFilters.length}
            </span>
          )}
        </button>
        <div className="ml-auto min-w-0 flex-1 [&>select]:w-full">{sortSelect}</div>
      </div>

      <div className="flex flex-col gap-6 md:flex-row md:gap-8">
        <aside className={`shrink-0 md:block md:w-56 ${filtersOpen ? 'block' : 'hidden'}`}>
          <div className="rounded-lg border border-brand-dark/10 bg-white p-4 md:border-0 md:bg-transparent md:p-0">
            {sidebarExtra}

            <div className="mb-5 space-y-2">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-dark/50">
                Availability
              </h3>
              <label className="flex cursor-pointer items-center gap-2 py-1 text-sm text-brand-dark/75">
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(e) => updateParams({ in_stock: e.target.checked ? '1' : null })}
                  className="h-4 w-4 accent-brand-red"
                />
                In stock only
              </label>
              <label className="flex cursor-pointer items-center gap-2 py-1 text-sm text-brand-dark/75">
                <input
                  type="checkbox"
                  checked={onSale}
                  onChange={(e) => updateParams({ on_sale: e.target.checked ? '1' : null })}
                  className="h-4 w-4 accent-brand-red"
                />
                On sale
              </label>
            </div>

            {bounds && (
              <PriceRangeFilter
                bounds={bounds}
                value={{ min: minPrice ? Number(minPrice) : null, max: maxPrice ? Number(maxPrice) : null }}
                onApply={({ min, max }) => updateParams({ min_price: min, max_price: max })}
              />
            )}

            <button
              onClick={() => setFiltersOpen(false)}
              className="mt-5 w-full rounded-md bg-brand-dark py-2.5 text-sm font-semibold text-white md:hidden"
            >
              Show {data ? data.total.toLocaleString() : ''} results
            </button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Desktop toolbar */}
          <div className="mb-5 hidden flex-wrap items-center justify-end gap-2 md:flex">
            <div className="flex overflow-hidden rounded-md border border-brand-dark/15">
              <button
                onClick={() => updateParams({ view: null, page })}
                aria-label="Grid view"
                aria-pressed={view === 'grid'}
                className={`px-2.5 py-2 transition-colors ${
                  view === 'grid' ? 'bg-brand-dark text-white' : 'text-brand-dark/50 hover:text-brand-red'
                }`}
              >
                <GridIcon />
              </button>
              <button
                onClick={() => updateParams({ view: 'list', page })}
                aria-label="List view"
                aria-pressed={view === 'list'}
                className={`px-2.5 py-2 transition-colors ${
                  view === 'list' ? 'bg-brand-dark text-white' : 'text-brand-dark/50 hover:text-brand-red'
                }`}
              >
                <ListIcon />
              </button>
            </div>

            <select
              value={pageSize}
              onChange={(e) => updateParams({ per_page: e.target.value === '24' ? null : e.target.value })}
              aria-label="Items per page"
              className={selectClass}
            >
              {PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  Show {n}
                </option>
              ))}
            </select>

            {sortSelect}
          </div>

          {activeFilters.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {activeFilters.map((f) => (
                <button
                  key={f.key}
                  onClick={() => clearFilter(f.key)}
                  className="group flex items-center gap-1.5 rounded-full border border-brand-red/30 bg-brand-red/5 px-3 py-1.5 text-xs font-medium text-brand-red transition-colors hover:bg-brand-red/10"
                >
                  {f.label}
                  <span className="text-brand-red/50 group-hover:text-brand-red">✕</span>
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="py-24 text-center text-brand-dark/40">Loading…</div>
          ) : data && data.items.length > 0 ? (
            <>
              {view === 'grid' ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                  {data.items.map((p) => (
                    <ProductCard key={p.id} product={p} onQuickView={setQuickViewId} />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {data.items.map((p) => (
                    <ProductListItem key={p.id} product={p} onQuickView={setQuickViewId} />
                  ))}
                </div>
              )}
              <Pagination page={page} pages={data.pages} onChange={(p) => updateParams({ page: p })} />
            </>
          ) : (
            emptyState || <div className="py-24 text-center text-brand-dark/40">No products found.</div>
          )}
        </div>
      </div>

      <QuickView productId={quickViewId} open={quickViewId !== null} onClose={() => setQuickViewId(null)} />
    </>
  )
}
