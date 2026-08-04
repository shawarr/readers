import { Link, useLocation } from 'react-router-dom'
import { useCompare } from '../context/CompareContext'

export default function CompareTray() {
  const { ids, clear } = useCompare()
  const location = useLocation()

  // The tray would just duplicate the controls already on the compare page.
  if (ids.length === 0 || location.pathname === '/compare') return null

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-brand-dark/10 bg-white/95 shadow-[0_-4px_20px_rgba(32,34,38,0.08)] backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-6 py-3">
        <span className="text-sm font-semibold text-brand-dark">
          {ids.length} item{ids.length === 1 ? '' : 's'} to compare
        </span>
        <span className="text-xs text-brand-dark/45">Add up to 4</span>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={clear}
            className="rounded-md px-3 py-2 text-xs font-semibold text-brand-dark/60 transition-colors hover:text-brand-red"
          >
            Clear
          </button>
          <Link
            to="/compare"
            className="rounded-md bg-brand-dark px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-slate"
          >
            Compare →
          </Link>
        </div>
      </div>
    </div>
  )
}
