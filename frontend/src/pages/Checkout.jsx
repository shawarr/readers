import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { api, formatJOD } from '../api'
import BookCover from '../components/BookCover'

function SuccessCheckmark() {
  return (
    <div className="relative mx-auto mb-6 flex h-20 w-20 items-center justify-center">
      <span className="animate-check-ring absolute inset-0 rounded-full border-2 border-green-600/40" />
      <div className="animate-check-pop flex h-20 w-20 items-center justify-center rounded-full bg-green-50">
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <circle cx="20" cy="20" r="17" stroke="#15803d" strokeWidth="2.5" strokeDasharray="107" strokeDashoffset="107" className="animate-check-circle" />
          <path d="M12 20.5l5.5 5.5L28.5 14" stroke="#15803d" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="26" strokeDashoffset="26" className="animate-check-mark" />
        </svg>
      </div>
    </div>
  )
}

function Field({ label, required, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-dark/50">
        {label}
        {required && <span className="text-brand-red"> *</span>}
      </span>
      {children}
    </label>
  )
}

const inputClass =
  'w-full rounded-md border border-brand-dark/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-red'

const EMPTY_FORM = {
  email: '',
  telephone: '',
  first_name: '',
  last_name: '',
  address_1: '',
  address_2: '',
  city: 'Amman',
  area: '',
  postcode: '',
  country: 'Jordan',
  shipping_method: 'amman',
  payment_method: 'cod',
  comment: '',
  special_requests: '',
  newsletter: false,
}

