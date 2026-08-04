import { useEffect, useState } from 'react'
import { api } from '../api'
import Modal from './Modal'

const STORAGE_KEY = 'readers.newsletter.dismissed'
const DELAY_MS = 12000

export default function NewsletterPopup() {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [state, setState] = useState({ status: 'idle', message: '' })

  useEffect(() => {
    let dismissed = false
    try {
      dismissed = localStorage.getItem(STORAGE_KEY) === '1'
    } catch {
      // storage unavailable, so treat as not dismissed but still only show once per load
    }
    if (dismissed) return
    const timer = setTimeout(() => setOpen(true), DELAY_MS)
    return () => clearTimeout(timer)
  }, [])

  function dismiss() {
    setOpen(false)
    try {
      localStorage.setItem(STORAGE_KEY, '1')
    } catch {
      // ignore
    }
  }

  async function submit(e) {
    e.preventDefault()
    setState({ status: 'saving', message: '' })
    try {
      const res = await api.newsletter(email)
      setState({ status: 'done', message: res.message })
      setTimeout(dismiss, 2200)
    } catch (err) {
      setState({ status: 'error', message: err.message })
    }
  }

  return (
    <Modal open={open} onClose={dismiss} labelledBy="newsletter-title" className="max-w-md">
      <div className="relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 15%, #eeb900 0%, transparent 45%), radial-gradient(circle at 85% 80%, #E11923 0%, transparent 50%)',
          }}
        />
        <button
          onClick={dismiss}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full text-brand-dark/40 transition-colors hover:text-brand-red"
        >
          ✕
        </button>

        <div className="relative px-7 py-9 text-center">
          <p className="font-heading text-xs uppercase tracking-[0.25em] text-brand-gold">
            Readers Bookshop
          </p>
          <h2 id="newsletter-title" className="font-heading mt-3 text-2xl leading-tight text-brand-dark">
            New titles, before everyone else.
          </h2>
          <p className="mx-auto mt-2 max-w-xs text-sm text-brand-dark/60">
            Join the newsletter for new arrivals, staff picks and the occasional offer. No spam, unsubscribe
            any time.
          </p>

          {state.status === 'done' ? (
            <p className="mt-6 rounded-md bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
              {state.message}
            </p>
          ) : (
            <form onSubmit={submit} className="mt-6">
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="min-w-0 flex-1 rounded-md border border-brand-dark/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-red"
                />
                <button
                  type="submit"
                  disabled={state.status === 'saving'}
                  className="shrink-0 rounded-md bg-brand-red px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark disabled:opacity-60"
                >
                  {state.status === 'saving' ? 'Joining…' : 'Join'}
                </button>
              </div>
              {state.status === 'error' && (
                <p className="mt-2 text-sm text-brand-red">{state.message}</p>
              )}
            </form>
          )}

          <button onClick={dismiss} className="mt-4 text-xs text-brand-dark/40 hover:text-brand-dark/70">
            No thanks
          </button>
        </div>
      </div>
    </Modal>
  )
}
