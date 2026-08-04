export function Card({ title, action, children, className = '' }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white ${className}`}>
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

export function Badge({ className = '', children }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${className}`}
    >
      {children}
    </span>
  )
}

const VARIANTS = {
  primary: 'bg-slate-900 text-white hover:bg-slate-700 disabled:bg-slate-300',
  danger: 'bg-brand-red text-white hover:bg-brand-red-dark disabled:bg-slate-300',
  ghost: 'border border-slate-300 text-slate-700 hover:border-slate-400 hover:text-slate-900 disabled:opacity-40',
  subtle: 'text-slate-500 hover:text-slate-900 disabled:opacity-40',
}

export function Button({ variant = 'ghost', className = '', ...props }) {
  return (
    <button
      {...props}
      className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`}
    />
  )
}

export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-500'

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  )
}

export function Table({ head, children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            {head.map((h) => (
              <th key={h} className="whitespace-nowrap px-5 py-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  )
}

export function Empty({ children }) {
  return <div className="px-5 py-14 text-center text-sm text-slate-400">{children}</div>
}

export function Loading() {
  return <div className="px-5 py-14 text-center text-sm text-slate-400">Loading…</div>
}

export function Pager({ page, pages, onChange }) {
  if (!pages || pages <= 1) return null
  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-5 py-3">
      <span className="text-xs text-slate-500">
        Page {page} of {pages}
      </span>
      <div className="flex gap-2">
        <Button onClick={() => onChange(page - 1)} disabled={page <= 1}>
          Previous
        </Button>
        <Button onClick={() => onChange(page + 1)} disabled={page >= pages}>
          Next
        </Button>
      </div>
    </div>
  )
}

export function Notice({ kind = 'error', children }) {
  if (!children) return null
  const styles = kind === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-800'
  return <p className={`rounded-lg px-3 py-2 text-sm ${styles}`}>{children}</p>
}
