import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { PRICE_ON_REQUEST, api, formatJOD, hasPrice } from '../api'
import { useCart } from '../context/CartContext'
import { useCompare } from '../context/CompareContext'
import { useCategories } from '../hooks/useCategories'
import { categoryPath } from '../utils/categoryTree'
import BookCover from '../components/BookCover'
import ProductCarousel from '../components/ProductCarousel'
import QuickView from '../components/QuickView'
import Stars from '../components/Stars'
import ReviewsPanel from '../components/ReviewsPanel'

function NotifyInStock({ productId }) {
  const [email, setEmail] = useState('')
  const [state, setState] = useState({ status: 'idle', message: '' })

  async function submit(e) {
    e.preventDefault()
    setState({ status: 'saving', message: '' })
    try {
      const res = await api.notifyInStock(productId, email)
      setState({ status: 'done', message: res.message })
      setEmail('')
    } catch (err) {
      setState({ status: 'error', message: err.message })
    }
  }

  if (state.status === 'done') {
    return (
      <p className="mt-4 rounded-md bg-green-50 p-3 text-sm text-green-800">{state.message}</p>
    )
  }

  return (
    <form onSubmit={submit} className="mt-4 rounded-md border border-brand-dark/10 bg-brand-cream/50 p-4">
      <p className="text-sm font-semibold text-brand-dark">Email me when it&rsquo;s back</p>
      <p className="mt-1 text-xs text-brand-dark/55">
        We&rsquo;ll send one message the moment this title is back on the shelf.
      </p>
      <div className="mt-3 flex gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="min-w-0 flex-1 rounded-md border border-brand-dark/15 bg-white px-3 py-2 text-sm outline-none focus:border-brand-red"
        />
        <button
          type="submit"
          disabled={state.status === 'saving'}
          className="rounded-md bg-brand-dark px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-slate disabled:opacity-60"
        >
          Notify me
        </button>
      </div>
      {state.status === 'error' && <p className="mt-2 text-sm text-brand-red">{state.message}</p>}
    </form>
  )
}

