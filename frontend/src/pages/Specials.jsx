import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import ProductBrowser from '../components/ProductBrowser'

export default function Specials() {
  const baseParams = useMemo(() => ({ on_sale: true }), [])

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <nav className="mb-4 text-xs text-brand-dark/50">
        <Link to="/" className="hover:text-brand-red">Home</Link>
        {' / '}
        <span>Special Offers</span>
      </nav>

      <ProductBrowser
        baseParams={baseParams}
        heading={<h1 className="font-heading text-2xl text-brand-dark">Special Offers</h1>}
        subheading="currently discounted"
      />
    </div>
  )
}
