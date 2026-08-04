import { useCallback, useEffect, useState } from 'react'
import { adminApi, formatDate, formatJOD } from '../api'
import { Button, Card, Empty, Loading, Notice, Table } from '../ui'
import { PageHeader } from '../AdminApp'

const TABS = [
  { key: 'messages', label: 'Enquiries' },
  { key: 'alerts', label: 'Back-in-stock requests' },
  { key: 'customers', label: 'Customers' },
  { key: 'subscribers', label: 'Newsletter' },
]

export default function Inbox({ onAuthError }) {
  const [tab, setTab] = useState('messages')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setData(null)
    const fetcher = {
      messages: adminApi.messages,
      alerts: adminApi.stockAlerts,
      customers: adminApi.customers,
      subscribers: adminApi.subscribers,
    }[tab]
    fetcher().then(setData).catch(onAuthError)
  }, [tab, onAuthError])

  useEffect(load, [load])

  async function removeMessage(id) {
    setError('')
    try {
      await adminApi.deleteMessage(id)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <PageHeader title="Inbox" subtitle="Everything customers have sent in" />

      <div className="space-y-4 p-5">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                tab === t.key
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
          ) : data.length === 0 ? (
            <Empty>Nothing here yet.</Empty>
          ) : tab === 'messages' ? (
            <ul className="divide-y divide-slate-100">
              {data.map((m) => (
                <li key={m.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{m.name}</p>
                      <a href={`mailto:${m.email}`} className="text-xs text-slate-500 hover:text-brand-red">
                        {m.email}
                      </a>
                      <span className="ml-2 text-xs text-slate-400">{formatDate(m.created_at, true)}</span>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <a
                        href={`mailto:${m.email}?subject=Re: your enquiry`}
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:border-slate-400"
                      >
                        Reply
                      </a>
                      <Button variant="subtle" onClick={() => removeMessage(m.id)}>
                        Delete
                      </Button>
                    </div>
                  </div>
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{m.enquiry}</p>
                </li>
              ))}
            </ul>
          ) : tab === 'alerts' ? (
            <Table head={['Title', 'Email', 'Requested']}>
              {data.map((a) => (
                <tr key={a.id}>
                  <td className="px-5 py-3 text-slate-800">{a.product_title || `#${a.product_id}`}</td>
                  <td className="px-5 py-3">
                    <a href={`mailto:${a.email}`} className="text-slate-600 hover:text-brand-red">
                      {a.email}
                    </a>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-slate-500">{formatDate(a.created_at)}</td>
                </tr>
              ))}
            </Table>
          ) : tab === 'customers' ? (
            <Table head={['Name', 'Email', 'Phone', 'Orders', 'Spent', 'Joined']}>
              {data.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-3 text-slate-900">{c.name}</td>
                  <td className="px-5 py-3">
                    <a href={`mailto:${c.email}`} className="text-slate-600 hover:text-brand-red">
                      {c.email}
                    </a>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-slate-500">{c.telephone || '-'}</td>
                  <td className="px-5 py-3 text-slate-700">{c.order_count}</td>
                  <td className="whitespace-nowrap px-5 py-3 font-semibold text-slate-900">
                    {formatJOD(c.total_spent)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-slate-500">{formatDate(c.created_at)}</td>
                </tr>
              ))}
            </Table>
          ) : (
            <Table head={['Email', 'Subscribed']}>
              {data.map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3 text-slate-700">{s.email}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-slate-500">{formatDate(s.created_at)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </div>
    </>
  )
}