function SpecTable({ product }) {
  const rows = [
    ['Author', product.author],
    ['ISBN', product.isbn],
    ['Format', product.book_format],
    ['Pages', product.pages],
    ['Publication year', product.publication_year],
    ['Language', product.language],
    ['Publisher', product.publisher],
  ].filter(([, value]) => value !== null && value !== undefined && value !== '')

  if (rows.length === 0) {
    return <p className="text-sm text-brand-dark/45">No specifications recorded for this title.</p>
  }

  return (
    <table className="w-full max-w-lg border-collapse text-sm">
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label} className="border-b border-brand-dark/10 last:border-0">
            <th className="w-44 py-3 pr-4 text-left font-medium text-brand-dark/50">{label}</th>
            <td className="py-3 text-brand-dark/85">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function ProductDetail() {
  const { id } = useParams()
  const { addToCart } = useCart()
  const { ids: compareIds, toggle: toggleCompare, isFull } = useCompare()
  const { flat } = useCategories()
  const [product, setProduct] = useState(null)
  const [related, setRelated] = useState([])
  const [qty, setQty] = useState(1)
  const [wishlisted, setWishlisted] = useState(false)
  const [status, setStatus] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [tab, setTab] = useState('description')
  const [quickViewId, setQuickViewId] = useState(null)

  useEffect(() => {
    setProduct(null)
    setNotFound(false)
    setQty(1)
    setStatus('')
    setTab('description')
    api.product(id).then(setProduct).catch(() => setNotFound(true))
    api.relatedProducts(id).then(setRelated).catch(() => setRelated([]))
    api
      .wishlist()
      .then((w) => setWishlisted(w.items.some((p) => p.id === Number(id))))
      .catch(() => setWishlisted(false))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [id])

  async function handleAddToCart() {
    await addToCart(product.id, qty)
    setStatus('added')
    setTimeout(() => setStatus(''), 1800)
  }

  async function toggleWishlist() {
    if (wishlisted) {
      await api.removeWishlist(product.id)
      setWishlisted(false)
    } else {
      await api.addWishlist(product.id)
      setWishlisted(true)
    }
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-24 text-center">
        <h1 className="font-heading text-2xl text-brand-dark">Product not found</h1>
        <Link to="/" className="mt-4 inline-block text-brand-red hover:underline">Back to home</Link>
      </div>
    )
  }

  if (!product) {
    return <div className="mx-auto max-w-6xl px-6 py-24 text-center text-brand-dark/40">Loading…</div>
  }

  const path = categoryPath(flat, product.primary_category_id)
  const priced = hasPrice(product)
  const onSale = priced && product.special_price != null && product.special_price < product.price
  const outOfStock = product.quantity <= 0
  const comparing = compareIds.includes(product.id)

  const TABS = [
    { key: 'description', label: 'Description' },
    { key: 'specs', label: 'Specifications' },
    { key: 'reviews', label: `Reviews (${product.rating_count})` },
  ]

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <nav className="mb-5 flex flex-wrap items-center gap-x-1 text-xs text-brand-dark/50 sm:mb-6">
        <Link to="/" className="hover:text-brand-red">Home</Link>
        {path.map((c) => (
          <span key={c.id} className="flex items-center gap-x-1">
            <span aria-hidden="true">/</span>
            <Link to={`/category/${c.id}`} className="hover:text-brand-red">{c.name}</Link>
          </span>
        ))}
      </nav>

      <div className="grid gap-6 md:grid-cols-2 md:gap-10">
        <div className="mx-auto aspect-[3/4] w-full max-w-[210px] overflow-hidden rounded-lg border border-brand-dark/10 bg-white shadow-sm sm:max-w-sm md:mx-0">
          <BookCover src={product.image_url} title={product.title} className="h-full w-full" />
        </div>

        <div>
          <h1 className="font-heading text-2xl leading-tight text-brand-dark sm:text-3xl">{product.title}</h1>
          {product.author && <p className="mt-1 text-sm text-brand-dark/60">by {product.author}</p>}

          <button
            onClick={() => setTab('reviews')}
            className="mt-2 flex items-center gap-2 transition-opacity hover:opacity-75"
          >
            <Stars value={product.rating_avg} count={product.rating_count} size={15} />
          </button>

          <div className="mt-4 flex items-baseline gap-3">
            {!priced ? (
              <span className="text-xl font-semibold text-brand-dark/70">{PRICE_ON_REQUEST}</span>
            ) : onSale ? (
              <>
                <span className="text-2xl font-bold text-brand-red">{formatJOD(product.special_price)}</span>
                <span className="text-lg text-brand-dark/40 line-through">{formatJOD(product.price)}</span>
                <span className="rounded-full bg-brand-red/10 px-2 py-0.5 text-xs font-semibold text-brand-red">
                  Save {formatJOD(product.price - product.special_price)}
                </span>
              </>
            ) : (
              <span className="text-2xl font-bold text-brand-dark">{formatJOD(product.price)}</span>
            )}
          </div>

          <p
            className={`mt-2 text-sm font-medium ${
              outOfStock ? 'text-brand-dark/40' : product.quantity <= 5 ? 'text-brand-gold' : 'text-green-700'
            }`}
          >
            {outOfStock
              ? 'Out of stock'
              : product.quantity <= 5
                ? `Only ${product.quantity} left in stock`
                : 'In stock'}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-md border border-brand-dark/15">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3 py-2 text-brand-dark/60 hover:text-brand-red"
                aria-label="Decrease quantity"
              >
                −
              </button>
              <span className="w-8 text-center text-sm">{qty}</span>
              <button
                onClick={() => setQty((q) => Math.min(99, q + 1))}
                className="px-3 py-2 text-brand-dark/60 hover:text-brand-red"
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
            <button
              onClick={handleAddToCart}
              disabled={outOfStock || !priced}
              className="order-last w-full rounded-md bg-brand-red py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:bg-brand-dark/20 sm:order-none sm:w-auto sm:flex-1"
            >
              {!priced
                ? 'Contact us for a price'
                : status === 'added'
                  ? 'Added to Cart ✓'
                  : outOfStock
                    ? 'Unavailable'
                    : 'Add to Cart'}
            </button>
            <button
              onClick={toggleWishlist}
              aria-label="Toggle wishlist"
              className={`rounded-md border p-3 transition-colors ${
                wishlisted
                  ? 'border-brand-red bg-brand-red/10 text-brand-red'
                  : 'border-brand-dark/15 text-brand-dark/50 hover:text-brand-red'
              }`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill={wishlisted ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z" />
              </svg>
            </button>
          </div>

          <button
            onClick={() => toggleCompare(product.id)}
            disabled={!comparing && isFull}
            className={`mt-3 w-full rounded-md border py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              comparing
                ? 'border-brand-red bg-brand-red/5 text-brand-red'
                : 'border-brand-dark/15 text-brand-dark/70 hover:border-brand-red hover:text-brand-red'
            }`}
          >
            {comparing ? 'Added to comparison ✓' : 'Compare this product'}
          </button>

          {outOfStock && <NotifyInStock productId={product.id} />}
        </div>
      </div>

      <section className="mt-10 sm:mt-14">
        <div className="-mx-4 flex gap-1 overflow-x-auto border-b border-brand-dark/10 px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                tab === t.key
                  ? 'border-brand-red text-brand-red'
                  : 'border-transparent text-brand-dark/55 hover:text-brand-dark'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="py-7">
          {tab === 'description' &&
            (product.description ? (
              <p className="max-w-3xl whitespace-pre-line text-sm leading-relaxed text-brand-dark/75">
                {product.description}
              </p>
            ) : (
              <p className="text-sm text-brand-dark/45">No description available for this title.</p>
            ))}

          {tab === 'specs' && <SpecTable product={product} />}

          {tab === 'reviews' && (
            <ReviewsPanel
              productId={product.id}
              onRatingChange={(average, count) =>
                setProduct((prev) => (prev ? { ...prev, rating_avg: average, rating_count: count } : prev))
              }
            />
          )}
        </div>
      </section>

      {related.length > 0 && (
        <div className="mt-4">
          <ProductCarousel
            title="You may also like"
            subtitle="More from this section"
            products={related}
            onQuickView={setQuickViewId}
            inset={false}
          />
        </div>
      )}

      <QuickView productId={quickViewId} open={quickViewId !== null} onClose={() => setQuickViewId(null)} />
    </div>
  )
}
