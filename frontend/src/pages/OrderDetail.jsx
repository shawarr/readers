import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, formatJOD } from '../api'

export default function OrderDetail() {
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    api.order(id).then(setOrder).catch(() => setNotFound(true))
  }, [id])

  if (notFound) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-24 text-center">
        <h1 className="font-heading text-2xl text-brand-dark">Order not found</h1>
        <p className="mt-2 text-sm text-brand-dark/50">
          This order isn&rsquo;t linked to your browser or account.
        </p>
        <Link to="/account" className="mt-4 inline-block text-brand-red hover:underline">Back to my account</Link>
      </div>
    )
  }

  if (!order) {
    return <div className="mx-auto max-w-3xl px-6 py-24 text-center text-brand-dark/40">Loading…</div>
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <nav className="mb-4 text-xs text-brand-dark/50">
        <Link to="/account" className="hover:text-brand-red">My Account</Link>
        {' / '}
        <span>Order #{order.id}</span>
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl text-brand-dark">Order #{order.id}</h1>
          <p className="mt-1 text-sm text-brand-dark/50">
            Placed{' '}
            {new Date(order.created_at).toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-brand-dark/10 bg-white p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-brand-dark/50">Delivery to</h2>
          <p className="mt-2 text-sm leading-relaxed text-brand-dark/80">
            {order.first_name} {order.last_name}
            <br />
            {order.address_1}
            <br />
            {[order.city, order.country].filter(Boolean).join(', ')}
            {order.telephone && (
              <>
                <br />
                {order.telephone}
              </>
            )}
            {order.email && (
              <>
                <br />
                {order.email}
              </>
            )}
          </p>
        </div>
        <div className="rounded-lg border border-brand-dark/10 bg-white p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-brand-dark/50">Shipping &amp; payment</h2>
          <p className="mt-2 text-sm leading-relaxed text-brand-dark/80">
            {order.shipping_method || '-'}
            <br />
            {order.payment_method || '-'}
          </p>
          <span className="mt-3 inline-block rounded-full bg-green-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-green-700">
            {order.status}
          </span>
        </div>
      </div>

      {(order.special_requests || order.comment) && (
        <div className="mt-4 space-y-3">
          {order.special_requests && (
            <div className="rounded-lg border border-brand-gold/40 bg-brand-gold/10 p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-brand-dark/60">
                Your special requests
              </h2>
              <p className="mt-1.5 whitespace-pre-line text-sm text-brand-dark/85">{order.special_requests}</p>
            </div>
          )}
          {order.comment && (
            <div className="rounded-lg border border-brand-dark/10 bg-white p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-brand-dark/50">
                Delivery notes
              </h2>
              <p className="mt-1.5 whitespace-pre-line text-sm text-brand-dark/75">{order.comment}</p>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 rounded-lg border border-brand-dark/10 bg-white p-5">
        <h2 className="font-heading text-lg text-brand-dark">Items</h2>
        <ul className="mt-3 divide-y divide-brand-dark/10">
          {order.items.map((item, i) => (
            <li key={i} className="flex items-center justify-between gap-4 py-3 text-sm">
              <span className="text-brand-dark/80">
                {item.product_id ? (
                  <Link to={`/product/${item.product_id}`} className="hover:text-brand-red">{item.title}</Link>
                ) : (
                  item.title
                )}
                <span className="text-brand-dark/45"> × {item.qty}</span>
              </span>
              <span className="shrink-0 font-medium text-brand-dark">{formatJOD(item.price * item.qty)}</span>
            </li>
          ))}
        </ul>

        <dl className="mt-4 space-y-1.5 border-t border-brand-dark/10 pt-4 text-sm">
          <div className="flex justify-between text-brand-dark/70">
            <dt>Subtotal</dt>
            <dd>{formatJOD(order.subtotal)}</dd>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-brand-red">
              <dt>Discount</dt>
              <dd>−{formatJOD(order.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between text-brand-dark/70">
            <dt>Shipping</dt>
            <dd>{order.shipping_cost > 0 ? formatJOD(order.shipping_cost) : 'Free'}</dd>
          </div>
          <div className="flex justify-between border-t border-brand-dark/10 pt-2 font-heading text-lg text-brand-dark">
            <dt>Total</dt>
            <dd>{formatJOD(order.total)}</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
