import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-28 text-center">
      <p className="font-heading text-6xl text-brand-red/20">404</p>
      <h1 className="font-heading mt-2 text-2xl text-brand-dark">This page is off the shelf</h1>
      <p className="mx-auto mt-2 max-w-sm text-sm text-brand-dark/55">
        The page you were looking for doesn&rsquo;t exist, but there are plenty of others worth a look.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="rounded-md bg-brand-red px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark"
        >
          Back to home
        </Link>
        <Link
          to="/sitemap"
          className="rounded-md border border-brand-dark/15 px-6 py-3 text-sm font-semibold text-brand-dark transition-colors hover:border-brand-red hover:text-brand-red"
        >
          Browse the site map
        </Link>
      </div>
    </div>
  )
}