export default function Checkout() {
  const { cart, refresh } = useCart()
  const [form, setForm] = useState(EMPTY_FORM)
  const [shippingMethods, setShippingMethods] = useState([])
  const [paymentMethods, setPaymentMethods] = useState([])
  const [addresses, setAddresses] = useState([])
  const [totals, setTotals] = useState(null)

  const [couponInput, setCouponInput] = useState('')
  const [couponCode, setCouponCode] = useState(null)
  const [couponError, setCouponError] = useState('')

  const [order, setOrder] = useState(null)
  // Collapsed on phones so the form starts at the top of the screen.
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [placing, setPlacing] = useState(false)
  const [error, setError] = useState('')

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }))

  useEffect(() => {
    api.shippingMethods().then(setShippingMethods).catch(() => setShippingMethods([]))
    api.paymentMethods().then(setPaymentMethods).catch(() => setPaymentMethods([]))

    // Pre-fill from the signed-in customer's saved details where we can.
    api
      .me()
      .then((user) => {
        const [first, ...rest] = (user.name || '').split(' ')
        set({ email: user.email, telephone: user.telephone || '', first_name: first || '', last_name: rest.join(' ') })
        return api.addresses()
      })
      .then((rows) => {
        if (!rows?.length) return
        setAddresses(rows)
        const preferred = rows.find((a) => a.is_default) || rows[0]
        applyAddress(preferred)
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function applyAddress(a) {
    set({
      first_name: a.first_name,
      last_name: a.last_name,
      telephone: a.telephone || '',
      address_1: a.address_1,
      address_2: a.address_2 || '',
      city: a.city,
      area: a.area || '',
      postcode: a.postcode || '',
      country: a.country || 'Jordan',
    })
  }

  const recalcTotals = useCallback(async () => {
    if (cart.items.length === 0) {
      setTotals(null)
      return
    }
    try {
      const res = await api.totals({
        shipping_method: form.shipping_method,
        coupon_code: couponCode,
      })
      setTotals(res)
    } catch {
      setTotals(null)
    }
  }, [cart.items.length, form.shipping_method, couponCode])

  useEffect(() => {
    recalcTotals()
  }, [recalcTotals])

  async function applyCoupon(e) {
    e.preventDefault()
    setCouponError('')
    try {
      const res = await api.validateCoupon(couponInput.trim())
      setCouponCode(res.code)
      setCouponInput('')
    } catch (err) {
      setCouponError(err.message)
      setCouponCode(null)
    }
  }

  async function placeOrder(e) {
    e.preventDefault()
    setPlacing(true)
    setError('')
    try {
      const result = await api.checkout({ ...form, coupon_code: couponCode })
      setOrder(result)
      refresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setPlacing(false)
    }
  }

  if (order) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <SuccessCheckmark />
        <h1 className="font-heading text-2xl text-brand-dark">Order Placed</h1>
        <p className="mt-2 text-sm text-brand-dark/60">
          Order #{order.id} · {formatJOD(order.total)} · {order.items.length} item
          {order.items.length === 1 ? '' : 's'}
        </p>
        <p className="mt-1 text-sm text-brand-dark/60">
          {order.shipping_method} · {order.payment_method}
        </p>

        <div className="mx-auto mt-6 max-w-sm rounded-lg border border-brand-dark/10 bg-white p-4 text-left">
          <ul className="divide-y divide-brand-dark/10 text-sm">
            {order.items.map((it, i) => (
              <li key={i} className="flex justify-between gap-3 py-2">
                <span className="text-brand-dark/70">{it.title} × {it.qty}</span>
                <span className="shrink-0 font-medium text-brand-dark">{formatJOD(it.price * it.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t border-brand-dark/10 pt-3 text-sm">
            <div className="flex justify-between text-brand-dark/60">
              <dt>Subtotal</dt>
              <dd>{formatJOD(order.subtotal)}</dd>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-brand-red">
                <dt>Discount</dt>
                <dd>−{formatJOD(order.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between text-brand-dark/60">
              <dt>Shipping</dt>
              <dd>{order.shipping_cost > 0 ? formatJOD(order.shipping_cost) : 'Free'}</dd>
            </div>
            <div className="flex justify-between border-t border-brand-dark/10 pt-2 font-semibold text-brand-dark">
              <dt>Total</dt>
              <dd>{formatJOD(order.total)}</dd>
            </div>
          </dl>
        </div>

        <p className="mx-auto mt-4 max-w-sm rounded-md bg-brand-gold/10 p-3 text-xs text-brand-dark/60">
          No payment is taken online. You settle with the courier or at the shop.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/account" className="rounded-md border border-brand-dark/15 px-6 py-3 text-sm font-semibold text-brand-dark transition-colors hover:bg-brand-cream">
            View My Orders
          </Link>
          <Link to="/" className="rounded-md bg-brand-red px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark">
            Continue Shopping
          </Link>
        </div>
      </div>
    )
  }

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-24 text-center">
        <h1 className="font-heading text-2xl text-brand-dark">Nothing to check out</h1>
        <Link to="/" className="mt-4 inline-block text-brand-red hover:underline">Back to home</Link>
      </div>
    )
  }

  return (
    <form onSubmit={placeOrder} className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <h1 className="font-heading mb-5 text-xl text-brand-dark sm:mb-6 sm:text-2xl">Checkout</h1>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1fr_360px] lg:items-start lg:gap-8">
        <div className="space-y-6">
          {addresses.length > 0 && (
            <section className="rounded-lg border border-brand-dark/10 bg-white p-5">
              <h2 className="font-heading text-lg text-brand-dark">Saved addresses</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {addresses.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => applyAddress(a)}
                    className="rounded-md border border-brand-dark/15 p-3 text-left text-sm transition-colors hover:border-brand-red"
                  >
                    <span className="font-semibold text-brand-dark">
                      {a.first_name} {a.last_name}
                    </span>
                    <span className="mt-0.5 block text-xs text-brand-dark/55">
                      {a.address_1}, {a.city}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-lg border border-brand-dark/10 bg-white p-5">
            <h2 className="font-heading text-lg text-brand-dark">1. Contact &amp; delivery</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="First name" required>
                <input required value={form.first_name} onChange={(e) => set({ first_name: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Last name" required>
                <input required value={form.last_name} onChange={(e) => set({ last_name: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Email" required>
                <input type="email" required value={form.email} onChange={(e) => set({ email: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Telephone" required>
                <input required minLength={6} value={form.telephone} onChange={(e) => set({ telephone: e.target.value })} placeholder="07XXXXXXXX" className={inputClass} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Address" required>
                  <input required value={form.address_1} onChange={(e) => set({ address_1: e.target.value })} placeholder="Street, building" className={inputClass} />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Apartment, floor (optional)">
                  <input value={form.address_2} onChange={(e) => set({ address_2: e.target.value })} className={inputClass} />
                </Field>
              </div>
              <Field label="City" required>
                <input required value={form.city} onChange={(e) => set({ city: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Area (optional)">
                <input value={form.area} onChange={(e) => set({ area: e.target.value })} placeholder="e.g. 7th Circle" className={inputClass} />
              </Field>
            </div>
          </section>

          <section className="rounded-lg border border-brand-dark/10 bg-white p-5">
            <h2 className="font-heading text-lg text-brand-dark">2. Delivery method</h2>
            <div className="mt-3 space-y-2">
              {shippingMethods.map((m) => (
                <label
                  key={m.code}
                  className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ${
                    form.shipping_method === m.code ? 'border-brand-red bg-brand-red/5' : 'border-brand-dark/15 hover:border-brand-dark/30'
                  }`}
                >
                  <input
                    type="radio"
                    name="shipping"
                    checked={form.shipping_method === m.code}
                    onChange={() => set({ shipping_method: m.code })}
                    className="mt-1 accent-brand-red"
                  />
                  <span className="flex-1">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-brand-dark">{m.name}</span>
                      <span className="text-sm font-semibold text-brand-dark">
                        {m.cost > 0 ? formatJOD(m.cost) : 'Free'}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-xs text-brand-dark/55">{m.description}</span>
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-brand-dark/10 bg-white p-5">
            <h2 className="font-heading text-lg text-brand-dark">3. Payment method</h2>
            <div className="mt-3 space-y-2">
              {paymentMethods.map((m) => (
                <label
                  key={m.code}
                  className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ${
                    form.payment_method === m.code ? 'border-brand-red bg-brand-red/5' : 'border-brand-dark/15 hover:border-brand-dark/30'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={form.payment_method === m.code}
                    onChange={() => set({ payment_method: m.code })}
                    className="mt-1 accent-brand-red"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-brand-dark">{m.name}</span>
                    <span className="mt-0.5 block text-xs text-brand-dark/55">{m.description}</span>
                  </span>
                </label>
              ))}
            </div>

            <div className="mt-4 space-y-4">
              <Field label="Special requests (optional)">
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={form.special_requests}
                  onChange={(e) => set({ special_requests: e.target.value })}
                  placeholder="Gift wrapping, a dedication, a particular edition, hold it for someone to collect…"
                  className={`${inputClass} resize-y`}
                />
                <span className="mt-1 block text-xs text-brand-dark/45">
                  Anything you&rsquo;d like our booksellers to do with this order. We&rsquo;ll read every one
                  and call you if we have a question.
                </span>
              </Field>

              <Field label="Delivery notes (optional)">
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={form.comment}
                  onChange={(e) => set({ comment: e.target.value })}
                  placeholder="Building entrance, floor, best time to call…"
                  className={`${inputClass} resize-y`}
                />
              </Field>
            </div>

            <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-brand-dark/70">
              <input
                type="checkbox"
                checked={form.newsletter}
                onChange={(e) => set({ newsletter: e.target.checked })}
                className="accent-brand-red"
              />
              Email me about new titles and offers
            </label>
          </section>
        </div>

        <aside className="order-first rounded-lg border border-brand-dark/10 bg-white lg:order-none lg:sticky lg:top-24">
          <button
            type="button"
            onClick={() => setSummaryOpen((v) => !v)}
            aria-expanded={summaryOpen}
            className="flex w-full items-center gap-3 p-4 text-left lg:hidden"
          >
            <span className="font-heading text-base text-brand-dark">Order Summary</span>
            <span className="text-sm text-brand-dark/50">
              ({cart.items.length} item{cart.items.length === 1 ? '' : 's'})
            </span>
            <span className="ml-auto font-heading text-base text-brand-dark">
              {formatJOD(totals?.total ?? cart.subtotal)}
            </span>
            <span className={`text-brand-dark/40 transition-transform ${summaryOpen ? 'rotate-180' : ''}`}>
              ▾
            </span>
          </button>

          <div className={`px-5 pb-5 lg:block lg:pt-5 ${summaryOpen ? 'block' : 'hidden'}`}>
          <h2 className="font-heading hidden text-lg text-brand-dark lg:block">Order Summary</h2>

          <ul className="mt-4 divide-y divide-brand-dark/10">
            {cart.items.map((item) => (
              <li key={item.product_id} className="flex items-center gap-3 py-3">
                <div className="h-14 w-10 shrink-0 overflow-hidden rounded border border-brand-dark/10 bg-white">
                  <BookCover src={item.image_url} title={item.title} className="h-full w-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-brand-dark line-clamp-2">{item.title}</p>
                  <p className="text-xs text-brand-dark/50">{formatJOD(item.price)} × {item.qty}</p>
                </div>
                <span className="text-xs font-semibold text-brand-dark">{formatJOD(item.line_total)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 space-y-3 border-t border-brand-dark/10 pt-4">
            {couponCode ? (
              <div className="flex items-center justify-between rounded-md bg-green-50 px-3 py-2 text-sm">
                <span className="font-medium text-green-800">Coupon {couponCode}</span>
                <button type="button" onClick={() => setCouponCode(null)} className="text-xs text-green-800/60 hover:text-green-900">
                  Remove
                </button>
              </div>
            ) : (
              <div>
                <div className="flex gap-2">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Coupon code"
                    className="min-w-0 flex-1 rounded-md border border-brand-dark/15 px-3 py-2 text-sm outline-none focus:border-brand-red"
                  />
                  <button type="button" onClick={applyCoupon} className="rounded-md border border-brand-dark/15 px-3 py-2 text-xs font-semibold text-brand-dark transition-colors hover:border-brand-red hover:text-brand-red">
                    Apply
                  </button>
                </div>
                {couponError && <p className="mt-1 text-xs text-brand-red">{couponError}</p>}
              </div>
            )}

          </div>

          <dl className="mt-4 space-y-1.5 border-t border-brand-dark/10 pt-4 text-sm">
            <div className="flex justify-between text-brand-dark/70">
              <dt>Subtotal</dt>
              <dd>{formatJOD(totals?.subtotal ?? cart.subtotal)}</dd>
            </div>
            {totals?.discount > 0 && (
              <div className="flex justify-between text-brand-red">
                <dt>Discount</dt>
                <dd>−{formatJOD(totals.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between text-brand-dark/70">
              <dt>Shipping</dt>
              <dd>{totals ? (totals.shipping_cost > 0 ? formatJOD(totals.shipping_cost) : 'Free') : '-'}</dd>
            </div>
            <div className="flex justify-between border-t border-brand-dark/10 pt-3 font-heading text-lg text-brand-dark">
              <dt>Total</dt>
              <dd>{formatJOD(totals?.total ?? cart.subtotal)}</dd>
            </div>
          </dl>

          {error && <p className="mt-3 text-sm text-brand-red">{error}</p>}

          <button
            type="submit"
            disabled={placing}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-md bg-brand-red py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {placing && (
              <svg className="h-4 w-4 animate-spin text-white" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            )}
            {placing ? 'Placing order…' : 'Place Order'}
          </button>

          <p className="mt-3 text-center text-xs text-brand-dark/40">
            No payment is taken online.
          </p>
          </div>
        </aside>
      </div>
    </form>
  )
}
