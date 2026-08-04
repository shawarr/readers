import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useCart } from '../context/CartContext'
import { formatJOD } from '../api'
import BookCover from '../components/BookCover'

const REMOVE_DURATION = 300

function QtyStepper({ qty, onChange }) {
  const [pulseKey, setPulseKey] = useState(0)

  function step(delta) {
    onChange(Math.max(1, qty + delta))
    setPulseKey((k) => k + 1)
  }

  return (
    <div className="flex items-center rounded-md border border-brand-dark/15">
      <button
        onClick={() => step(-1)}
        aria-label="Decrease quantity"
        className="px-2.5 py-1.5 text-brand-dark/60 transition-transform duration-150 hover:text-brand-red active:scale-90"
      >
        −
      </button>
      <span key={pulseKey} className="w-6 text-center text-sm text-brand-dark animate-qty-pulse">
        {qty}
      </span>
      <button
        onClick={() => step(1)}
        aria-label="Increase quantity"
        className="px-2.5 py-1.5 text-brand-dark/60 transition-transform duration-150 hover:text-brand-red active:scale-90"
      >
        +
      </button>
    </div>
  )
}

function EmptyCart() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-24 text-center">
      <div className="mx-auto mb-6 flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-brand-slate to-brand-dark shadow-lg shadow-brand-dark/20">
        <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 3h2l2.4 12.2a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 2-1.6L21 8H6" />
          <circle cx="9.5" cy="20.5" r="1.3" fill="white" stroke="none" />
          <circle cx="17.5" cy="20.5" r="1.3" fill="white" stroke="none" />
        </svg>
      </div>
      <h1 className="font-heading text-2xl text-brand-dark">Your cart is waiting to be filled</h1>
      <p className="mx-auto mt-2 max-w-sm text-sm text-brand-dark/50">
        Browse the shelves and add a few good reads and they&rsquo;ll turn up here, ready for checkout.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-md bg-brand-red px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark"
      >
        Continue Shopping
      </Link>
    </div>
  )
}

export default function Cart() {
  const { cart, updateQty, removeItem } = useCart()
  const navigate = useNavigate()
  const [removingIds, setRemovingIds] = useState(() => new Set())

  function handleRemove(productId) {
    setRemovingIds((prev) => new Set(prev).add(productId))
    setTimeout(async () => {
      try {
        await removeItem(productId)
      } finally {
        setRemovingIds((prev) => {
          const next = new Set(prev)
          next.delete(productId)
          return next
        })
      }
    }, REMOVE_DURATION)
  }

  if (cart.items.length === 0) {
    return <EmptyCart />
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <h1 className="font-heading mb-5 text-xl text-brand-dark sm:mb-6 sm:text-2xl">Your Cart</h1>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 lg:items-start">
        <div className="divide-y divide-brand-dark/10 overflow-hidden rounded-lg border border-brand-dark/10 bg-white lg:col-span-2">
          {cart.items.map((item, idx) => {
            const removing = removingIds.has(item.product_id)
            return (
              <div
                key={item.product_id}
                className="cart-item-collapse"
                style={{ gridTemplateRows: removing ? '0fr' : '1fr', opacity: removing ? 0 : 1 }}
              >
                <div className="overflow-hidden">
                  <div className="animate-fade-in-up flex items-start gap-3 p-3 sm:items-center sm:gap-4 sm:p-4" style={{ animationDelay: `${idx * 40}ms` }}>
                    <Link to={`/product/${item.product_id}`} className="h-20 w-16 shrink-0 overflow-hidden rounded border border-brand-dark/10 bg-white">
                      <BookCover src={item.image_url} title={item.title} className="h-full w-full" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start gap-2">
                        <Link to={`/product/${item.product_id}`} className="font-heading text-sm text-brand-dark hover:text-brand-red line-clamp-2">
                          {item.title}
                        </Link>
                        <button
                          onClick={() => handleRemove(item.product_id)}
                          className="ml-auto shrink-0 text-brand-dark/30 transition-colors hover:text-brand-red sm:hidden"
                          aria-label="Remove item"
                        >
                          ✕
                        </button>
                      </div>
                      <p className="mt-1 text-xs text-brand-dark/50">{formatJOD(item.price)} each</p>
                      <div className="mt-2.5 flex items-center gap-3 sm:hidden">
                        <QtyStepper qty={item.qty} onChange={(q) => updateQty(item.product_id, q)} />
                        <span className="ml-auto text-sm font-semibold text-brand-dark">{formatJOD(item.line_total)}</span>
                      </div>
                    </div>
                    <div className="hidden sm:block">
                      <QtyStepper qty={item.qty} onChange={(q) => updateQty(item.product_id, q)} />
                    </div>
                    <span className="hidden w-20 text-right text-sm font-semibold text-brand-dark sm:block">{formatJOD(item.line_total)}</span>
                    <button
                      onClick={() => handleRemove(item.product_id)}
                      className="hidden text-brand-dark/30 transition-colors hover:text-brand-red sm:block"
                      aria-label="Remove item"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <div className="rounded-lg border border-brand-dark/10 bg-white p-5 lg:sticky lg:top-24">
          <h2 className="font-heading text-lg text-brand-dark">Order Summary</h2>
          <div className="mt-4 flex justify-between text-sm text-brand-dark/70">
            <span>Subtotal</span>
            <span>{formatJOD(cart.subtotal)}</span>
          </div>
          <p className="mt-1 text-xs text-brand-dark/40">Shipping &amp; taxes calculated at checkout.</p>
          <div className="mt-4 flex justify-between border-t border-brand-dark/10 pt-4 font-heading text-lg text-brand-dark">
            <span>Total</span>
            <span>{formatJOD(cart.subtotal)}</span>
          </div>
          <button
            onClick={() => navigate('/checkout')}
            className="mt-5 w-full rounded-md bg-brand-red py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark"
          >
            Proceed to Checkout
          </button>
          <Link to="/" className="mt-3 block text-center text-xs text-brand-dark/50 hover:text-brand-red">
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  )
}
