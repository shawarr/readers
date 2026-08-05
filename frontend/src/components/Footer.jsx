import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'

function NewsletterForm() {
  const [email, setEmail] = useState('')
  const [state, setState] = useState({ status: 'idle', message: '' })

  async function submit(e) {
    e.preventDefault()
    setState({ status: 'saving', message: '' })
    try {
      const res = await api.newsletter(email)
      setState({ status: 'done', message: res.message })
      setEmail('')
    } catch (err) {
      setState({ status: 'error', message: err.message })
    }
  }

  if (state.status === 'done') {
    return <p className="mt-3 text-sm text-brand-gold">{state.message}</p>
  }

  return (
    <form className="mt-3" onSubmit={submit}>
      <div className="flex">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email"
          className="w-full min-w-0 rounded-l-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none placeholder:text-white/40 focus:border-brand-gold"
        />
        <button
          type="submit"
          disabled={state.status === 'saving'}
          className="shrink-0 rounded-r-md bg-brand-red px-3 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark disabled:opacity-60"
        >
          {state.status === 'saving' ? '…' : 'Join'}
        </button>
      </div>
      {state.status === 'error' && <p className="mt-2 text-xs text-brand-red">{state.message}</p>}
    </form>
  )
}

export default function Footer() {
  return (
    <footer className="mt-16 bg-brand-dark text-brand-cream/70">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-6 py-12 sm:grid-cols-3 lg:grid-cols-5">
        <div className="col-span-2 sm:col-span-3 lg:col-span-1">
          <h3 className="font-heading text-xl font-bold text-white">Readers</h3>
          <p className="mt-3 text-sm leading-relaxed">
            Building 5, Issa An-Nouri St.
            <br />
            7th Circle, Amman, Jordan
            <br />
            <a href="tel:+96265828488" className="hover:text-brand-gold">+962 6 582 8488</a>
            <br />
            <a href="mailto:support@readers.jo" className="hover:text-brand-gold">support@readers.jo</a>
          </p>
          <p className="mt-3 text-sm">
            Instagram: <span className="text-brand-cream/90">@readersjordan</span>
          </p>
        </div>

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wide text-white/90">Shop</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/category/59" className="hover:text-brand-gold">Books</Link></li>
            <li><Link to="/category/60" className="hover:text-brand-gold">Toys</Link></li>
            <li><Link to="/category/62" className="hover:text-brand-gold">Stationery</Link></li>
            <li><Link to="/category/61" className="hover:text-brand-gold">Gadgets &amp; Accessories</Link></li>
            <li><Link to="/specials" className="hover:text-brand-gold">Special Offers</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wide text-white/90">Account</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/account" className="hover:text-brand-gold">My Account</Link></li>
            <li><Link to="/account?tab=orders" className="hover:text-brand-gold">Order History</Link></li>
            <li><Link to="/wishlist" className="hover:text-brand-gold">Wish List</Link></li>
            <li><Link to="/cart" className="hover:text-brand-gold">Cart</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wide text-white/90">Information</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/info/about" className="hover:text-brand-gold">About Us</Link></li>
            <li><Link to="/info/privacy" className="hover:text-brand-gold">Security &amp; Privacy</Link></li>
            <li><Link to="/info/terms" className="hover:text-brand-gold">Terms &amp; Conditions</Link></li>
            <li><Link to="/special-order" className="hover:text-brand-gold">Special Orders</Link></li>
            <li><Link to="/contact" className="hover:text-brand-gold">Contact Us</Link></li>
            <li><Link to="/sitemap" className="hover:text-brand-gold">Site Map</Link></li>
          </ul>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <h4 className="text-sm font-semibold uppercase tracking-wide text-white/90">Newsletter</h4>
          <p className="mt-3 text-sm">Get notified about new titles and offers.</p>
          <NewsletterForm />
        </div>
      </div>

      <div className="border-t border-white/10 px-6 py-4 text-center text-xs text-white/40">
        © {new Date().getFullYear()} Readers Bookshop. Prototype renovation, not the live store.
      </div>
    </footer>
  )
}
