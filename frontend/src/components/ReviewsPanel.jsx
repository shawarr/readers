import { useEffect, useState } from 'react'
import { api } from '../api'
import Stars, { StarPicker } from './Stars'

function Breakdown({ breakdown, total }) {
  if (!total) return null
  return (
    <div className="space-y-1.5">
      {[5, 4, 3, 2, 1].map((star) => {
        const count = breakdown[star] || 0
        const pct = total ? (count / total) * 100 : 0
        return (
          <div key={star} className="flex items-center gap-2 text-xs text-brand-dark/60">
            <span className="w-8 shrink-0">{star} ★</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-brand-dark/10">
              <div className="h-full rounded-full bg-brand-gold" style={{ width: `${pct}%` }} />
            </div>
            <span className="w-6 shrink-0 text-right">{count}</span>
          </div>
        )
      })}
    </div>
  )
}

export default function ReviewsPanel({ productId, onRatingChange }) {
  const [data, setData] = useState(null)
  const [form, setForm] = useState({ author: '', rating: 0, text: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    setData(null)
    setDone(false)
    setForm({ author: '', rating: 0, text: '' })
    setError('')
    api.reviews(productId).then(setData).catch(() => setData(null))
  }, [productId])

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (form.rating < 1) {
      setError('Please choose a star rating.')
      return
    }
    setSubmitting(true)
    try {
      await api.addReview(productId, form)
      const fresh = await api.reviews(productId)
      setData(fresh)
      onRatingChange?.(fresh.average, fresh.total)
      setForm({ author: '', rating: 0, text: '' })
      setDone(true)
      setTimeout(() => setDone(false), 4000)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid gap-10 md:grid-cols-[minmax(0,320px)_1fr]">
      <div>
        <div className="rounded-lg border border-brand-dark/10 bg-brand-cream/40 p-5">
          <div className="flex items-baseline gap-2">
            <span className="font-heading text-4xl text-brand-dark">
              {data ? data.average.toFixed(1) : '-'}
            </span>
            <span className="text-sm text-brand-dark/50">out of 5</span>
          </div>
          <div className="mt-2">
            <Stars value={data?.average || 0} count={data?.total || 0} size={16} />
          </div>
          <div className="mt-4">
            <Breakdown breakdown={data?.breakdown || {}} total={data?.total || 0} />
          </div>
        </div>

        <form onSubmit={submit} className="mt-6 rounded-lg border border-brand-dark/10 bg-white p-5">
          <h3 className="font-heading text-lg text-brand-dark">Write a review</h3>

          <div className="mt-3">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-brand-dark/50">
              Your rating
            </span>
            <StarPicker value={form.rating} onChange={(rating) => setForm({ ...form, rating })} />
          </div>

          <input
            type="text"
            placeholder="Your name"
            required
            minLength={2}
            value={form.author}
            onChange={(e) => setForm({ ...form, author: e.target.value })}
            className="mt-4 w-full rounded-md border border-brand-dark/15 px-3 py-2 text-sm outline-none focus:border-brand-red"
          />
          <textarea
            placeholder="What did you think of it? (min. 10 characters)"
            required
            minLength={10}
            rows={4}
            value={form.text}
            onChange={(e) => setForm({ ...form, text: e.target.value })}
            className="mt-3 w-full resize-y rounded-md border border-brand-dark/15 px-3 py-2 text-sm outline-none focus:border-brand-red"
          />

          {error && <p className="mt-2 text-sm text-brand-red">{error}</p>}
          {done && <p className="mt-2 text-sm font-medium text-green-700">Thanks, your review is live.</p>}

          <button
            type="submit"
            disabled={submitting}
            className="mt-3 w-full rounded-md bg-brand-red py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark disabled:opacity-60"
          >
            {submitting ? 'Posting…' : 'Post Review'}
          </button>
        </form>
      </div>

      <div>
        {!data ? (
          <p className="text-sm text-brand-dark/40">Loading reviews…</p>
        ) : data.items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-brand-dark/15 px-6 py-16 text-center">
            <p className="font-heading text-lg text-brand-dark">No reviews yet</p>
            <p className="mx-auto mt-2 max-w-xs text-sm text-brand-dark/50">
              Be the first to share what you thought of this title.
            </p>
          </div>
        ) : (
          <ul className="space-y-5">
            {data.items.map((r) => (
              <li key={r.id} className="rounded-lg border border-brand-dark/10 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-cream font-heading text-sm text-brand-red">
                      {r.author?.[0]?.toUpperCase() || '?'}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-brand-dark">{r.author}</p>
                      <Stars value={r.rating} showCount={false} size={12} />
                    </div>
                  </div>
                  <span className="text-xs text-brand-dark/40">
                    {new Date(r.created_at).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </span>
                </div>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-brand-dark/75">{r.text}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
