import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import logo from '../assets/readers-logo.png'

function Chevron({ dir = 'right' }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={dir === 'left' ? 'rotate-180' : undefined}
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  )
}

function UserIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4.5 5-6 8-6s6.5 1.5 8 6" />
    </svg>
  )
}
function HeartIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z" />
    </svg>
  )
}
function CartIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="9" cy="21" r="1" />
      <circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" />
    </svg>
  )
}
function TagIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.6 13.4 12 22l-9-9V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" />
      <circle cx="7.5" cy="7.5" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  )
}

const ROW =
  'flex w-full items-center gap-3 rounded-md px-3 py-3.5 text-left text-[15px] text-brand-dark transition-colors active:bg-brand-cream'

function QuickAction({ to, onClose, icon, label, badge }) {
  return (
    <Link
      to={to}
      onClick={onClose}
      className="relative flex flex-1 flex-col items-center gap-1.5 rounded-lg border border-brand-dark/10 bg-white py-3 text-brand-dark transition-colors active:border-brand-red active:text-brand-red"
    >
      {icon}
      <span className="text-xs font-semibold">{label}</span>
      {badge > 0 && (
        <span className="absolute right-2 top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-red px-1 text-[10px] font-bold text-white">
          {badge}
        </span>
      )}
    </Link>
  )
}

/**
 * Drill-down category drawer. The catalogue is three levels deep in places
 * (Books > Adults & General > Cookbooks), so showing every branch at once turns
 * into an unreadable wall. Each level replaces the last, with a back button.
 */
export default function MobileNav({ open, onClose, tree }) {
  const [stack, setStack] = useState([])
  const { itemCount } = useCart()

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(e) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  // Always reopen at the top level rather than wherever the last visit ended.
  useEffect(() => {
    if (!open) setStack([])
  }, [open])

  if (!open) return null

  const current = stack[stack.length - 1] || null
  const items = current ? current.children || [] : tree
  const atRoot = !current

  return (
    <div className="fixed inset-0 z-50 md:hidden">
      <div
        className="absolute inset-0 bg-brand-dark/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="animate-slide-in-left absolute inset-y-0 left-0 flex w-[88%] max-w-sm flex-col bg-brand-cream shadow-2xl">
        <div className="flex items-center gap-3 border-b border-brand-dark/10 bg-white px-4 py-3">
          {atRoot ? (
            <Link to="/" onClick={onClose}>
              <img src={logo} alt="Readers Bookshop" className="h-9 w-auto" />
            </Link>
          ) : (
            <button
              onClick={() => setStack((s) => s.slice(0, -1))}
              className="-ml-1 flex items-center gap-1.5 rounded-md py-1.5 pl-1 pr-2 text-sm font-semibold text-brand-dark/70 active:bg-brand-cream"
            >
              <Chevron dir="left" />
              Back
            </button>
          )}
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="ml-auto flex h-9 w-9 items-center justify-center rounded-full text-brand-dark/45 active:bg-brand-cream"
          >
            ✕
          </button>
        </div>

        {/* Personal actions lead: they are what a returning customer opens the
            menu for, so they get icons and prominence instead of a text list. */}
        {atRoot && (
          <div className="space-y-3 border-b border-brand-dark/10 bg-white px-4 pb-4">
            <div className="flex gap-2">
              <QuickAction to="/account" onClose={onClose} icon={<UserIcon />} label="Account" />
              <QuickAction to="/wishlist" onClose={onClose} icon={<HeartIcon />} label="Wishlist" />
              <QuickAction to="/cart" onClose={onClose} icon={<CartIcon />} label="Cart" badge={itemCount} />
            </div>

            <Link
              to="/specials"
              onClick={onClose}
              className="flex items-center gap-3 rounded-lg bg-brand-red px-4 py-3 text-white shadow-sm transition-opacity active:opacity-90"
            >
              <TagIcon />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Special Offers</span>
                <span className="block text-xs text-white/75">Hundreds of titles discounted</span>
              </span>
              <Chevron />
            </Link>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-3">
          {atRoot ? (
            <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-brand-dark/45">
              Shop by category
            </p>
          ) : (
            <>
              <p className="px-3 pb-1 pt-1 font-heading text-lg text-brand-dark">{current.name}</p>
              <Link
                to={`/category/${current.id}`}
                onClick={onClose}
                className={`${ROW} font-semibold text-brand-red`}
              >
                View all in {current.name}
              </Link>
              <div className="my-2 border-t border-brand-dark/10" />
            </>
          )}

          {items.map((cat) =>
            cat.children?.length > 0 ? (
              <button key={cat.id} onClick={() => setStack((s) => [...s, cat])} className={ROW}>
                <span className="min-w-0 flex-1">{cat.name}</span>
                <span className="shrink-0 text-brand-dark/30">
                  <Chevron />
                </span>
              </button>
            ) : (
              <Link key={cat.id} to={`/category/${cat.id}`} onClick={onClose} className={ROW}>
                {cat.name}
              </Link>
            )
          )}
        </div>

        {atRoot && (
          <div className="border-t border-brand-dark/10 bg-white px-4 py-3">
            <Link
              to="/contact"
              onClick={onClose}
              className="text-xs font-medium text-brand-dark/55 active:text-brand-red"
            >
              Contact Us
            </Link>
            <span className="px-2 text-brand-dark/20">·</span>
            <Link
              to="/info/about"
              onClick={onClose}
              className="text-xs font-medium text-brand-dark/55 active:text-brand-red"
            >
              About
            </Link>
            <span className="px-2 text-brand-dark/20">·</span>
            <Link
              to="/sitemap"
              onClick={onClose}
              className="text-xs font-medium text-brand-dark/55 active:text-brand-red"
            >
              Site Map
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
