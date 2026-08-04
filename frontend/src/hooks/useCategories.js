import { useEffect, useState } from 'react'
import { api } from '../api'
import { buildTree } from '../utils/categoryTree'

let cache = null

export function useCategories() {
  const [flat, setFlat] = useState(cache || [])
  const [loading, setLoading] = useState(!cache)

  useEffect(() => {
    if (cache) return
    api.categories().then((data) => {
      cache = data
      setFlat(data)
      setLoading(false)
    })
  }, [])

  return { flat, tree: buildTree(flat), loading }
}
