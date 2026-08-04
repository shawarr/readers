import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const CompareContext = createContext(null)
const STORAGE_KEY = 'readers.compare'
export const MAX_COMPARE = 4

function readStored() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    return Array.isArray(raw) ? raw.filter((n) => Number.isInteger(n)).slice(0, MAX_COMPARE) : []
  } catch {
    return []
  }
}

export function CompareProvider({ children }) {
  const [ids, setIds] = useState(readStored)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
    } catch {
      // storage unavailable (private mode), so comparison just won't persist
    }
  }, [ids])

  const toggle = useCallback((productId) => {
    setIds((prev) => {
      if (prev.includes(productId)) return prev.filter((id) => id !== productId)
      if (prev.length >= MAX_COMPARE) return prev
      return [...prev, productId]
    })
  }, [])

  const remove = useCallback((productId) => {
    setIds((prev) => prev.filter((id) => id !== productId))
  }, [])

  const clear = useCallback(() => setIds([]), [])

  const value = useMemo(
    () => ({ ids, toggle, remove, clear, isFull: ids.length >= MAX_COMPARE }),
    [ids, toggle, remove, clear]
  )

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
}

export function useCompare() {
  const ctx = useContext(CompareContext)
  if (!ctx) throw new Error('useCompare must be used within CompareProvider')
  return ctx
}
