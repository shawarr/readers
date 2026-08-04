import { Link } from 'react-router-dom'
import { useState } from 'react'
import BookCover from './BookCover'
import Stars from './Stars'
import { PRICE_ON_REQUEST, formatJOD, hasPrice } from '../api'
import { useCart } from '../context/CartContext'
import { useCompare } from '../context/CompareContext'

function stockBadge(qty) {
  if (qty <= 0) return { label: 'Out of Stock', className: 'bg-brand-dark/10 text-brand-dark/60' }
  if (qty <= 5) return { label: 'Low Stock', className: 'bg-brand-gold/20 text-brand-gold' }
  return null
}

export default function ProductCard({ product, wishlisted, onToggleWishlist, onQuickView }) {
  const { addToCart } = useCart()
  const { ids: compareIds, toggle: toggleCompare, isFull } = useCompare()
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)
  const badge = stockBadge(product.quantity)
  const priced = hasPrice(product)
  const onSale = priced && product.special_price != null && product.special_price < product.price
  const showWishlistButton = typeof onToggleWishlist === 'function'
  const comparing = compareIds.includes(product.id)

  async function handleAdd(e) {
    e.preventDefault()
    e.stopPropagation()
    if (product.quantity <= 0) return
    setAdding(true)
    try {
      await addToCart(product.id, 1)
      setAdded(true)
      setTimeout(() => setAdded(false), 1500)
    } finally {
      setAdding(false)
    }
  }

  function handleWishlistToggle(e) {
    e.preventDefault()
    e.stopPropagation()
    onToggleWishlist(product)
  }

  function handleQuickView(e) {
    e.preventDefault()
    e.stopPropagation()
    onQuickView(product.id)
  }

  function handleCompare(e) {
    e.preventDefault()
    e.stopPropagation()
    toggleCompare(product.id)
  }

  return (
    <Link
      to={`/product/${product.id}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-brand-dark/10 bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-brand-dark/10"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-white">
        <BookCover
          src={product.image_url}
          title={product.title}
          className="h-full w-full transition-transform duration-500 group-hover:scale-105"
        />
        {onSale && (
          <span className="absolute left-2 top-2 rounded-full bg-brand-red px-2 py-0.5 text-[11px] font-semibold text-white shadow">
            Sale
          </span>
        )}
        {(badge || showWishlistButton) && (
          <div className="absolute right-2 top-2 flex flex-col items-end gap-1">
            {badge && (
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}>
                {badge.label}
              </span>
            )}
            {showWishlistButton && (
              <button
                onClick={handleWishlistToggle}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                className={`flex h-7 w-7 items-center justify-center rounded-full shadow-sm transition-colors ${
                  wishlisted
                    ? 'bg-brand-red text-white hover:bg-brand-red-dark'
                    : 'bg-white/95 text-brand-dark/40 hover:text-brand-red'
                }`}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill={wishlisted ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                  <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z" />
                </svg>
              </button>
            )}
          </div>
        )}

        {/* Hover overlay is desktop-only: touch devices never fire hover, so these
            controls would be permanently unreachable on a phone. */}
        <div className="absolute inset-x-2 bottom-2 hidden translate-y-12 flex-col gap-1.5 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 md:flex">
          <button
            onClick={handleAdd}
            disabled={product.quantity <= 0 || adding || !priced}
            className="rounded-md bg-brand-dark py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-slate disabled:cursor-not-allowed disabled:bg-brand-dark/40"
          >
            {!priced ? 'Enquire' : added ? 'Added ✓' : product.quantity <= 0 ? 'Unavailable' : 'Add to Cart'}
          </button>
          <div className="flex gap-1.5">
            {onQuickView && (
              <button
                onClick={handleQuickView}
                className="flex-1 rounded-md bg-white/95 py-1.5 text-[11px] font-semibold text-brand-dark shadow-sm transition-colors hover:text-brand-red"
              >
                Quick View
              </button>
            )}
            <button
              onClick={handleCompare}
              disabled={!comparing && isFull}
              title={!comparing && isFull ? 'Compare list is full (4 max)' : undefined}
              className={`flex-1 rounded-md py-1.5 text-[11px] font-semibold shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                comparing ? 'bg-brand-red text-white' : 'bg-white/95 text-brand-dark hover:text-brand-red'
              }`}
            >
              {comparing ? 'Comparing ✓' : 'Compare'}
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1 p-2.5 sm:p-3">
        <h3 className="font-heading text-[13px] leading-snug text-brand-dark line-clamp-2 sm:text-sm">
          {product.title}
        </h3>
        {product.author && <p className="text-xs text-brand-dark/50 line-clamp-1">{product.author}</p>}
        {product.rating_count > 0 && (
          <Stars value={product.rating_avg} count={product.rating_count} size={12} />
        )}
        <div className="mt-auto flex items-baseline gap-2 pt-1">
          {!priced ? (
            <span className="text-xs font-semibold text-brand-dark/60">{PRICE_ON_REQUEST}</span>
          ) : onSale ? (
            <>
              <span className="text-sm font-semibold text-brand-red">{formatJOD(product.special_price)}</span>
              <span className="text-xs text-brand-dark/40 line-through">{formatJOD(product.price)}</span>
            </>
          ) : (
            <span className="text-sm font-semibold text-brand-dark">{formatJOD(product.price)}</span>
          )}
        </div>

        {/* Touch equivalent of the hover overlay. Quick View and Compare stay on
            desktop; on a phone, tapping the card to open the product page is faster. */}
        {priced ? (
          <button
            onClick={handleAdd}
            disabled={product.quantity <= 0 || adding}
            className="mt-2 w-full rounded-md bg-brand-dark py-2 text-xs font-semibold text-white transition-colors active:bg-brand-slate disabled:bg-brand-dark/30 md:hidden"
          >
            {added ? 'Added ✓' : product.quantity <= 0 ? 'Unavailable' : 'Add to Cart'}
          </button>
        ) : (
          <span className="mt-2 block w-full rounded-md border border-brand-dark/15 py-2 text-center text-xs font-semibold text-brand-dark/60 md:hidden">
            Enquire
          </span>
        )}
      </div>
    </Link>
  )
}
