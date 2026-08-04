import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { adminApi, formatDate } from '../api'
import { Badge, Button, Card, Empty, Loading, Pager, Notice } from '../ui'
import { PageHeader } from '../AdminApp'

const TABS = [
  { value: '', label: 'All' },
  { value: 'false', label: 'Awaiting moderation' },
  { value: 'true', label: 'Published' },
]

function Stars({ rating }) {
  return (
    <span className="whitespace-nowrap text-brand-gold" aria-label={`${rating} out of 5`}>
      {'★'.repeat(rating)}
      <span className="text-slate-300">{'★'.repeat(5 - rating)}</span>
    </span>
  )
}

export default function Reviews({ onAuthError }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const approved = searchParams.get('approved') || ''
  const page = Number(searchParams.get('page') || 1)

  const load = useCallback(() => {
    setData(null)
    adminApi
      .reviews({ approved: approved === '' ? undefined : approved === 'true', page, page_size: 25 })
      .then(setData)
      .catch(onAuthError)
  }, [approved, page, onAuthError])

  useEffect(load, [load])

  function update(changes) {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(changes)) {
      if (v === '' || v === undefined || v === null) next.delete(k)
      else next.set(k, String(v))
    }
    if (!('page' in changes)) next.delete('page')
    setSearchParams(next)
  }

  async function act(fn) {
    setError('')
    try {
      await fn()
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <PageHeader
        title="Reviews"
        subtitle="Hiding a review removes it from the storefront and recalculates the product rating"
      />

      <div className="space-y-4 p-5">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.value}
              onClick={() => update({ approved: t.value })}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                approved === t.value
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-300 text-slate-600 hover:border-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <Notice>{error}</Notice>

        <Card>
          {!data ? (
            <Loading />
          ) : data.items.length === 0 ? (
            <Empty>Nothing here.</Empty>
          ) : (
            <>
              <ul className="divide-y divide-slate-100">
                {data.items.map((r) => (
                  <li key={r.id} className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Stars rating={r.rating} />
                          <span className="text-sm font-semibold text-slate-900">{r.author}</span>
                          <Badge
                            className={r.approved ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}
                          >
                            {r.approved ? 'Published' : 'Hidden'}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {r.product_title || `Product #${r.product_id}`} · {formatDate(r.created_at)}
                        </p>
                      </div>

                      <div className="flex shrink-0 gap-2">
                        <Button onClick={() => act(() => adminApi.moderateReview(r.id, !r.approved))}>
                          {r.approved ? 'Hide' : 'Publish'}
                        </Button>
                        <Button
                          variant="subtle"
                          onClick={() => {
                            if (confirm('Delete this review permanently?')) {
                              act(() => adminApi.deleteReview(r.id))
                            }
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{r.text}</p>
                  </li>
                ))}
              </ul>
              <Pager page={data.page} pages={data.pages} onChange={(p) => update({ page: p })} />
            </>
          )}
        </Card>
      </div>
    </>
  )
}
