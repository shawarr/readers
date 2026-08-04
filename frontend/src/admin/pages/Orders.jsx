import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { adminApi, formatDate, formatJOD, STATUS_LABELS, statusStyle } from '../api'
import { Badge, Card, Empty, Loading, Pager, Table, inputClass } from '../ui'
import { PageHeader } from '../AdminApp'

const FILTERS = [
  { value: '', label: 'All' },
  ...Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })),
]

export default function Orders({ onAuthError }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '')

  const status = searchParams.get('status') || ''
  const search = searchParams.get('search') || ''
  const page = Number(searchParams.get('page') || 1)

  useEffect(() => {
    setData(null)
    adminApi.orders({ status, search, page, page_size: 25 }).then(setData).catch(onAuthError)
  }, [status, search, page, onAuthError])

  function update(changes) {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(changes)) {
      if (!v) next.delete(k)
      else next.set(k, String(v))
    }
    if (!('page' in changes)) next.delete('page')
    setSearchParams(next)
  }

  return (
    <>
      <PageHeader title="Orders" subtitle={data ? `${data.total.toLocaleString()} total` : undefined} />

      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                onClick={() => update({ status: f.value })}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  status === f.value
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-300 text-slate-600 hover:border-slate-400'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              update({ search: searchInput.trim() })
            }}
            className="ml-auto flex min-w-0 gap-2"
          >
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Order #, name, email, phone"
              className={`${inputClass} w-56`}
            />
            <button type="submit" className="rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white">
              Search
            </button>
          </form>
        </div>

        <Card>
          {!data ? (
            <Loading />
          ) : data.items.length === 0 ? (
            <Empty>No orders match this view.</Empty>
          ) : (
            <>
              <Table head={['Order', 'Placed', 'Customer', 'Delivery', 'Items', 'Total', 'Status']}>
                {data.items.map((o) => (
                  <tr key={o.id} className="transition-colors hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-3">
                      <Link to={`/admin/orders/${o.id}`} className="font-semibold text-slate-900 hover:text-brand-red">
                        #{o.id}
                      </Link>
                      {o.has_special_requests && (
                        <span
                          title="Has special requests"
                          className="ml-1.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800"
                        >
                          Req
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500">{formatDate(o.created_at)}</td>
                    <td className="px-5 py-3">
                      <span className="block text-slate-800">
                        {o.first_name} {o.last_name}
                      </span>
                      <span className="block text-xs text-slate-400">{o.telephone}</span>
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      <span className="block">{o.city}</span>
                      <span className="block text-xs text-slate-400">{o.shipping_method}</span>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{o.item_count}</td>
                    <td className="whitespace-nowrap px-5 py-3 font-semibold text-slate-900">
                      {formatJOD(o.total)}
                    </td>
                    <td className="px-5 py-3">
                      <Badge className={statusStyle(o.status)}>{STATUS_LABELS[o.status]}</Badge>
                    </td>
                  </tr>
                ))}
              </Table>
              <Pager page={data.page} pages={data.pages} onChange={(p) => update({ page: p })} />
            </>
          )}
        </Card>
      </div>
    </>
  )
}
