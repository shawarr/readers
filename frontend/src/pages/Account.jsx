import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, formatJOD } from '../api'

const inputClass =
  'w-full rounded-md border border-brand-dark/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-red'

function Notice({ kind = 'success', children }) {
  if (!children) return null
  const styles = kind === 'error' ? 'bg-brand-red/10 text-brand-red' : 'bg-green-50 text-green-800'
  return <p className={`mt-3 rounded-md px-3 py-2 text-sm ${styles}`}>{children}</p>
}

function statusStyle(status) {
  const s = String(status || '').toLowerCase()
  if (s.includes('cancel')) return 'bg-brand-dark/10 text-brand-dark/50'
  if (s.includes('pending') || s.includes('process')) return 'bg-brand-gold/20 text-brand-gold'
  return 'bg-green-100 text-green-700'
}

/* ---------------- auth gate ---------------- */

function AuthPanel({ onAuthed }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '', telephone: '', newsletter: false })
  const [agree, setAgree] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setError('')
    try {
      const user =
        mode === 'login'
          ? await api.login(form.email, form.password)
          : await api.register({
              name: form.name,
              email: form.email,
              password: form.password,
              telephone: form.telephone || null,
              newsletter: form.newsletter,
            })
      onAuthed(user)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 md:py-20">
      <div className="grid overflow-hidden rounded-lg border border-brand-dark/10 bg-white shadow-sm md:grid-cols-2">
        <div className="hidden flex-col justify-center bg-brand-dark px-10 py-14 text-brand-cream md:flex">
          <p className="font-heading text-xs uppercase tracking-[0.25em] text-brand-gold">Readers Bookshop</p>
          <h2 className="font-heading mt-5 text-3xl leading-tight">Welcome back to your reading life.</h2>
          <p className="mt-4 text-sm leading-relaxed text-brand-cream/70">
            Sign in to track your orders, save delivery addresses, keep a running wishlist, and pick up right
            where you left off.
          </p>
        </div>

        <div className="px-6 py-9 sm:px-12 sm:py-12">
          <h1 className="font-heading text-2xl text-brand-dark">
            {mode === 'login' ? 'Log In' : 'Create Account'}
          </h1>
          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <>
                <input type="text" placeholder="Full name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
                <input type="tel" placeholder="Telephone" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} className={inputClass} />
              </>
            )}
            <input type="email" placeholder="Email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
            <input type="password" placeholder="Password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={inputClass} />

            {mode === 'register' && (
              <>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-brand-dark/70">
                  <input type="checkbox" checked={form.newsletter} onChange={(e) => setForm({ ...form, newsletter: e.target.checked })} className="accent-brand-red" />
                  Subscribe to the newsletter
                </label>
                <label className="flex cursor-pointer items-start gap-2 text-sm text-brand-dark/70">
                  <input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 accent-brand-red" />
                  <span>
                    I have read and agree to the{' '}
                    <Link to="/info/privacy" className="text-brand-red hover:underline">Security &amp; Privacy</Link> policy
                  </span>
                </label>
              </>
            )}

            {error && <p className="text-sm text-brand-red">{error}</p>}
            <button type="submit" className="w-full rounded-md bg-brand-red py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark">
              {mode === 'login' ? 'Log In' : 'Create Account'}
            </button>
          </form>
          <button
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login')
              setError('')
            }}
            className="mt-4 text-sm text-brand-dark/60 hover:text-brand-red"
          >
            {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Log in'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ---------------- tabs ---------------- */

function ProfileTab({ user, onUpdate }) {
  const [form, setForm] = useState({
    name: user.name,
    telephone: user.telephone || '',
    newsletter: !!user.newsletter,
  })
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const [pw, setPw] = useState({ current_password: '', new_password: '' })
  const [pwMsg, setPwMsg] = useState('')
  const [pwErr, setPwErr] = useState('')

  async function saveProfile(e) {
    e.preventDefault()
    setMsg('')
    setErr('')
    try {
      const updated = await api.updateProfile({ ...form, telephone: form.telephone || null })
      onUpdate(updated)
      setMsg('Your details have been saved.')
    } catch (e2) {
      setErr(e2.message)
    }
  }

  async function savePassword(e) {
    e.preventDefault()
    setPwMsg('')
    setPwErr('')
    try {
      const res = await api.changePassword(pw)
      setPwMsg(res.message || 'Password updated.')
      setPw({ current_password: '', new_password: '' })
    } catch (e2) {
      setPwErr(e2.message)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={saveProfile} className="rounded-lg border border-brand-dark/10 bg-white p-5">
        <h2 className="font-heading text-lg text-brand-dark">Account information</h2>
        <div className="mt-4 space-y-3">
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} placeholder="Full name" className={inputClass} />
          <input value={user.email} disabled className={`${inputClass} cursor-not-allowed bg-brand-cream/60 text-brand-dark/50`} />
          <input value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} placeholder="Telephone" className={inputClass} />
          <label className="flex cursor-pointer items-center gap-2 text-sm text-brand-dark/70">
            <input type="checkbox" checked={form.newsletter} onChange={(e) => setForm({ ...form, newsletter: e.target.checked })} className="accent-brand-red" />
            Subscribe to the newsletter
          </label>
        </div>
        <Notice kind="error">{err}</Notice>
        <Notice>{msg}</Notice>
        <button type="submit" className="mt-4 rounded-md bg-brand-red px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark">
          Save changes
        </button>
      </form>

      <form onSubmit={savePassword} className="h-fit rounded-lg border border-brand-dark/10 bg-white p-5">
        <h2 className="font-heading text-lg text-brand-dark">Change password</h2>
        <div className="mt-4 space-y-3">
          <input type="password" required value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} placeholder="Current password" className={inputClass} />
          <input type="password" required minLength={6} value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} placeholder="New password (min. 6 characters)" className={inputClass} />
        </div>
        <Notice kind="error">{pwErr}</Notice>
        <Notice>{pwMsg}</Notice>
        <button type="submit" className="mt-4 rounded-md border border-brand-dark/15 px-5 py-2.5 text-sm font-semibold text-brand-dark transition-colors hover:border-brand-red hover:text-brand-red">
          Update password
        </button>
      </form>
    </div>
  )
}

