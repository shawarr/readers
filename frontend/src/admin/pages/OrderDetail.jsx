import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { adminApi, formatDate, formatJOD, NEXT_STATUS, STATUS_LABELS, statusStyle } from '../api'
import { Badge, Button, Card, Loading, Notice, inputClass } from '../ui'
import { PageHeader } from '../AdminApp'

const FLOW = ['placed', 'confirmed', 'ready', 'out_for_delivery', 'completed']

function Progress({ status }) {
  if (status === 'cancelled') {
    return <div className="rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-600">This order was cancelled.</div>
  }
  const currentIndex = FLOW.indexOf(status)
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

function Row({ label, children }) {
  return (
    <div className="flex gap-4 py-1.5">
      <dt className="w-32 shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-slate-800">{children || <span className="text-slate-300">-</span>}</dd>
    </div>
  )
}

export default function OrderDetail({ onAuthError }) {
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [staffNote, setStaffNote] = useState('')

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

  async function saveNote(e) {
    e.preventDefault()
    if (!staffNote.trim()) return
    setBusy(true)
    setError('')
    try {
      setOrder(await adminApi.addOrderNote(id, staffNote.trim()))
      setStaffNote('')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!order) return error ? <Notice>{error}</Notice> : <Loading />

  const next = NEXT_STATUS[order.status] || []
  const returning = order.customer_order_count > 1

  return (
    <>
      <PageHeader
        title={`Order #${order.id}`}
        subtitle={`Placed ${formatDate(order.created_at, true)}`}
        action={
          <div className="flex gap-2">
            <Link
              to="/admin/orders"
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:border-slate-400"
            >
              Back
            </Link>
            <Button variant="primary" onClick={() => window.print()}>
              Print pick list
            </Button>
          </div>
        }
      />

      <div className="grid gap-5 p-5 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="space-y-5">
          {/* Requests come first: they change how the order gets picked. */}
          {order.special_requests && (
            <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-amber-900">
                <span aria-hidden="true">★</span> Special requests
              </h2>
              <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-amber-950">
                {order.special_requests}
              </p>
            </div>
          )}

          <Card title={`Items to pick (${order.item_count})`}>
            <ul className="divide-y divide-slate-100">
              {order.items.map((item, i) => (
                <li key={i} className="flex gap-4 px-5 py-4">
                  <span className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-md bg-slate-900 px-2 text-sm font-bold text-white">
                    {item.qty}
                  </span>
                  {item.image_url && (
                    <img
                      src={item.image_url}
                      alt=""
                      className="h-16 w-12 shrink-0 rounded border border-slate-200 bg-white object-contain"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    {item.product_id ? (
                      <a
                        href={`/product/${item.product_id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-900 hover:text-brand-red"
                      >
                        {item.title}
                      </a>
                    ) : (
                      <span className="text-slate-900">{item.title}</span>
                    )}
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.author && <span>{item.author}</span>}
                      {item.author && item.isbn && <span className="px-1.5">·</span>}
                      {item.isbn && <span className="font-mono">{item.isbn}</span>}
                    </p>
                    {item.current_quantity !== null && item.current_quantity !== undefined && (
                      <p
                        className={`mt-1 text-xs font-semibold ${
                          item.current_quantity <= 0
                            ? 'text-brand-red'
                            : item.current_quantity < item.qty
                              ? 'text-amber-600'
                              : 'text-slate-400'
                        }`}
                      >
                        {item.current_quantity <= 0
                          ? 'Shows as out of stock'
                          : item.current_quantity < item.qty
                            ? `Only ${item.current_quantity} on the system, ${item.qty} ordered`
                            : `${item.current_quantity} on the system`}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold text-slate-900">{formatJOD(item.price * item.qty)}</p>
                    <p className="text-xs text-slate-400">{formatJOD(item.price)} each</p>
                  </div>
                </li>
              ))}
            </ul>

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
                <dt>To collect on delivery</dt>
                <dd>{formatJOD(order.total)}</dd>
              </div>
            </dl>
          </Card>

          <Card title="Order details">
            <dl className="px-5 py-4 text-sm">
              <Row label="Placed">{formatDate(order.created_at, true)}</Row>
              <Row label="Status">
                <Badge className={statusStyle(order.status)}>{STATUS_LABELS[order.status]}</Badge>
              </Row>
              <Row label="Delivery">{order.shipping_method}</Row>
              <Row label="Payment">{order.payment_method}</Row>
              <Row label="Delivery notes">{order.comment}</Row>
              <Row label="Account">
                {order.user_id ? `Registered customer #${order.user_id}` : 'Guest checkout'}
              </Row>
            </dl>
          </Card>

          <Card title="History">
            {order.history.length === 0 ? (
              <p className="px-5 py-6 text-sm text-slate-400">
                Nothing recorded yet. Status changes and notes appear here.
              </p>
            ) : (
              <ol className="divide-y divide-slate-100">
                {order.history.map((h, i) => (
                  <li key={i} className="flex gap-3 px-5 py-3">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        h.action === 'note' ? 'bg-slate-300' : 'bg-slate-900'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm text-slate-800">{h.detail || h.action}</p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {h.staff_name} · {formatDate(h.created_at, true)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}

            <form onSubmit={saveNote} className="flex gap-2 border-t border-slate-200 p-4">
              <input
                value={staffNote}
                onChange={(e) => setStaffNote(e.target.value)}
                placeholder="Add a note (e.g. what you did about a request)"
                className={inputClass}
              />
              <Button type="submit" disabled={busy || !staffNote.trim()}>
                Add
              </Button>
            </form>
          </Card>
        </div>

        <div className="space-y-5 print:hidden">
          <Card title="Move this order on">
            <div className="space-y-4 p-5">
              <Progress status={order.status} />

              {next.length > 0 ? (
                <>
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional note for the history"
                    className={inputClass}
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

          <Card title="Customer">
            <div className="space-y-3 p-5 text-sm">
              <div>
                <p className="font-semibold text-slate-900">
                  {order.first_name} {order.last_name}
                </p>
                {returning && (
                  <span className="mt-1 inline-block rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-800">
                    Returning · {order.customer_order_count} orders · {formatJOD(order.customer_total_spent)}
                  </span>
                )}
              </div>

              <div className="space-y-1 border-t border-slate-200 pt-3">
                <a href={`tel:${order.telephone}`} className="block font-medium text-slate-900 hover:text-brand-red">
                  {order.telephone}
                </a>
                <a href={`mailto:${order.email}`} className="block break-words text-slate-500 hover:text-brand-red">
                  {order.email}
                </a>
              </div>

              <div className="border-t border-slate-200 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Deliver to</p>
                <p className="mt-1 leading-relaxed text-slate-700">
                  {order.address_1}
                  {order.address_2 ? <><br />{order.address_2}</> : null}
                  <br />
                  {[order.area, order.city, order.postcode].filter(Boolean).join(', ')}
                  <br />
                  {order.country}
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Printed sheet the picker carries. */}
      <div className="hidden px-5 pb-8 print:block">
        {order.special_requests && (
          <p className="mb-2 border-2 border-black p-2 text-sm">
            <strong>SPECIAL REQUESTS:</strong> {order.special_requests}
          </p>
        )}
        <p className="text-sm">
          <strong>Deliver to:</strong> {order.first_name} {order.last_name}, {order.address_1},{' '}
          {[order.area, order.city].filter(Boolean).join(', ')} · {order.telephone}
        </p>
        {order.comment && (
          <p className="mt-1 text-sm">
            <strong>Delivery notes:</strong> {order.comment}
          </p>
        )}
        <p className="mt-1 text-sm">
          <strong>{order.shipping_method}</strong> · {order.payment_method} ·{' '}
          <strong>Collect {formatJOD(order.total)}</strong>
        </p>
      </div>
    </>
  )
}
