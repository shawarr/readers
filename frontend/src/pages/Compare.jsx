import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, formatJOD } from '../api'
import { useCart } from '../context/CartContext'
import { useCompare } from '../context/CompareContext'
import BookCover from '../components/BookCover'
import Stars from '../components/Stars'

const ROWS = [
  { key: 'price', label: 'Price' },
  { key: 'rating', label: 'Rating' },
  { key: 'availability', label: 'Availability' },
  { key: 'author', label: 'Author' },
  { key: 'book_format', label: 'Format' },
  { key: 'pages', label: 'Pages' },
  { key: 'publication_year', label: 'Published' },
  { key: 'language', label: 'Language' },
  { key: 'isbn', label: 'ISBN' },
]

function cellValue(product, key) {
  switch (key) {
    case 'price':
      return product.special_price != null && product.special_price < product.price ? (
        <span className="flex flex-wrap items-baseline gap-2">
          <span className="font-semibold text-brand-red">{formatJOD(product.special_price)}</span>
          <span className="text-xs text-brand-dark/40 line-through">{formatJOD(product.price)}</span>
        </span>
      ) : (
        <span className="font-semibold text-brand-dark">{formatJOD(product.price)}</span>
      )
    case 'rating':
      return product.rating_count > 0 ? (
        <Stars value={product.rating_avg} count={product.rating_count} size={13} />
      ) : (
        <span className="text-brand-dark/35">No reviews</span>
      )
    case 'availability':
      return product.quantity > 0 ? (
        <span className="font-medium text-green-700">In stock</span>
      ) : (
        <span className="text-brand-dark/40">Out of stock</span>
      )
    default: {
      const value = product[key]
      return value ? <span className="text-brand-dark/75">{value}</span> : <span className="text-brand-dark/30">-</span>
    }
  }
}

export default function Compare() {
  const { ids, remove, clear } = useCompare()
  const { addToCart } = useCart()
  const [products, setProducts] = useState(null)
  const [addedId, setAddedId] = useState(null)

  useEffect(() => {
    if (ids.length === 0) {
      setProducts([])
      return
    }
    let cancelled = false
    api.compare(ids).then((rows) => {
      if (!cancelled) setProducts(rows)
    })
    return () => {
      cancelled = true
    }
  }, [ids])

  async function handleAdd(product) {
    await addToCart(product.id, 1)
    setAddedId(product.id)
    setTimeout(() => setAddedId(null), 1600)
  }

  if (products === null) {
    return <div className="mx-auto max-w-6xl px-6 py-24 text-center text-brand-dark/40">Loading…</div>
  }

  if (products.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-24 text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-brand-cream text-brand-red">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M3 6h7M14 6h7M3 12h7M14 12h7M3 18h7M14 18h7" />
          </svg>
        </div>
        <h1 className="font-heading text-2xl text-brand-dark">Nothing to compare yet</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-brand-dark/50">
          Add up to four titles using the Compare button on any product, and see their details side by side.
        </p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-md bg-brand-red px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark"
        >
          Browse Books
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl text-brand-dark">Compare Products</h1>
          <p className="mt-1 text-sm text-brand-dark/50">{products.length} of 4 slots used</p>
        </div>
        <button
          onClick={clear}
          className="rounded-md border border-brand-dark/15 px-4 py-2 text-sm font-semibold text-brand-dark/70 transition-colors hover:border-brand-red hover:text-brand-red"
        >
          Clear all
        </button>
      </div>

      {/* Phones get stacked cards. A 4-column table inside a 360px viewport is a
          horizontal-scroll maze where you can never see two products at once. */}
      <div className="space-y-4 md:hidden">
        {products.map((p) => (
          <div key={p.id} className="overflow-hidden rounded-lg border border-brand-dark/10 bg-white">
            <div className="flex gap-3 border-b border-brand-dark/10 p-3">
              <Link
                to={`/product/${p.id}`}
                className="h-24 w-16 shrink-0 overflow-hidden rounded border border-brand-dark/10 bg-white"
              >
                <BookCover src={p.image_url} title={p.title} className="h-full w-full" />
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  to={`/product/${p.id}`}
                  className="font-heading text-sm leading-snug text-brand-dark line-clamp-3"
                >
                  {p.title}
                </Link>
                <div className="mt-1">{cellValue(p, 'price')}</div>
              </div>
              <button
                onClick={() => remove(p.id)}
                aria-label={`Remove ${p.title} from comparison`}
                className="h-6 shrink-0 text-brand-dark/30"
              >
                ✕
              </button>
            </div>

            <dl className="divide-y divide-brand-dark/5 text-sm">
              {ROWS.filter((r) => r.key !== 'price').map((row) => (
                <div key={row.key} className="flex gap-3 px-3 py-2">
                  <dt className="w-28 shrink-0 text-xs font-semibold uppercase tracking-wide text-brand-dark/45">
                    {row.label}
                  </dt>
                  <dd className="min-w-0 flex-1 break-words">{cellValue(p, row.key)}</dd>
                </div>
              ))}
            </dl>

            <div className="p-3">
              <button
                onClick={() => handleAdd(p)}
                disabled={p.quantity <= 0}
                className="w-full rounded-md bg-brand-red py-2.5 text-sm font-semibold text-white disabled:bg-brand-dark/20"
              >
                {addedId === p.id ? 'Added ✓' : p.quantity <= 0 ? 'Unavailable' : 'Add to Cart'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-lg border border-brand-dark/10 bg-white md:block">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr>
              <th className="w-32 border-b border-brand-dark/10 p-4 text-left align-bottom text-xs font-semibold uppercase tracking-wide text-brand-dark/50">
                Product
              </th>
              {products.map((p) => (
                <th key={p.id} className="border-b border-l border-brand-dark/10 p-4 text-left align-top">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/product/${p.id}`}
                        className="h-28 w-20 shrink-0 overflow-hidden rounded border border-brand-dark/10 bg-white"
                      >
                        <BookCover src={p.image_url} title={p.title} className="h-full w-full" />
                      </Link>
                      <button
                        onClick={() => remove(p.id)}
                        aria-label={`Remove ${p.title} from comparison`}
                        className="text-brand-dark/30 transition-colors hover:text-brand-red"
                      >
                        ✕
                      </button>
                    </div>
                    <Link
                      to={`/product/${p.id}`}
                      className="font-heading text-sm font-normal leading-snug text-brand-dark hover:text-brand-red line-clamp-3"
                    >
                      {p.title}
                    </Link>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.key} className="even:bg-brand-cream/40">
                <th className="border-b border-brand-dark/10 p-4 text-left text-xs font-semibold uppercase tracking-wide text-brand-dark/50">
                  {row.label}
                </th>
                {products.map((p) => (
                  <td key={p.id} className="border-b border-l border-brand-dark/10 p-4 align-top">
                    {cellValue(p, row.key)}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th className="p-4" />
              {products.map((p) => (
                <td key={p.id} className="border-l border-brand-dark/10 p-4">
                  <button
                    onClick={() => handleAdd(p)}
                    disabled={p.quantity <= 0}
                    className="w-full rounded-md bg-brand-red py-2.5 text-xs font-semibold text-white transition-colors hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:bg-brand-dark/20"
                  >
                    {addedId === p.id ? 'Added ✓' : p.quantity <= 0 ? 'Unavailable' : 'Add to Cart'}
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
