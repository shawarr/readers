import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, formatJOD } from '../api'
import { useCart } from '../context/CartContext'
import BookCover from './BookCover'
import Modal from './Modal'
import Stars from './Stars'

export default function QuickView({ productId, open, onClose }) {
  const { addToCart } = useCart()
  const [product, setProduct] = useState(null)
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    if (!open || !productId) return
    setProduct(null)
    setQty(1)
    setAdded(false)
    let cancelled = false
    api.product(productId).then((p) => {
      if (!cancelled) setProduct(p)
    })
    return () => {
      cancelled = true
    }
  }, [open, productId])

  async function handleAdd() {
    await addToCart(product.id, qty)
    setAdded(true)
    setTimeout(() => setAdded(false), 1600)
  }

  const onSale = product && product.special_price != null && product.special_price < product.price
  const outOfStock = product && product.quantity <= 0

  return (
    <Modal open={open} onClose={onClose} labelledBy="quickview-title" className="max-w-3xl">
      <div className="relative">
        <button
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-brand-dark/50 shadow-sm transition-colors hover:text-brand-red"
        >
          ✕
        </button>

        {!product ? (
          <div className="p-16 text-center text-brand-dark/40">Loading…</div>
        ) : (
          <div className="grid gap-6 p-5 sm:p-7 md:grid-cols-[minmax(0,240px)_1fr]">
            <div className="mx-auto aspect-[3/4] w-40 overflow-hidden rounded-lg border border-brand-dark/10 bg-white md:mx-0 md:w-full">
              <BookCover src={product.image_url} title={product.title} className="h-full w-full" />
            </div>

            <div className="min-w-0">
              <h2 id="quickview-title" className="font-heading text-xl leading-tight text-brand-dark">
                {product.title}
              </h2>
              {product.author && <p className="mt-1 text-sm text-brand-dark/60">by {product.author}</p>}

              <div className="mt-2">
                <Stars value={product.rating_avg} count={product.rating_count} />
              </div>

              <div className="mt-3 flex items-baseline gap-3">
                {onSale ? (
                  <>
                    <span className="text-xl font-bold text-brand-red">{formatJOD(product.special_price)}</span>
                    <span className="text-sm text-brand-dark/40 line-through">{formatJOD(product.price)}</span>
                  </>
                ) : (
                  <span className="text-xl font-bold text-brand-dark">{formatJOD(product.price)}</span>
                )}
              </div>

              <p
                className={`mt-2 text-sm font-medium ${
                  outOfStock ? 'text-brand-dark/40' : product.quantity <= 5 ? 'text-brand-gold' : 'text-green-700'
                }`}
              >
                {outOfStock ? 'Out of stock' : product.quantity <= 5 ? `Only ${product.quantity} left` : 'In stock'}
              </p>

              {product.description && (
                <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-brand-dark/70">
                  {product.description}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-3">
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
                  onClick={handleAdd}
                  disabled={outOfStock}
                  className="flex-1 rounded-md bg-brand-red px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:bg-brand-dark/20"
                >
                  {added ? 'Added to Cart ✓' : outOfStock ? 'Unavailable' : 'Add to Cart'}
                </button>
              </div>

              <Link
                to={`/product/${product.id}`}
                onClick={onClose}
                className="mt-4 inline-block text-sm font-semibold text-brand-red hover:underline"
              >
                View full details →
              </Link>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
