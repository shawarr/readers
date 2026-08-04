import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { adminApi, formatDate, formatJOD, NEXT_STATUS, STATUS_LABELS, statusStyle } from '../api'
import { Badge, Button, Card, Loading, Notice } from '../ui'
import { PageHeader } from '../AdminApp'

const FLOW = ['placed', 'confirmed', 'ready', 'out_for_delivery', 'completed']

function Timeline({ status }) {
  const cancelled = status === 'cancelled'
  const currentIndex = FLOW.indexOf(status)

  if (cancelled) {
    return (
      <div className="rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-600">
        This order was cancelled.
      </div>
    )
  }

  return (
    <ol className="flex flex-wrap gap-x-1 gap-y-2">
      {FLOW.map((step, i) => {
        const done = i <= currentIndex
        return (
          <li key={step} className="flex items-center gap-1">
            <span
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                done ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-400'
              }`}
            >
              {done && <span aria-hidden="true">✓</span>}
              {STATUS_LABELS[step]}
            </span>
            {i < FLOW.length - 1 && <span className="text-slate-300">→</span>}
          </li>
        )
      })}
    </ol>
  )
}

export default function OrderDetail({ onAuthError }) {
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  const load = useCallback(() => {
    adminApi
      .order(id)
      .then(setOrder)
      .catch((err) => {
        onAuthError(err)
        setError(err.message)
      })
  }, [id, onAuthError])

  useEffect(load, [load])

  async function move(status) {
    setBusy(true)
    setError('')
    try {
      setOrder(await adminApi.setOrderStatus(id, status, note || null))
      setNote('')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!order) {
    return error ? <Notice>{error}</Notice> : <Loading />
  }

  const next = NEXT_STATUS[order.status] || []

  return (
    <>
      <PageHeader
        title={`Order #${order.id}`}
        subtitle={`Placed ${formatDate(order.created_at, true)}`}
        action={
          <div className="flex gap-2">
            <Link to="/admin/orders" className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:border-slate-400">
              Back
            </Link>
            <Button variant="primary" onClick={() => window.print()}>
              Print pick list
            </Button>
          </div>
        }
      />

      <div className="grid gap-5 p-5 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="space-y-5">
          <Card title="Items to pick">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3">Qty</th>
                  <th className="px-5 py-3">Title</th>
                  <th className="px-5 py-3 text-right">Price</th>
                  <th className="px-5 py-3 text-right">Line</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item, i) => (
                  <tr key={i}>
                    <td className="px-5 py-3">
                      <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-md bg-slate-900 px-2 text-sm font-bold text-white">
                        {item.qty}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-800">
                      {item.product_id ? (
                        <a
                          href={`/product/${item.product_id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:text-brand-red"
                        >
                          {item.title}
                        </a>
                      ) : (
                        item.title
                      )}
                    </td>
                    <td className="px-5 py-3 text-right text-slate-500">{formatJOD(item.price)}</td>
                    <td className="px-5 py-3 text-right font-semibold text-slate-900">
                      {formatJOD(item.price * item.qty)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <dl className="space-y-1.5 border-t border-slate-200 px-5 py-4 text-sm">
              <div className="flex justify-between text-slate-600">
                <dt>Subtotal</dt>
                <dd>{formatJOD(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-brand-red">
                  <dt>Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}</dt>
                  <dd>−{formatJOD(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <dt>Shipping</dt>
                <dd>{order.shipping_cost > 0 ? formatJOD(order.shipping_cost) : 'Free'}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold text-slate-900">
                <dt>To collect</dt>
                <dd>{formatJOD(order.total)}</dd>
              </div>
            </dl>
          </Card>

          {order.comment && (
            <Card title="Customer note">
              <p className="px-5 py-4 text-sm text-slate-700">{order.comment}</p>
            </Card>
          )}
        </div>

        <div className="space-y-5 print:hidden">
          <Card title="Status">
            <div className="space-y-4 p-5">
              <Timeline status={order.status} />

              {next.length > 0 ? (
                <>
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional note for the log"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-500"
                  />
                  <div className="flex flex-wrap gap-2">
                    {next.map((status) => (
                      <Button
                        key={status}
                        variant={status === 'cancelled' ? 'ghost' : 'primary'}
                        disabled={busy}
                        onClick={() => move(status)}
                      >
                        {status === 'cancelled' ? 'Cancel order' : `Mark ${STATUS_LABELS[status].toLowerCase()}`}
                      </Button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-500">
                  This order is {STATUS_LABELS[order.status].toLowerCase()} and needs no further action.
                </p>
              )}

              <Notice>{error}</Notice>
            </div>
          </Card>

          <Card title="Deliver to">
            <div className="space-y-3 p-5 text-sm">
              <p className="font-semibold text-slate-900">
                {order.first_name} {order.last_name}
              </p>
              <p className="leading-relaxed text-slate-600">
                {order.address_1}
                {order.address_2 ? <><br />{order.address_2}</> : null}
                <br />
                {[order.area, order.city, order.postcode].filter(Boolean).join(', ')}
                <br />
                {order.country}
              </p>
              <div className="space-y-1 border-t border-slate-200 pt-3">
                <a href={`tel:${order.telephone}`} className="block font-medium text-slate-900 hover:text-brand-red">
                  {order.telephone}
                </a>
                <a href={`mailto:${order.email}`} className="block break-words text-slate-500 hover:text-brand-red">
                  {order.email}
                </a>
              </div>
              <div className="border-t border-slate-200 pt-3 text-slate-600">
                <p>{order.shipping_method}</p>
                <p className="font-semibold text-slate-900">{order.payment_method}</p>
              </div>
              <Badge className={statusStyle(order.status)}>{STATUS_LABELS[order.status]}</Badge>
            </div>
          </Card>
        </div>
      </div>

      {/* Printed sheet the picker carries; screen-only chrome is hidden above. */}
      <div className="hidden px-5 pb-8 print:block">
        <p className="text-sm">
          <strong>Deliver to:</strong> {order.first_name} {order.last_name}, {order.address_1},{' '}
          {[order.area, order.city].filter(Boolean).join(', ')} · {order.telephone}
        </p>
        <p className="mt-1 text-sm">
          <strong>{order.shipping_method}</strong> · {order.payment_method} ·{' '}
          <strong>Collect {formatJOD(order.total)}</strong>
        </p>
      </div>
    </>
  )
}
