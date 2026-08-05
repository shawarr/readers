import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi, formatJOD, STATUS_LABELS, statusStyle } from '../api'
import { Badge, Card, Loading } from '../ui'
import { PageHeader } from '../AdminApp'

function Stat({ label, value, hint, to, tone = 'default' }) {
  const tones = {
    default: 'text-slate-900',
    warn: 'text-amber-600',
    danger: 'text-brand-red',
  }
  const body = (
    <>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1.5 font-heading text-2xl ${tones[tone]}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-400">{hint}</p>}
    </>
  )
  const className =
    'block rounded-xl border border-slate-200 bg-white p-4 transition-colors' +
    (to ? ' hover:border-slate-400' : '')
  return to ? (
    <Link to={to} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}

export default function Dashboard({ onAuthError }) {
  const [data, setData] = useState(null)
  const [recent, setRecent] = useState([])

  useEffect(() => {
    adminApi.dashboard().then(setData).catch(onAuthError)
    adminApi
      .orders({ page_size: 8 })
      .then((r) => setRecent(r.items))
      .catch(onAuthError)
  }, [onAuthError])

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Today at a glance" />

      {!data ? (
        <Loading />
      ) : (
        <div className="space-y-5 p-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              label="Needs action"
              value={data.pending_orders}
              hint="Orders not yet delivered"
              to="/admin/orders?status=placed"
              tone={data.pending_orders > 0 ? 'warn' : 'default'}
            />
            <Stat label="Orders today" value={data.orders_today} hint={`${data.orders_week} in the last 7 days`} to="/admin/orders" />
            <Stat label="Revenue, 7 days" value={formatJOD(data.revenue_week)} hint="Excludes cancelled" />
            <Stat
              label="Reviews to moderate"
              value={data.pending_reviews}
              to="/admin/reviews?approved=false"
              tone={data.pending_reviews > 0 ? 'warn' : 'default'}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Stat
              label="Special orders"
              value={data.pending_special_requests}
              hint="Titles to source"
              to="/admin/special-orders"
              tone={data.pending_special_requests > 0 ? 'warn' : 'default'}
            />
            <Stat label="Out of stock" value={data.out_of_stock.toLocaleString()} to="/admin/products?stock=out" tone={data.out_of_stock > 0 ? 'danger' : 'default'} />
            <Stat label="Low stock" value={data.low_stock.toLocaleString()} to="/admin/products?stock=low" />
            <Stat label="Messages" value={data.unread_messages} to="/admin/inbox" />
            <Stat label="Newsletter" value={data.newsletter_subscribers.toLocaleString()} hint="Subscribers" to="/admin/inbox" />
          </div>

          <Card title="Orders by status">
            <div className="flex flex-wrap gap-2 p-5">
              {Object.entries(data.status_breakdown).map(([status, count]) => (
                <Link
                  key={status}
                  to={`/admin/orders?status=${status}`}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 transition-colors hover:border-slate-400"
                >
                  <Badge className={statusStyle(status)}>{STATUS_LABELS[status]}</Badge>
                  <span className="text-sm font-semibold text-slate-800">{count}</span>
                </Link>
              ))}
            </div>
          </Card>

          <Card
            title="Latest orders"
            action={
              <Link to="/admin/orders" className="text-sm font-semibold text-brand-red hover:underline">
                View all →
              </Link>
            }
          >
            {recent.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-400">No orders yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recent.map((o) => (
                  <li key={o.id}>
                    <Link
                      to={`/admin/orders/${o.id}`}
                      className="flex flex-wrap items-center gap-3 px-5 py-3 transition-colors hover:bg-slate-50"
                    >
                      <span className="font-semibold text-slate-900">#{o.id}</span>
                      <span className="min-w-0 flex-1 truncate text-sm text-slate-600">
                        {o.first_name} {o.last_name} · {o.city}
                      </span>
                      <Badge className={statusStyle(o.status)}>{STATUS_LABELS[o.status]}</Badge>
                      <span className="text-sm font-semibold text-slate-900">{formatJOD(o.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </>
  )
}
