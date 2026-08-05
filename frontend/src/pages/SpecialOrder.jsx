import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'

const inputClass =
  'w-full rounded-md border border-brand-dark/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-red'

const STATUS_LABELS = {
  new: 'Received',
  sourcing: 'Looking for it',
  found: 'Found — we’ll be in touch',
  unavailable: 'Couldn’t source',
  closed: 'Closed',
}

const STATUS_STYLES = {
  new: 'bg-amber-100 text-amber-800',
  sourcing: 'bg-blue-100 text-blue-800',
  found: 'bg-green-100 text-green-800',
  unavailable: 'bg-slate-200 text-slate-600',
  closed: 'bg-slate-200 text-slate-600',
}

const EMPTY = { name: '', email: '', telephone: '', title: '', author: '', isbn: '', quantity: 1, notes: '' }

function Label({ children, required }) {
  return (
    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-dark/50">
      {children} {required && <span className="text-brand-red">*</span>}
    </span>
  )
}

export default function SpecialOrder() {
  const [searchParams] = useSearchParams()
  // Arriving from an empty search carries the term across, so the customer
  // doesn't retype what they just searched for.
  const prefill = searchParams.get('title') || ''

  const [form, setForm] = useState({ ...EMPTY, title: prefill })
  const [mine, setMine] = useState([])
  const [sent, setSent] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.me()
      .then((user) => {
        setForm((f) => ({
          ...f,
          name: f.name || user.name || '',
          email: f.email || user.email || '',
          telephone: f.telephone || user.telephone || '',
        }))
      })
      .catch(() => {})
  }, [])

  function loadMine() {
    api.specialRequests().then(setMine).catch(() => {})
  }

  useEffect(loadMine, [])

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError('')
    setSent('')
    setBusy(true)
    try {
      await api.createSpecialRequest({ ...form, quantity: Number(form.quantity) || 1 })
      setSent('Request received. We’ll contact you once we know whether we can get it.')
      setForm((f) => ({ ...EMPTY, name: f.name, email: f.email, telephone: f.telephone }))
      loadMine()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 md:py-16">
      <nav className="mb-4 text-xs text-brand-dark/50">
        <Link to="/" className="hover:text-brand-red">Home</Link>
        {' / '}
        <span>Special Orders</span>
      </nav>

      <h1 className="font-heading text-3xl text-brand-dark">Can&rsquo;t find it? We&rsquo;ll look.</h1>
      <p className="mt-2 max-w-xl text-sm text-brand-dark/60">
        Tell us what you&rsquo;re after and we&rsquo;ll try to source it — whether it&rsquo;s out of stock, out
        of print, or something we&rsquo;ve never carried. There&rsquo;s no charge and no obligation to buy.
      </p>

      <div className="mt-10 grid gap-8 md:grid-cols-[1fr_320px] md:items-start">
        <form onSubmit={submit} className="rounded-lg border border-brand-dark/10 bg-white p-6">
          <h2 className="font-heading text-lg text-brand-dark">What are you looking for?</h2>

          <label className="mt-4 block">
            <Label required>Title</Label>
            <input required minLength={2} autoFocus={!prefill} value={form.title} onChange={update('title')} className={inputClass} />
          </label>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <Label>Author</Label>
              <input value={form.author} onChange={update('author')} className={inputClass} />
            </label>
            <label className="block">
              <Label>ISBN</Label>
              <input value={form.isbn} onChange={update('isbn')} placeholder="If you have it" className={inputClass} />
            </label>
          </div>

          <label className="mt-4 block sm:max-w-[8rem]">
            <Label>Quantity</Label>
            <input type="number" min={1} max={99} value={form.quantity} onChange={update('quantity')} className={inputClass} />
          </label>

          <label className="mt-4 block">
            <Label>Anything else</Label>
            <textarea
              rows={3}
              maxLength={2000}
              value={form.notes}
              onChange={update('notes')}
              placeholder="Edition, language, hardcover vs paperback…"
              className={`${inputClass} resize-y`}
            />
          </label>

          <h2 className="font-heading mt-8 text-lg text-brand-dark">How do we reach you?</h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <Label required>Your name</Label>
              <input required minLength={2} value={form.name} onChange={update('name')} className={inputClass} />
            </label>
            <label className="block">
              <Label required>Email</Label>
              <input required type="email" value={form.email} onChange={update('email')} className={inputClass} />
            </label>
          </div>

          <label className="mt-4 block">
            <Label>Phone</Label>
            <input value={form.telephone} onChange={update('telephone')} placeholder="Fastest way to reach you" className={inputClass} />
          </label>

          {error && <p className="mt-3 text-sm text-brand-red">{error}</p>}
          {sent && <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">{sent}</p>}

          <button
            type="submit"
            disabled={busy}
            className="mt-5 rounded-md bg-brand-red px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark disabled:opacity-60"
          >
            {busy ? 'Sending…' : 'Send Request'}
          </button>
        </form>

        <aside className="space-y-4">
          {mine.length > 0 && (
            <div className="rounded-lg border border-brand-dark/10 bg-white p-5">
              <h2 className="font-heading text-lg text-brand-dark">Your requests</h2>
              <ul className="mt-3 space-y-3">
                {mine.map((r) => (
                  <li key={r.id} className="border-b border-brand-dark/5 pb-3 last:border-0 last:pb-0">
                    <p className="text-sm font-medium text-brand-dark">{r.title}</p>
                    {r.author && <p className="text-xs text-brand-dark/50">{r.author}</p>}
                    <span
                      className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        STATUS_STYLES[r.status] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {STATUS_LABELS[r.status] || r.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-lg border border-brand-dark/10 bg-white p-5">
            <h2 className="font-heading text-lg text-brand-dark">How it works</h2>
            <ol className="mt-2 space-y-2 text-sm leading-relaxed text-brand-dark/65">
              <li>1. You send us the details.</li>
              <li>2. We check with our distributors and publishers.</li>
              <li>3. We call or email you with price and timing.</li>
              <li>4. If you say yes, we order it in and hold it for you.</li>
            </ol>
          </div>

          <div className="rounded-lg border border-brand-dark/10 bg-white p-5">
            <h2 className="font-heading text-lg text-brand-dark">Prefer to talk?</h2>
            <p className="mt-2 text-sm text-brand-dark/65">
              Call{' '}
              <a href="tel:+96265828488" className="text-brand-red hover:underline">
                (+962) 6 582 8488
              </a>{' '}
              or drop into the shop at 7th Circle.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
