import { useState } from 'react'

const PALETTES = [
  ['#E11923', '#7a0f16'],
  ['#202226', '#3f4451'],
  ['#eeb900', '#8a6b00'],
  ['#363f4d', '#1a1e24'],
  ['#B91420', '#5c0a10'],
]

function paletteFor(seed) {
  let hash = 0
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  return PALETTES[hash % PALETTES.length]
}

export default function BookCover({ src, title, className = '' }) {
  const [failed, setFailed] = useState(!src)
  const [a, b] = paletteFor(String(title || 'book'))

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center p-4 text-center ${className}`}
        style={{ background: `linear-gradient(155deg, ${a}, ${b})` }}
      >
        <span className="font-heading text-sm leading-snug text-white/90 line-clamp-6">{title}</span>
      </div>
    )
  }

  return (
    // `contain`, not `cover`: the catalogue mixes portrait book covers with wide
    // toys, puzzles and stationery, and `cover` inside the 3:4 tile sliced the
    // sides off anything landscape. Letterboxing beats cropping the product.
    <img
      src={src}
      alt={title}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-contain ${className}`}
    />
  )
}
