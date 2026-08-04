import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import HeroCarousel from '../components/HeroCarousel'
import ProductCarousel from '../components/ProductCarousel'
import QuickView from '../components/QuickView'

export default function Home() {
  const [sections, setSections] = useState(null)
  const [quickViewId, setQuickViewId] = useState(null)

  useEffect(() => {
    Promise.all([
      api.products({ category_id: 141, page_size: 16 }), // New Titles
      api.products({ category_id: 142, page_size: 16 }), // Readers Recommends
      api.products({ category_id: 143, page_size: 16 }), // BookTok
      api.products({ on_sale: true, page_size: 16 }),
      api.products({ sort: 'rating', page_size: 16 }),
    ])
      .then(([newTitles, recommends, bookTok, sale, topRated]) => {
        setSections({
          newTitles: newTitles.items,
          recommends: recommends.items,
          bookTok: bookTok.items,
          sale: sale.items,
          topRated: topRated.items.filter((p) => p.rating_count > 0),
        })
      })
      .catch(() => setSections({ newTitles: [], recommends: [], bookTok: [], sale: [], topRated: [] }))
  }, [])

  return (
    <div>
      <HeroCarousel />

      <section className="mx-auto grid max-w-6xl grid-cols-2 gap-3 px-4 py-6 sm:gap-4 sm:px-6 sm:py-8 md:grid-cols-4">
        {[
          { id: 59, name: 'Books', short: 'Books', color: 'bg-brand-red' },
          { id: 60, name: 'Toys', short: 'Toys', color: 'bg-brand-gold' },
          { id: 62, name: 'Stationery', short: 'Stationery', color: 'bg-brand-slate' },
          { id: 61, name: 'Gadgets & Accessories', short: 'Gadgets', color: 'bg-brand-dark' },
        ].map((c) => (
          <Link
            key={c.id}
            to={`/category/${c.id}`}
            className="group flex items-center justify-between gap-2 overflow-hidden rounded-lg border border-brand-dark/10 bg-white p-3.5 transition-all hover:-translate-y-0.5 hover:shadow-md sm:p-4"
          >
            {/* The full name only fits once the tiles go quarter-width. */}
            <span className="font-heading text-base text-brand-dark sm:hidden">{c.short}</span>
            <span className="hidden font-heading text-brand-dark sm:inline sm:text-lg">{c.name}</span>
            <span
              className={`h-6 w-6 shrink-0 rounded-full sm:h-8 sm:w-8 ${c.color} opacity-80 transition-transform group-hover:scale-110`}
            />
          </Link>
        ))}
      </section>

      {sections ? (
        <>
          <ProductCarousel title="New Titles" subtitle="Just landed on our shelves" products={sections.newTitles} viewAllHref="/category/141" onQuickView={setQuickViewId} />
          <ProductCarousel title="Readers Recommends" subtitle="Staff picks worth the hype" products={sections.recommends} viewAllHref="/category/142" onQuickView={setQuickViewId} />
          <ProductCarousel title="On Sale" subtitle="Great reads, better prices" products={sections.sale} viewAllHref="/specials" onQuickView={setQuickViewId} />
          <ProductCarousel title="BookTok Favorites" subtitle="What everyone's talking about" products={sections.bookTok} viewAllHref="/category/143" onQuickView={setQuickViewId} />
          <ProductCarousel title="Top Rated" subtitle="Highest rated by our readers" products={sections.topRated} onQuickView={setQuickViewId} />
        </>
      ) : (
        <div className="mx-auto max-w-6xl px-6 py-16 text-center text-brand-dark/40">Loading…</div>
      )}

      <QuickView productId={quickViewId} open={quickViewId !== null} onClose={() => setQuickViewId(null)} />
    </div>
  )
}
