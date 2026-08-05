import { useCallback, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { adminApi } from './api'
import { Button, Field, Notice, inputClass } from './ui'
import Dashboard from './pages/Dashboard'
import Orders from './pages/Orders'
import OrderDetail from './pages/OrderDetail'
import Reviews from './pages/Reviews'
import Coupons from './pages/Coupons'
import Products from './pages/Products'
import Inbox from './pages/Inbox'
import SpecialRequests from './pages/SpecialRequests'
import Settings from './pages/Settings'

const NAV = [
  { to: '/admin', end: true, label: 'Dashboard' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/special-orders', label: 'Special orders' },
  { to: '/admin/reviews', label: 'Reviews' },
  { to: '/admin/products', label: 'Catalogue' },
  { to: '/admin/coupons', label: 'Coupons' },
  { to: '/admin/inbox', label: 'Inbox' },
  // Holds live API credentials, so it mirrors the server's admin-only check.
  { to: '/admin/settings', label: 'Settings', adminOnly: true },
]

function AdminLogin({ onAuthed }) {
  const [form, setForm] = useState({ username: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      onAuthed(await adminApi.login(form.username, form.password))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900 px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-2xl">
        <p className="font-heading text-xs uppercase tracking-[0.25em] text-brand-red">Readers Bookshop</p>
        <h1 className="font-heading mt-2 text-2xl text-slate-900">Staff sign in</h1>
        <p className="mt-1 text-sm text-slate-500">Shop administration</p>

        <div className="mt-6 space-y-4">
          <Field label="Username">
            <input
              type="text"
              required
              autoFocus
              autoComplete="username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Password">
            <input
              type="password"
              required
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Notice>{error}</Notice>
          <Button type="submit" variant="primary" disabled={busy} className="w-full">
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </div>
      </form>
    </div>
  )
}

export default function AdminApp() {
  const [staff, setStaff] = useState(null)
  const [checked, setChecked] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    adminApi
      .me()
      .then(setStaff)
      .catch(() => {})
      .finally(() => setChecked(true))
  }, [])

  const signOut = useCallback(async () => {
    await adminApi.logout().catch(() => {})
    setStaff(null)
    navigate('/admin')
  }, [navigate])

  // A session can expire while the tab sits open; drop straight back to the
  // login screen instead of leaving dead pages behind.
  const handleAuthError = useCallback((err) => {
    if (err?.status === 401) setStaff(null)
  }, [])

  if (!checked) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-900 text-slate-400">Loading…</div>
  }

  if (!staff) return <AdminLogin onAuthed={setStaff} />

  const linkClass = ({ isActive }) =>
    `block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
    }`

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside className="bg-slate-900 lg:flex lg:w-60 lg:shrink-0 lg:flex-col print:hidden">
        <div className="flex items-center gap-3 px-4 py-4">
          <div>
            <p className="font-heading text-sm text-white">Readers</p>
            <p className="text-[11px] uppercase tracking-widest text-brand-red">Admin</p>
          </div>
          <button
            onClick={() => setNavOpen((v) => !v)}
            className="ml-auto rounded-lg px-3 py-2 text-slate-300 lg:hidden"
            aria-label="Menu"
            aria-expanded={navOpen}
          >
            ☰
          </button>
        </div>

        <nav className={`space-y-1 px-3 pb-4 ${navOpen ? 'block' : 'hidden'} lg:block`}>
          {NAV.filter((item) => !item.adminOnly || staff.role === 'admin').map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setNavOpen(false)}
              className={linkClass}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className={`mt-auto border-t border-white/10 px-4 py-4 ${navOpen ? 'block' : 'hidden'} lg:block`}>
          <p className="truncate text-sm font-medium text-white">{staff.name}</p>
          <p className="truncate text-xs text-slate-400">{staff.email}</p>
          <span className="mt-1 inline-block rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-300">
            {staff.role}
          </span>
          <div className="mt-3 flex flex-col gap-2">
            <a href="/" className="text-xs text-slate-400 hover:text-white">
              View storefront →
            </a>
            <button onClick={signOut} className="text-left text-xs text-slate-400 hover:text-white">
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <Routes>
          <Route path="/" element={<Dashboard onAuthError={handleAuthError} />} />
          <Route path="/orders" element={<Orders onAuthError={handleAuthError} />} />
          <Route path="/orders/:id" element={<OrderDetail onAuthError={handleAuthError} />} />
          <Route path="/special-orders" element={<SpecialRequests onAuthError={handleAuthError} />} />
          <Route path="/reviews" element={<Reviews onAuthError={handleAuthError} />} />
          <Route path="/products" element={<Products onAuthError={handleAuthError} />} />
          <Route path="/coupons" element={<Coupons onAuthError={handleAuthError} />} />
          <Route path="/inbox" element={<Inbox onAuthError={handleAuthError} />} />
          <Route path="/settings" element={<Settings onAuthError={handleAuthError} />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  )
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4 print:hidden">
      <div>
        <h1 className="font-heading text-xl text-slate-900">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </header>
  )
}
