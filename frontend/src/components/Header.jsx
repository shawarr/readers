import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCategories } from '../hooks/useCategories'
import { useCart } from '../context/CartContext'
import { useCompare } from '../context/CompareContext'
import MobileNav from './MobileNav'
import logo from '../assets/readers-logo.png'

function MegaMenu({ category, onClose }) {
  if (!category) return null
  return (
    <div
      onMouseLeave={onClose}
      className="absolute left-0 right-0 top-full z-30 border-t border-brand-dark/10 bg-white shadow-xl"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-8 gap-y-2 px-6 py-6 sm:grid-cols-3 md:grid-cols-4">
        {category.children.map((child) => (
          <Link
            key={child.id}
            to={`/category/${child.id}`}
            onClick={onClose}
            className="rounded px-2 py-1.5 text-sm text-brand-dark/80 transition-colors hover:bg-brand-cream hover:text-brand-red"
          >
            {child.name}
          </Link>
        ))}
      </div>
    </div>
  )
}

export default function Header() {
  const { tree } = useCategories()
  const { itemCount } = useCart()
  const { ids: compareIds } = useCompare()
  const [openId, setOpenId] = useState(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const navRef = useRef(null)

  useEffect(() => {
    function handleClick(e) {
      if (navRef.current && !navRef.current.contains(e.target)) setOpenId(null)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  function submitSearch(e) {
    e.preventDefault()
    if (query.trim()) {
      navigate(`/search?q=${encodeURIComponent(query.trim())}`)
      setSearchOpen(false)
      setMobileNavOpen(false)
    }
  }

  const openCategory = tree.find((c) => c.id === openId)

  return (
    <header className="sticky top-0 z-40 bg-white shadow-sm">
      <div className="border-b border-brand-dark/5 bg-brand-cream/60">
        <div className="mx-auto flex max-w-6xl items-center justify-end gap-4 px-4 py-1.5 text-xs sm:px-6">
          <Link to="/specials" className="font-semibold text-brand-red hover:underline">
            Special Offers
          </Link>
          <Link to="/contact" className="hidden text-brand-dark/60 hover:text-brand-red sm:inline">
            Contact
          </Link>
          {compareIds.length > 0 && (
            <Link to="/compare" className="text-brand-dark/60 hover:text-brand-red">
              Compare ({compareIds.length})
            </Link>
          )}
        </div>
      </div>

      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4">
        <button
          className="md:hidden"
          onClick={() => setMobileNavOpen((v) => !v)}
          aria-label="Menu"
          aria-expanded={mobileNavOpen}
        >
          <MenuIcon />
        </button>

        <Link to="/" className="shrink-0">
          <img src={logo} alt="Readers Bookshop" className="h-10 w-auto sm:h-12" />
        </Link>

        <form onSubmit={submitSearch} className="hidden flex-1 md:flex">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles, authors, ISBN…"
            className="w-full rounded-l-md border border-brand-dark/15 bg-brand-cream/40 px-4 py-2 text-sm outline-none focus:border-brand-red"
          />
          <button
            type="submit"
            className="rounded-r-md bg-brand-red px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark"
          >
            Search
          </button>
        </form>

        <div className="ml-auto flex items-center gap-4">
          <button className="md:hidden" onClick={() => setSearchOpen((v) => !v)} aria-label="Search">
            <SearchIcon />
          </button>
          <Link to="/wishlist" className="hidden sm:block" aria-label="Wishlist">
            <HeartIcon />
          </Link>
          <Link to="/account" className="hidden sm:block" aria-label="Account">
            <UserIcon />
          </Link>
          <Link to="/cart" className="relative" aria-label="Cart">
            <CartIcon />
            {itemCount > 0 && (
              <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-brand-red text-[11px] font-bold text-white">
                {itemCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {searchOpen && (
        <form onSubmit={submitSearch} className="flex gap-2 border-t border-brand-dark/10 px-4 py-3 md:hidden">
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles, authors, ISBN…"
            className="min-w-0 flex-1 rounded-md border border-brand-dark/15 px-4 py-2.5 text-sm outline-none focus:border-brand-red"
          />
          <button
            type="submit"
            className="shrink-0 rounded-md bg-brand-red px-4 py-2.5 text-sm font-semibold text-white"
          >
            Search
          </button>
        </form>
      )}

      <MobileNav open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} tree={tree} />

      <nav ref={navRef} className="relative hidden border-t border-brand-dark/10 md:block">
        <div className="mx-auto flex max-w-6xl gap-1 px-6">
          {tree.map((cat) => (
            <button
              key={cat.id}
              onMouseEnter={() => setOpenId(cat.id)}
              onClick={() => navigate(`/category/${cat.id}`)}
              className={`px-3 py-3 text-sm font-medium transition-colors ${
                openId === cat.id ? 'text-brand-red' : 'text-brand-dark/80 hover:text-brand-red'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
        <MegaMenu category={openCategory} onClose={() => setOpenId(null)} />
      </nav>
    </header>
  )
}

function MenuIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M3 6h18M3 12h18M3 18h18" />
    </svg>
  )
}
function SearchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  )
}
function HeartIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z" />
    </svg>
  )
}
function UserIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4.5 5-6 8-6s6.5 1.5 8 6" />
    </svg>
  )
}
function CartIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="9" cy="21" r="1" />
      <circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" />
    </svg>
  )
}
