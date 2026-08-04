import { useCallback, useEffect, useState } from 'react'
import useEmblaCarousel from 'embla-carousel-react'
import { Link } from 'react-router-dom'
import ProductCard from './ProductCard'

/**
 * `inset` controls whether the section supplies its own page gutters. Set it false
 * when rendering inside a container that already has them (e.g. the product page).
 */
export default function ProductCarousel({ title, subtitle, products, viewAllHref, onQuickView, inset = true }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    align: 'start',
    dragFree: false,
    containScroll: false, // containScroll would clamp the ends and defeat looping
    duration: 22,
  })
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  // With loop on these stay true, so the fades sit permanently at both edges.
  // They still resolve to false when a rail has too few cards for Embla to loop,
  // which correctly hides the fades on short rails.
  const onSelect = useCallback((api) => {
    setCanPrev(api.canScrollPrev())
    setCanNext(api.canScrollNext())
  }, [])

  useEffect(() => {
    if (!emblaApi) return
    onSelect(emblaApi)
    emblaApi.on('select', onSelect)
    emblaApi.on('reInit', onSelect)
    return () => {
      emblaApi.off('select', onSelect)
      emblaApi.off('reInit', onSelect)
    }
  }, [emblaApi, onSelect])

  if (!products.length) return null

  const arrowClass =
    'hidden h-9 w-9 items-center justify-center rounded-full border border-brand-dark/15 text-brand-dark/60 transition-colors hover:border-brand-red hover:text-brand-red disabled:opacity-30 disabled:hover:border-brand-dark/15 disabled:hover:text-brand-dark/60 sm:flex'

  return (
    <section className={`py-7 sm:py-10 ${inset ? 'mx-auto max-w-6xl px-4 sm:px-6' : ''}`}>
      <div className="mb-4 flex items-end justify-between gap-3 sm:mb-5 sm:gap-4">
        <div className="min-w-0">
          <h2 className="font-heading text-xl text-brand-dark sm:text-2xl">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-brand-dark/60 sm:mt-1 sm:text-sm">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {viewAllHref && (
            <Link to={viewAllHref} className="text-sm font-semibold text-brand-red hover:underline sm:mr-2">
              View all →
            </Link>
          )}
          {/* Arrows are pointless on touch, where the rail is swiped directly. */}
          <button onClick={() => emblaApi && emblaApi.scrollPrev()} disabled={!canPrev} aria-label="Previous" className={arrowClass}>
            ‹
          </button>
          <button onClick={() => emblaApi && emblaApi.scrollNext()} disabled={!canNext} aria-label="Next" className={arrowClass}>
            ›
          </button>
        </div>
      </div>

      <div className="relative">
        <div className="overflow-hidden" ref={emblaRef}>
          <div className="flex gap-3 py-1 sm:gap-4">
            {products.map((p) => (
              <div key={p.id} className="w-[42%] shrink-0 sm:w-[31%] md:w-[23%] lg:w-[17%]">
                <ProductCard product={p} onQuickView={onQuickView} />
              </div>
            ))}
          </div>
        </div>

        {/* Edge fades: the clearest signal that the row continues past the boundary. */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-brand-cream via-brand-cream/70 to-transparent transition-opacity duration-300 sm:w-14 ${
            canPrev ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-brand-cream via-brand-cream/70 to-transparent transition-opacity duration-300 sm:w-14 ${
            canNext ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
    </section>
  )
}
