import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'

const inputClass =
  'w-full rounded-md border border-brand-dark/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-red'

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', enquiry: '' })
  const [sent, setSent] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const res = await api.contact(form)
      setSent(res.message || 'Thanks, we’ll get back to you shortly.')
      setForm({ name: '', email: '', enquiry: '' })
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
        <span>Contact Us</span>
      </nav>

      <h1 className="font-heading text-3xl text-brand-dark">Contact Us</h1>
      <p className="mt-2 max-w-xl text-sm text-brand-dark/60">
        Questions about an order, a title you can&rsquo;t find, or a suggestion for the shelves. We read
        everything that comes in.
      </p>

      <div className="mt-10 grid gap-8 md:grid-cols-[1fr_320px] md:items-start">
        <form onSubmit={submit} className="rounded-lg border border-brand-dark/10 bg-white p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-dark/50">
                Your name <span className="text-brand-red">*</span>
              </span>
              <input required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-dark/50">
                Email <span className="text-brand-red">*</span>
              </span>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
            </label>
          </div>

          <label className="mt-4 block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-dark/50">
              Enquiry <span className="text-brand-red">*</span>
            </span>
            <textarea
              required
              minLength={10}
              rows={6}
              value={form.enquiry}
              onChange={(e) => setForm({ ...form, enquiry: e.target.value })}
              placeholder="How can we help?"
              className={`${inputClass} resize-y`}
            />
          </label>

          {error && <p className="mt-3 text-sm text-brand-red">{error}</p>}
          {sent && <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">{sent}</p>}

          <button
            type="submit"
            disabled={busy}
            className="mt-4 rounded-md bg-brand-red px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark disabled:opacity-60"
          >
            {busy ? 'Sending…' : 'Send Enquiry'}
          </button>
        </form>

        <aside className="space-y-4">
          <div className="rounded-lg border border-brand-dark/10 bg-white p-5">
            <h2 className="font-heading text-lg text-brand-dark">Visit the shop</h2>
            <p className="mt-2 text-sm leading-relaxed text-brand-dark/65">
              Building 5, Issa An-Nouri St.
              <br />
              7th Circle, Amman, Jordan
            </p>
          </div>

          <div className="rounded-lg border border-brand-dark/10 bg-white p-5">
            <h2 className="font-heading text-lg text-brand-dark">Get in touch</h2>
            <ul className="mt-2 space-y-1.5 text-sm text-brand-dark/65">
              <li>
                Phone:{' '}
                <a href="tel:+96265828488" className="text-brand-red hover:underline">
                  (+962) 6 582 8488
                </a>
              </li>
              <li>Fax: (+962) 6 550 1269</li>
              <li>
                Email:{' '}
                <a href="mailto:support@readers.jo" className="text-brand-red hover:underline">
                  support@readers.jo
                </a>
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-brand-dark/10 bg-white p-5">
            <h2 className="font-heading text-lg text-brand-dark">Follow along</h2>
            <p className="mt-2 text-sm text-brand-dark/65">
              We post new arrivals and staff picks on Instagram at{' '}
              <span className="font-medium text-brand-dark">@readersjordan</span>.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