const EMPTY_ADDRESS = {
  first_name: '',
  last_name: '',
  telephone: '',
  address_1: '',
  address_2: '',
  city: 'Amman',
  area: '',
  postcode: '',
  country: 'Jordan',
  is_default: false,
}

function AddressesTab() {
  const [rows, setRows] = useState(null)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_ADDRESS)
  const [err, setErr] = useState('')

  const load = () => api.addresses().then(setRows).catch(() => setRows([]))
  useEffect(() => {
    load()
  }, [])

  function startNew() {
    setEditing('new')
    setForm(EMPTY_ADDRESS)
    setErr('')
  }

  function startEdit(a) {
    setEditing(a.id)
    setForm({ ...EMPTY_ADDRESS, ...a })
    setErr('')
  }

  async function save(e) {
    e.preventDefault()
    setErr('')
    try {
      const payload = { ...form, telephone: form.telephone || null, address_2: form.address_2 || null, area: form.area || null, postcode: form.postcode || null }
      if (editing === 'new') await api.createAddress(payload)
      else await api.updateAddress(editing, payload)
      setEditing(null)
      load()
    } catch (e2) {
      setErr(e2.message)
    }
  }

  async function remove(id) {
    await api.deleteAddress(id)
    load()
  }

  if (rows === null) return <p className="text-sm text-brand-dark/40">Loading addresses…</p>

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-heading text-lg text-brand-dark">Address book</h2>
        {editing === null && (
          <button onClick={startNew} className="rounded-md bg-brand-dark px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-slate">
            Add address
          </button>
        )}
      </div>

      {editing !== null && (
        <form onSubmit={save} className="mb-5 rounded-lg border border-brand-dark/10 bg-white p-5">
          <h3 className="font-heading text-base text-brand-dark">
            {editing === 'new' ? 'New address' : 'Edit address'}
          </h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input required placeholder="First name" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} className={inputClass} />
            <input required placeholder="Last name" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} className={inputClass} />
            <input placeholder="Telephone" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} className={inputClass} />
            <input placeholder="Postcode" value={form.postcode} onChange={(e) => setForm({ ...form, postcode: e.target.value })} className={inputClass} />
            <div className="sm:col-span-2">
              <input required placeholder="Address" value={form.address_1} onChange={(e) => setForm({ ...form, address_1: e.target.value })} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <input placeholder="Apartment, floor (optional)" value={form.address_2} onChange={(e) => setForm({ ...form, address_2: e.target.value })} className={inputClass} />
            </div>
            <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={inputClass} />
            <input placeholder="Area" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className={inputClass} />
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-brand-dark/70">
            <input type="checkbox" checked={form.is_default} onChange={(e) => setForm({ ...form, is_default: e.target.checked })} className="accent-brand-red" />
            Use as my default delivery address
          </label>
          <Notice kind="error">{err}</Notice>
          <div className="mt-4 flex gap-2">
            <button type="submit" className="rounded-md bg-brand-red px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark">
              Save address
            </button>
            <button type="button" onClick={() => setEditing(null)} className="rounded-md border border-brand-dark/15 px-5 py-2.5 text-sm font-semibold text-brand-dark/70 transition-colors hover:text-brand-red">
              Cancel
            </button>
          </div>
        </form>
      )}

      {rows.length === 0 && editing === null ? (
        <div className="rounded-lg border border-dashed border-brand-dark/15 px-6 py-14 text-center text-sm text-brand-dark/50">
          No saved addresses yet. Add one to speed up checkout.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {rows.map((a) => (
            <div key={a.id} className="rounded-lg border border-brand-dark/10 bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-brand-dark">
                  {a.first_name} {a.last_name}
                </p>
                {a.is_default && (
                  <span className="rounded-full bg-brand-gold/20 px-2 py-0.5 text-[11px] font-semibold text-brand-gold">
                    Default
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm leading-relaxed text-brand-dark/60">
                {a.address_1}
                {a.address_2 ? `, ${a.address_2}` : ''}
                <br />
                {[a.area, a.city, a.postcode].filter(Boolean).join(', ')}
                <br />
                {a.country}
                {a.telephone ? ` · ${a.telephone}` : ''}
              </p>
              <div className="mt-3 flex gap-3 text-xs font-semibold">
                <button onClick={() => startEdit(a)} className="text-brand-dark/60 hover:text-brand-red">Edit</button>
                <button onClick={() => remove(a.id)} className="text-brand-dark/60 hover:text-brand-red">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function OrdersTab() {
  const [orders, setOrders] = useState(null)

  useEffect(() => {
    api.orders().then(setOrders).catch(() => setOrders([]))
  }, [])

  if (orders === null) return <p className="text-sm text-brand-dark/40">Loading orders…</p>

  if (orders.length === 0) {
    return (
      <div className="rounded-lg border border-brand-dark/10 bg-white px-6 py-14 text-center">
        <p className="text-sm text-brand-dark/50">No orders yet. Your past purchases will show up here.</p>
        <Link to="/" className="mt-3 inline-block text-sm font-semibold text-brand-red hover:underline">
          Start shopping
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {orders.map((o) => (
        <div key={o.id} className="rounded-lg border border-brand-dark/10 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-dark/10 pb-3">
            <div>
              <p className="text-sm font-semibold text-brand-dark">Order #{o.id}</p>
              <p className="text-xs text-brand-dark/50">
                {new Date(o.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                {o.shipping_method ? ` · ${o.shipping_method}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${statusStyle(o.status)}`}>
                {o.status}
              </span>
              <span className="text-sm font-semibold text-brand-dark">{formatJOD(o.total)}</span>
            </div>
          </div>
          <ul className="mt-3 space-y-1.5 text-sm text-brand-dark/70">
            {o.items.map((item, i) => (
              <li key={i} className="flex justify-between gap-4">
                <span className="line-clamp-1">{item.qty}× {item.title}</span>
                <span className="shrink-0 text-brand-dark/50">{formatJOD(item.price * item.qty)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 text-xs font-semibold">
            <Link to={`/order/${o.id}`} className="text-brand-red hover:underline">View details</Link>
          </div>
        </div>
      ))}
    </div>
  )
}


/* ---------------- page ---------------- */

const TABS = [
  { key: 'orders', label: 'Orders' },
  { key: 'addresses', label: 'Addresses' },
  { key: 'profile', label: 'Profile' },
]

export default function Account() {
  const [user, setUser] = useState(null)
  const [checked, setChecked] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = TABS.some((t) => t.key === searchParams.get('tab')) ? searchParams.get('tab') : 'orders'

  useEffect(() => {
    api.me().then(setUser).catch(() => {}).finally(() => setChecked(true))
  }, [])

  async function logout() {
    await api.logout()
    setUser(null)
  }

  if (!checked) {
    return <div className="mx-auto max-w-md px-6 py-24 text-center text-brand-dark/40">Loading…</div>
  }

  if (!user) return <AuthPanel onAuthed={setUser} />

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 md:py-16">
      <h1 className="font-heading text-2xl text-brand-dark sm:text-3xl">My Account</h1>

      <div className="mt-6 grid gap-6 md:mt-8 md:grid-cols-[260px_1fr] md:items-start md:gap-8">
        <div className="h-fit rounded-lg border border-brand-dark/10 bg-white p-5 sm:p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-cream font-heading text-lg text-brand-red">
            {user.name?.[0]?.toUpperCase() || '?'}
          </div>
          <p className="mt-4 font-heading text-lg text-brand-dark">{user.name}</p>
          <p className="mt-1 break-words text-sm text-brand-dark/50">{user.email}</p>

          <nav className="-mx-5 mt-5 flex gap-1 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:block md:space-y-1 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setSearchParams(t.key === 'orders' ? {} : { tab: t.key })}
                className={`shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-left text-sm font-medium transition-colors md:block md:w-full ${
                  tab === t.key ? 'bg-brand-red/10 text-brand-red' : 'text-brand-dark/70 hover:bg-brand-cream'
                }`}
              >
                {t.label}
              </button>
            ))}
            <Link to="/wishlist" className="shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-brand-dark/70 transition-colors hover:bg-brand-cream md:block">
              Wishlist
            </Link>
          </nav>

          <button
            onClick={logout}
            className="mt-5 w-full rounded-md border border-brand-dark/15 px-5 py-2.5 text-sm font-semibold text-brand-dark transition-colors hover:bg-brand-cream"
          >
            Log out
          </button>
        </div>

        <div>
          {tab === 'orders' && <OrdersTab />}
          {tab === 'addresses' && <AddressesTab />}
          {tab === 'profile' && <ProfileTab user={user} onUpdate={setUser} />}
        </div>
      </div>
    </div>
  )
}
