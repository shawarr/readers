import { useMemo } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useCategories } from '../hooks/useCategories'
import { categoryPath } from '../utils/categoryTree'
import ProductBrowser from '../components/ProductBrowser'

export default function Category() {
  const { id } = useParams()
  const { flat } = useCategories()

  const category = flat.find((c) => c.id === Number(id))
  const path = categoryPath(flat, id)
  const subcategories = flat.filter((c) => c.parent_id === Number(id))

  const baseParams = useMemo(() => ({ category_id: Number(id) }), [id])

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <nav className="mb-4 flex flex-wrap items-center gap-x-1 text-xs text-brand-dark/50">
        <Link to="/" className="hover:text-brand-red">Home</Link>
        {path.map((c) => (
          <span key={c.id} className="flex items-center gap-x-1">
            <span aria-hidden="true">/</span>
            <Link to={`/category/${c.id}`} className="hover:text-brand-red">{c.name}</Link>
          </span>
        ))}
      </nav>

      {/* On mobile these sit above the results rather than inside the collapsed
          filter panel: moving between subcategories is navigation, not filtering. */}
      {subcategories.length > 0 && (
        <div className="-mx-4 mb-5 md:hidden">
          <div className="flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {subcategories.map((c) => (
              <Link
                key={c.id}
                to={`/category/${c.id}`}
                className="shrink-0 snap-start whitespace-nowrap rounded-full border border-brand-dark/15 bg-white px-3.5 py-2 text-sm text-brand-dark/80 active:border-brand-red active:text-brand-red"
              >
                {c.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      <ProductBrowser
        baseParams={baseParams}
        heading={
          <h1 className="font-heading text-xl text-brand-dark sm:text-2xl">{category?.name || 'Category'}</h1>
        }
        sidebarExtra={
          subcategories.length > 0 ? (
            <div className="mb-6 hidden md:block">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-dark/50">
                Refine by category
              </h3>
              <ul className="space-y-1 text-sm">
                {subcategories.map((c) => (
                  <li key={c.id}>
                    <Link
                      to={`/category/${c.id}`}
                      className="block rounded px-2 py-1 text-brand-dark/75 transition-colors hover:bg-brand-cream hover:text-brand-red"
                    >
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null
        }
      />
    </div>
  )
}
