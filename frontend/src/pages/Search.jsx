import { useMemo } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { useCategories } from '../hooks/useCategories'
import ProductBrowser from '../components/ProductBrowser'

function SearchGlyph() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  )
}

function BrowseCategories({ tree }) {
  if (!tree || tree.length === 0) return null
  return (
    <div className="mt-6">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-brand-dark/50">
        Browse categories instead
      </h3>
      <div className="flex flex-wrap justify-center gap-2">
        {tree.map((c) => (
          <Link
            key={c.id}
            to={`/category/${c.id}`}
            className="rounded-full border border-brand-dark/15 px-4 py-2 text-sm text-brand-dark/75 transition-colors hover:border-brand-red hover:text-brand-red"
          >
            {c.name}
          </Link>
        ))}
      </div>
    </div>
  )
}

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { tree } = useCategories()
  const q = searchParams.get('q') || ''
  const searchDescription = searchParams.get('in_desc') === '1'
  const categoryId = searchParams.get('cat') || ''

  const baseParams = useMemo(
    () => ({
      search: q,
      search_description: searchDescription || undefined,
      category_id: categoryId ? Number(categoryId) : undefined,
    }),
    [q, searchDescription, categoryId]
  )

  function updateParam(key, value) {
    const next = new URLSearchParams(searchParams)
    if (!value) next.delete(key)
    else next.set(key, value)
    next.delete('page')
    setSearchParams(next)
  }

  if (!q) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <h1 className="font-heading text-xl text-brand-dark sm:text-2xl">Search</h1>
        <div className="mt-8 flex flex-col items-center rounded-lg border border-brand-dark/10 bg-white px-6 py-16 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-cream text-brand-red">
            <SearchGlyph />
          </div>
          <h2 className="font-heading mt-5 text-xl text-brand-dark">Search our catalogue</h2>
          <p className="mt-2 max-w-sm text-sm text-brand-dark/50">
            Find books, toys, stationery and more by title, author, or ISBN using the search bar above.
          </p>
          <BrowseCategories tree={tree} />
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <ProductBrowser
        baseParams={baseParams}
        heading={
          <h1 className="font-heading text-xl text-brand-dark sm:text-2xl">
            Results for &ldquo;<span className="break-words">{q}</span>&rdquo;
          </h1>
        }
        sidebarExtra={
          <div className="mb-6">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-dark/50">
              Search options
            </h3>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-brand-dark/75">
              <input
                type="checkbox"
                checked={searchDescription}
                onChange={(e) => updateParam('in_desc', e.target.checked ? '1' : '')}
                className="accent-brand-red"
              />
              Search in descriptions
            </label>
            <div className="mt-3">
              <label htmlFor="search-cat" className="mb-1 block text-xs text-brand-dark/50">
                Limit to category
              </label>
              <select
                id="search-cat"
                value={categoryId}
                onChange={(e) => updateParam('cat', e.target.value)}
                className="w-full rounded-md border border-brand-dark/15 bg-white px-2 py-2 text-sm outline-none focus:border-brand-red"
              >
                <option value="">All categories</option>
                {tree.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        }
        emptyState={
          <div className="flex flex-col items-center rounded-lg border border-brand-dark/10 bg-white px-6 py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-cream text-brand-red">
              <SearchGlyph />
            </div>
            <h2 className="font-heading mt-5 text-xl text-brand-dark">No matches for &ldquo;{q}&rdquo;</h2>
            <p className="mt-2 max-w-sm text-sm text-brand-dark/50">
              Try a different spelling or a shorter term, widen your filters, or search inside descriptions.
            </p>

            <div className="mt-6 w-full max-w-sm rounded-lg border border-brand-red/20 bg-brand-cream px-5 py-5">
              <p className="text-sm font-medium text-brand-dark">Still can&rsquo;t find it?</p>
              <p className="mt-1 text-sm text-brand-dark/60">
                We can try to source it for you, whether it&rsquo;s out of stock, out of print, or
                something we&rsquo;ve never carried.
              </p>
              {/* Carries the failed search across so the request form opens pre-filled. */}
              <Link
                to={`/special-order?title=${encodeURIComponent(q)}`}
                className="mt-3 inline-block rounded-md bg-brand-red px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark"
              >
                Request this title
              </Link>
            </div>

            <BrowseCategories tree={tree} />
          </div>
        }
      />
    </div>
  )
}
