import { useCallback, useEffect, useState } from 'react'
import useEmblaCarousel from 'embla-carousel-react'
import Autoplay from 'embla-carousel-autoplay'
import { Link } from 'react-router-dom'

const SLIDES = [
  {
    eyebrow: "Amman's Independent Bookshop",
    title: 'Stories worth getting lost in.',
    body: "Thousands of English & Arabic titles, from little readers to lifelong ones, plus toys, stationery, and gifts for the book-lovers in your life.",
    cta: { label: 'Browse Books', href: '/category/59' },
    accent: '#eeb900',
  },
  {
    eyebrow: 'Just Landed',
    title: 'New titles, every week.',
    body: 'Fresh arrivals across fiction, YA, and children\'s books, restocked constantly so there\'s always something new to discover.',
    cta: { label: 'See New Titles', href: '/category/141' },
    accent: '#E11923',
  },
  {
    eyebrow: 'Great Reads, Better Prices',
    title: 'Hundreds of titles on sale.',
    body: 'Over a thousand books currently discounted, from bestsellers to hidden gems.',
    cta: { label: 'Shop the Sale', href: '/category/59' },
    accent: '#eeb900',
  },
]

export default function HeroCarousel() {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true }, [Autoplay({ delay: 5500, stopOnInteraction: false })])
  const [selected, setSelected] = useState(0)

  const onSelect = useCallback((api) => setSelected(api.selectedScrollSnap()), [])

  useEffect(() => {
    if (!emblaApi) return
    onSelect(emblaApi)
    emblaApi.on('select', onSelect)
  }, [emblaApi, onSelect])

  return (
    <section className="relative overflow-hidden bg-brand-dark text-white">
      <div ref={emblaRef} className="overflow-hidden">
        <div className="flex">
          {SLIDES.map((slide, i) => (
            <div key={i} className="relative min-w-0 flex-[0_0_100%]">
              <div
                className="absolute inset-0 opacity-25"
                style={{
                  backgroundImage: `radial-gradient(circle at 20% 20%, ${slide.accent} 0%, transparent 40%), radial-gradient(circle at 80% 60%, #E11923 0%, transparent 45%)`,
                }}
              />
              <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 md:py-28">
                <span className="inline-block rounded-full border border-white/20 px-3 py-1 text-[11px] uppercase tracking-widest text-brand-gold sm:text-xs">
                  {slide.eyebrow}
                </span>
                <h1 className="font-heading mt-4 max-w-xl text-[28px] leading-tight sm:mt-5 sm:text-4xl md:text-5xl">
                  {slide.title}
                </h1>
                <p className="mt-3 max-w-md text-sm text-white/70 sm:mt-4 sm:text-base">{slide.body}</p>
                <div className="mt-6 flex flex-wrap gap-2.5 sm:mt-8 sm:gap-3">
                  <Link
                    to={slide.cta.href}
                    className="rounded-md bg-brand-red px-5 py-2.5 text-sm font-semibold hover:bg-brand-red-dark sm:px-6 sm:py-3"
                  >
                    {slide.cta.label}
                  </Link>
                  <Link
                    to="/category/63"
                    className="rounded-md border border-white/25 px-5 py-2.5 text-sm font-semibold hover:bg-white/10 sm:px-6 sm:py-3"
                  >
                    Little Readers
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 gap-2">
        {SLIDES.map((_, i) => (
          <button
            key={i}
            onClick={() => emblaApi && emblaApi.scrollTo(i)}
            aria-label={`Go to slide ${i + 1}`}
            className={`h-1.5 rounded-full transition-all ${selected === i ? 'w-6 bg-brand-gold' : 'w-1.5 bg-white/30'}`}
          />
        ))}
      </div>
    </section>
  )
}
