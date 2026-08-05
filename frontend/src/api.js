const BASE = '/api'

function qs(params = {}) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false)
  )
  const s = new URLSearchParams(clean).toString()
  return s ? `?${s}` : ''
}

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    ...options,
  })
  if (!res.ok) {
    let detail = res.statusText
    try {
      const data = await res.json()
      // FastAPI validation errors arrive as a list of {loc, msg} objects.
      if (Array.isArray(data.detail)) detail = data.detail.map((d) => d.msg).join(', ')
      else detail = data.detail || detail
    } catch {
      // ignore
    }
    throw new Error(detail)
  }
  return res.json()
}

const post = (path, body) => request(path, { method: 'POST', body: JSON.stringify(body ?? {}) })

export const api = {
  categories: () => request('/categories'),

  products: (params = {}) => request(`/products${qs(params)}`),
  facets: (params = {}) => request(`/products/facets${qs(params)}`),
  product: (id) => request(`/products/${id}`),
  relatedProducts: (id) => request(`/products/${id}/related`),
  compare: (ids) => request(`/products/compare${qs({ ids: ids.join(',') })}`),

  reviews: (productId) => request(`/products/${productId}/reviews`),
  addReview: (productId, body) => post(`/products/${productId}/reviews`, body),
  notifyInStock: (productId, email) => post(`/products/${productId}/notify`, { email }),

  cart: () => request('/cart'),
  addToCart: (product_id, qty = 1) => post('/cart/items', { product_id, qty }),
  updateCartItem: (product_id, qty) =>
    request(`/cart/items/${product_id}`, { method: 'PATCH', body: JSON.stringify({ qty }) }),
  removeCartItem: (product_id) => request(`/cart/items/${product_id}`, { method: 'DELETE' }),

  wishlist: () => request('/wishlist'),
  addWishlist: (product_id) => request(`/wishlist/${product_id}`, { method: 'POST' }),
  removeWishlist: (product_id) => request(`/wishlist/${product_id}`, { method: 'DELETE' }),

  shippingMethods: () => request('/shipping-methods'),
  paymentMethods: () => request('/payment-methods'),
  totals: (body) => post('/checkout/totals', body),
  validateCoupon: (code) => request(`/coupons/${encodeURIComponent(code)}`),
  checkout: (body) => post('/checkout', body),
  orders: () => request('/orders'),
  order: (id) => request(`/orders/${id}`),

  register: (body) => post('/auth/register', body),
  login: (email, password) => post('/auth/login', { email, password }),
  logout: () => post('/auth/logout'),
  me: () => request('/auth/me'),
  updateProfile: (body) => request('/account/profile', { method: 'PATCH', body: JSON.stringify(body) }),
  changePassword: (body) => post('/account/password', body),

  addresses: () => request('/account/addresses'),
  createAddress: (body) => post('/account/addresses', body),
  updateAddress: (id, body) => request(`/account/addresses/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteAddress: (id) => request(`/account/addresses/${id}`, { method: 'DELETE' }),

  newsletter: (email) => post('/newsletter', { email }),
  contact: (body) => post('/contact', body),

  specialRequests: () => request('/special-requests'),
  createSpecialRequest: (body) => post('/special-requests', body),
}

export function formatJOD(value) {
  return `${Number(value || 0).toFixed(2)} JOD`
}

// A little over 30 titles carry no price in the catalogue export. Showing those
// as "0.00 JOD" reads as free, so they are presented as enquiries instead.
export function hasPrice(product) {
  const effective = product?.special_price ?? product?.price
  return Number(effective) > 0
}

export const PRICE_ON_REQUEST = 'Price on request'
