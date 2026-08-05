import { Link } from 'react-router-dom'
import { useCategories } from '../hooks/useCategories'

const ACCOUNT_LINKS = [
  { to: '/account', label: 'My Account' },
  { to: '/account?tab=orders', label: 'Order History' },
  { to: '/account?tab=addresses', label: 'Address Book' },
  { to: '/account?tab=profile', label: 'Account Information' },
  { to: '/wishlist', label: 'Wish List' },
]

const INFO_LINKS = [
  { to: '/info/about', label: 'About Us' },
  { to: '/info/privacy', label: 'Security and Privacy' },
  { to: '/info/terms', label: 'Terms & Conditions' },
  { to: '/special-order', label: 'Special Orders' },
  { to: '/contact', label: 'Contact Us' },
]

const SHOP_LINKS = [
  { to: '/cart', label: 'Shopping Cart' },
  { to: '/checkout', label: 'Checkout' },
  { to: '/search', label: 'Search' },
  { to: '/compare', label: 'Compare Products' },
  { to: '/specials', label: 'Special Offers' },
]

function LinkList({ title, links }) {
  return (
    <section>
      <h2 className="font-heading text-lg text-brand-dark">{title}</h2>
      <ul className="mt-3 space-y-1.5 text-sm">
        {links.map((l) => (
          <li key={l.to + l.label}>
            <Link to={l.to} className="text-brand-dark/70 hover:text-brand-red">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function SiteMap() {
  const { tree } = useCategories()

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 md:py-16">
      <nav className="mb-4 text-xs text-brand-dark/50">
        <Link to="/" className="hover:text-brand-red">Home</Link>
        {' / '}
        <span>Site Map</span>
      </nav>

      <h1 className="font-heading text-3xl text-brand-dark">Site Map</h1>

      <div className="mt-10 grid gap-10 md:grid-cols-3">
        <div className="md:col-span-2">
          <h2 className="font-heading text-lg text-brand-dark">Categories</h2>
          <div className="mt-3 grid gap-6 sm:grid-cols-2">
            {tree.map((top) => (
              <div key={top.id}>
                <Link to={`/category/${top.id}`} className="text-sm font-semibold text-brand-dark hover:text-brand-red">
                  {top.name}
                </Link>
                {top.children?.length > 0 && (
                  <ul className="mt-1.5 space-y-1 border-l border-brand-dark/10 pl-3 text-sm">
                    {top.children.map((child) => (
                      <li key={child.id}>
                        <Link to={`/category/${child.id}`} className="text-brand-dark/65 hover:text-brand-red">
                          {child.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-9">
          <LinkList title="Shop" links={SHOP_LINKS} />
          <LinkList title="My Account" links={ACCOUNT_LINKS} />
          <LinkList title="Information" links={INFO_LINKS} />
        </div>
      </div>
    </div>
  )
}
