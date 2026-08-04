import { Link } from 'react-router-dom'
import { useState } from 'react'
import BookCover from './BookCover'
import Stars from './Stars'
import { PRICE_ON_REQUEST, formatJOD, hasPrice } from '../api'
import { useCart } from '../context/CartContext'
import { useCompare } from '../context/CompareContext'

export default function ProductListItem({ product, onQuickView }) {
  const { addToCart } = useCart()
  const { ids: compareIds, toggle: toggleCompare, isFull } = useCompare()
  const [added, setAdded] = useState(false)
  const priced = hasPrice(product)
  const onSale = priced && product.special_price != null && product.special_price < product.price
  const outOfStock = product.quantity <= 0
  const comparing = compareIds.includes(product.id)

  async function handleAdd() {
    if (outOfStock) return
    await addToCart(product.id, 1)
    setAdded(true)
    setTimeout(() => setAdded(false), 1500)
  }

  return (
    <div className="flex gap-4 rounded-lg border border-brand-dark/10 bg-white p-4 transition-shadow hover:shadow-md">
      <Link to={`/product/${product.id}`} className="h-36 w-24 shrink-0 overflow-hidden rounded border border-brand-dark/10 bg-white">
        <BookCover src={product.image_url} title={product.title} className="h-full w-full" />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <Link to={`/product/${product.id}`} className="font-heading text-base leading-snug text-brand-dark hover:text-brand-red">
          {product.title}
        </Link>
        {product.author && <p className="mt-0.5 text-sm text-brand-dark/50">by {product.author}</p>}
        {product.rating_count > 0 && (
          <div className="mt-1">
            <Stars value={product.rating_avg} count={product.rating_count} size={13} />
          </div>
        )}

        <p className={`mt-1 text-xs font-medium ${outOfStock ? 'text-brand-dark/40' : 'text-green-700'}`}>
          {outOfStock ? 'Out of stock' : 'In stock'}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
          <div className="flex items-baseline gap-2">
            {!priced ? (
              <span className="text-sm font-semibold text-brand-dark/60">{PRICE_ON_REQUEST}</span>
            ) : onSale ? (
              <>
                <span className="text-base font-semibold text-brand-red">{formatJOD(product.special_price)}</span>
                <span className="text-xs text-brand-dark/40 line-through">{formatJOD(product.price)}</span>
              </>
            ) : (
              <span className="text-base font-semibold text-brand-dark">{formatJOD(product.price)}</span>
            )}
          </div>

          <div className="ml-auto flex flex-wrap gap-2">
            {onQuickView && (
              <button
                onClick={() => onQuickView(product.id)}
                className="rounded-md border border-brand-dark/15 px-3 py-1.5 text-xs font-semibold text-brand-dark transition-colors hover:border-brand-red hover:text-brand-red"
              >
                Quick View
              </button>
            )}
            <button
              onClick={() => toggleCompare(product.id)}
              disabled={!comparing && isFull}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                comparing
                  ? 'border-brand-red bg-brand-red text-white'
                  : 'border-brand-dark/15 text-brand-dark hover:border-brand-red hover:text-brand-red'
              }`}
            >
              {comparing ? 'Comparing ✓' : 'Compare'}
            </button>
            <button
              onClick={handleAdd}
              disabled={outOfStock || !priced}
              className="rounded-md bg-brand-red px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:bg-brand-dark/20"
            >
              {!priced ? 'Enquire' : added ? 'Added ✓' : outOfStock ? 'Unavailable' : 'Add to Cart'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
