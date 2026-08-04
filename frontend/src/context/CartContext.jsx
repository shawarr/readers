import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../api'

const CartContext = createContext(null)

export function CartProvider({ children }) {
  const [cart, setCart] = useState({ items: [], subtotal: 0 })
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const data = await api.cart()
      setCart(data)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const addToCart = useCallback(async (productId, qty = 1) => {
    const data = await api.addToCart(productId, qty)
    setCart(data)
    return data
  }, [])

  const updateQty = useCallback(async (productId, qty) => {
    const data = await api.updateCartItem(productId, qty)
    setCart(data)
    return data
  }, [])

  const removeItem = useCallback(async (productId) => {
    const data = await api.removeCartItem(productId)
    setCart(data)
    return data
  }, [])

  const itemCount = cart.items.reduce((sum, i) => sum + i.qty, 0)

  return (
    <CartContext.Provider value={{ cart, loading, itemCount, addToCart, updateQty, removeItem, refresh }}>
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
