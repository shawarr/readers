import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useCart } from '../context/CartContext'
import ProductCard from '../components/ProductCard'

export default function Wishlist() {
  const { addToCart } = useCart()
  const [items, setItems] = useState(null)
  const [removingIds, setRemovingIds] = useState(() => new Set())
  const [movingIds, setMovingIds] = useState(() => new Set())
  const [bulkMoving, setBulkMoving] = useState(false)

  useEffect(() => {
    api.wishlist().then((data) => setItems(data.items))
  }, [])

  function startRemove(id) {
    setRemovingIds((prev) => new Set(prev).add(id))
    const timeout = setTimeout(() => {
      setItems((prev) => (prev ? prev.filter((p) => p.id !== id) : prev))
      setRemovingIds((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }, 300)

    api.removeWishlist(id).catch(() => {
      // Removal failed server-side, so cancel the fade-out and restore the card.
      clearTimeout(timeout)
      setRemovingIds((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    })
  }

  async function moveToCart(product) {
    setMovingIds((prev) => new Set(prev).add(product.id))
    try {
      await addToCart(product.id, 1)
      startRemove(product.id)
    } finally {
      setMovingIds((prev) => {
        const next = new Set(prev)
        next.delete(product.id)
        return next
      })
    }
  }

  async function moveAllToCart() {
    const inStockItems = items.filter((p) => p.quantity > 0 && !removingIds.has(p.id))
    if (inStockItems.length === 0) return
    setBulkMoving(true)
    try {
      for (const p of inStockItems) {
        await addToCart(p.id, 1)
      }
      inStockItems.forEach((p) => startRemove(p.id))
    } finally {
      setBulkMoving(false)
    }
  }

  if (items === null) {
    return <div className="mx-auto max-w-6xl px-6 py-24 text-center text-brand-dark/40">Loading…</div>
  }

  const inStockCount = items.filter((p) => p.quantity > 0).length

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
        <div>
          <h1 className="font-heading text-2xl text-brand-dark">Your Wishlist</h1>
          {items.length > 0 && (
            <p className="mt-1 text-sm text-brand-dark/50">
              {items.length} saved item{items.length === 1 ? '' : 's'}
            </p>
          )}
        </div>
        {inStockCount > 1 && (
          <button
            onClick={moveAllToCart}
            disabled={bulkMoving}
            className="rounded-md bg-brand-dark px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {bulkMoving ? 'Moving…' : `Move all to cart (${inStockCount})`}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyWishlist />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {items.map((p) => (
            <div
              key={p.id}
              className={`flex flex-col transition-all duration-300 ease-out ${
                removingIds.has(p.id) ? 'pointer-events-none scale-95 opacity-0' : 'scale-100 opacity-100'
              }`}
            >
              <ProductCard product={p} wishlisted onToggleWishlist={() => startRemove(p.id)} />
              {p.quantity > 0 && (
                <button
                  onClick={() => moveToCart(p)}
                  disabled={movingIds.has(p.id)}
                  className="mt-2 rounded-md border border-brand-dark/15 py-2 text-xs font-semibold text-brand-dark transition-colors hover:border-brand-red hover:text-brand-red disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {movingIds.has(p.id) ? 'Adding…' : 'Move to Cart'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function EmptyWishlist() {
  return (
    <div className="flex flex-col items-center rounded-lg border border-brand-dark/10 bg-white px-6 py-20 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-cream text-brand-red">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z" />
        </svg>
      </div>
      <h2 className="font-heading mt-5 text-xl text-brand-dark">Your wishlist is empty</h2>
      <p className="mt-2 max-w-sm text-sm text-brand-dark/50">
        Save books you love for later by tapping the heart icon on any title, and they&rsquo;ll show up here.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-md bg-brand-red px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark"
      >
        Browse Books
      </Link>
    </div>
  )
}
