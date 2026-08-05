import { useCallback, useEffect, useState } from 'react'
import { adminApi, formatDate } from '../api'
import { Badge, Button, Card, Empty, Loading, Notice, Pager } from '../ui'
import { PageHeader } from '../AdminApp'

const STATUSES = [
  { key: 'new', label: 'New' },
  { key: 'sourcing', label: 'Sourcing' },
  { key: 'found', label: 'Found' },
  { key: 'unavailable', label: 'Unavailable' },
  { key: 'closed', label: 'Closed' },
]

const STATUS_STYLES = {
  new: 'bg-amber-100 text-amber-800',
  sourcing: 'bg-blue-100 text-blue-800',
  found: 'bg-green-100 text-green-800',
  unavailable: 'bg-slate-200 text-slate-600',
  closed: 'bg-slate-200 text-slate-600',
}

const FILTERS = [
  { key: 'open', label: 'Open' },
  { key: '', label: 'All' },
  ...STATUSES,
]

function RequestCard({ row, onChange, onDelete }) {
  const [note, setNote] = useState(row.staff_note || '')
  const [busy, setBusy] = useState(false)
  const dirty = note !== (row.staff_note || '')

  async function apply(patch) {
    setBusy(true)
    try {
      await onChange(row.id, patch)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <div className="space-y-4 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-heading text-base text-slate-900">{row.title}</h3>
              <Badge className={STATUS_STYLES[row.status] || 'bg-slate-100 text-slate-700'}>
                {row.status}
              </Badge>
              {row.quantity > 1 && (
                <Badge className="bg-slate-100 text-slate-700">×{row.quantity}</Badge>
              )}
            </div>
            <p className="mt-0.5 text-sm text-slate-500">
              {[row.author, row.isbn].filter(Boolean).join(' · ') || 'No author or ISBN given'}
            </p>
          </div>
          <span className="shrink-0 text-xs text-slate-400">{formatDate(row.created_at, true)}</span>
        </div>

        {row.notes && (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{row.notes}</p>
        )}

        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <span className="font-medium text-slate-800">{row.name}</span>
          <a href={`mailto:${row.email}`} className="text-slate-500 hover:text-slate-900">
            {row.email}
          </a>
          {row.telephone && (
            <a href={`tel:${row.telephone}`} className="text-slate-500 hover:text-slate-900">
              {row.telephone}
            </a>
          )}
          {row.user_id && <Badge className="bg-slate-100 text-slate-600">Account holder</Badge>}
        </div>

        <div>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Staff notes — distributor checked, price quoted, customer called…"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-500"
          />
          {dirty && (
            <Button
              onClick={() => apply({ staff_note: note })}
              disabled={busy}
              className="mt-2"
            >
              Save note
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Move to
          </span>
          {STATUSES.filter((s) => s.key !== row.status).map((s) => (
            <Button key={s.key} onClick={() => apply({ status: s.key })} disabled={busy}>
              {s.label}
            </Button>
          ))}
          <Button variant="subtle" onClick={() => onDelete(row.id)} className="ml-auto">
            Delete
          </Button>
        </div>
      </div>
    </Card>
  )
}

export default function SpecialRequests({ onAuthError }) {
  const [filter, setFilter] = useState('open')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setData(null)
    adminApi
      .specialRequests({ status: filter || undefined, page })
      .then(setData)
      .catch(onAuthError)
  }, [filter, page, onAuthError])

  useEffect(load, [load])

  async function change(id, patch) {
    setError('')
    try {
      await adminApi.updateSpecialRequest(id, patch)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  async function remove(id) {
    setError('')
    try {
      await adminApi.deleteSpecialRequest(id)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <PageHeader
        title="Special orders"
        subtitle="Titles customers have asked us to source"
      />

      <div className="space-y-4 p-5">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key || 'all'}
              onClick={() => {
                setFilter(f.key)
                setPage(1)
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                filter === f.key
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-300 text-slate-600 hover:border-slate-400'
              }`}
            >
              {f.label}
              {f.key === 'open' && data?.open_count ? ` (${data.open_count})` : ''}
            </button>
          ))}
        </div>

        <Notice>{error}</Notice>

        {!data ? (
          <Loading />
        ) : data.items.length === 0 ? (
          <Card>
            <Empty>Nothing here.</Empty>
          </Card>
        ) : (
          <>
            {data.items.map((row) => (
              <RequestCard key={row.id} row={row} onChange={change} onDelete={remove} />
            ))}
            <Pager page={data.page} pages={data.pages} onChange={setPage} />
          </>
        )}
      </div>
    </>
  )
}
