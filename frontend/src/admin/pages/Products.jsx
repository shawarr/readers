import { Fragment, useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { adminApi, formatJOD } from '../api'
import { Badge, Button, Card, Empty, Field, Loading, Notice, Pager, Table, inputClass } from '../ui'
import { PageHeader } from '../AdminApp'

const STOCK_TABS = [
  { value: '', label: 'All' },
  { value: 'out', label: 'Out of stock' },
  { value: 'low', label: 'Low stock' },
]

function EditRow({ product, onSaved, onCancel }) {
  const [form, setForm] = useState({
    quantity: product.quantity,
    price: product.price,
    special_price: product.special_price ?? '',
    status: product.status,
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true)
    setError('')
    try {
      await adminApi.updateProduct(product.id, {
        quantity: Number(form.quantity),
        price: Number(form.price),
        special_price: form.special_price === '' ? null : Number(form.special_price),
        status: form.status,
      })
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <tr className="bg-slate-50">
      <td colSpan={6} className="px-5 py-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-28">
            <Field label="Stock">
              <input
                type="number"
                min="0"
                step="1"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="w-32">
            <Field label="Price">
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="w-32">
            <Field label="Offer price">
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="none"
                value={form.special_price}
                onChange={(e) => setForm({ ...form, special_price: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <label className="flex cursor-pointer items-center gap-2 pb-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.checked })}
              className="accent-slate-900"
            />
            Visible on the storefront
          </label>
          <div className="flex gap-2 pb-1">
            <Button variant="primary" onClick={save} disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </Button>
            <Button onClick={onCancel}>Cancel</Button>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Stock edits are a stopgap between scheduled POS syncs, which will overwrite this value.
        </p>
        <div className="mt-2">
          <Notice>{error}</Notice>
        </div>
      </td>
    </tr>
  )
}

export default function Products({ onAuthError }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '')

  const stock = searchParams.get('stock') || ''
  const search = searchParams.get('search') || ''
  const page = Number(searchParams.get('page') || 1)

  const load = useCallback(() => {
    setData(null)
    adminApi.products({ stock, search, page, page_size: 25 }).then(setData).catch(onAuthError)
  }, [stock, search, page, onAuthError])

  useEffect(load, [load])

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
      <PageHeader
        title="Catalogue"
        subtitle={data ? `${data.total.toLocaleString()} products` : undefined}
      />

      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5">
            {STOCK_TABS.map((t) => (
              <button
                key={t.value}
                onClick={() => update({ stock: t.value })}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  stock === t.value
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-300 text-slate-600 hover:border-slate-400'
                }`}
              >
                {t.label}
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
              placeholder="Title, author, ISBN"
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
            <Empty>No products match.</Empty>
          ) : (
            <>
              <Table head={['Product', 'ISBN', 'Price', 'Stock', 'Visible', '']}>
                {data.items.map((p) => (
                  <Fragment key={p.id}>
                    <tr className="transition-colors hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <span className="block max-w-sm truncate text-slate-900">{p.title}</span>
                        <span className="block text-xs text-slate-400">{p.author || '-'}</span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-500">
                        {p.isbn || '-'}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">
                        {p.special_price != null && p.special_price < p.price ? (
                          <>
                            <span className="font-semibold text-brand-red">{formatJOD(p.special_price)}</span>
                            <span className="ml-1.5 text-xs text-slate-400 line-through">
                              {formatJOD(p.price)}
                            </span>
                          </>
                        ) : (
                          <span className="text-slate-800">{formatJOD(p.price)}</span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={
                            p.quantity <= 0
                              ? 'font-semibold text-brand-red'
                              : p.quantity <= 5
                                ? 'font-semibold text-amber-600'
                                : 'text-slate-600'
                          }
                        >
                          {p.quantity}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <Badge className={p.status ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-600'}>
                          {p.status ? 'Live' : 'Hidden'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        <Button
                          variant="subtle"
                          onClick={() => setEditingId(editingId === p.id ? null : p.id)}
                        >
                          {editingId === p.id ? 'Close' : 'Edit'}
                        </Button>
                      </td>
                    </tr>
                    {editingId === p.id && (
                      <EditRow
                        product={p}
                        onSaved={() => {
                          setEditingId(null)
                          load()
                        }}
                        onCancel={() => setEditingId(null)}
                      />
                    )}
                  </Fragment>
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
