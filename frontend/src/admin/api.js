const BASE = '/api/admin'

function qs(params = {}) {
  // `false` is kept deliberately: filters like `approved=false` are meaningful
  // here, and dropping them silently turns "awaiting moderation" into "all".
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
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
      if (Array.isArray(data.detail)) detail = data.detail.map((d) => d.msg).join(', ')
      else detail = data.detail || detail
    } catch {
      // ignore
    }
    const error = new Error(detail)
    error.status = res.status
    throw error
  }
  return res.json()
}

const post = (path, body) => request(path, { method: 'POST', body: JSON.stringify(body ?? {}) })
const patch = (path, body) => request(path, { method: 'PATCH', body: JSON.stringify(body ?? {}) })
const del = (path) => request(path, { method: 'DELETE' })

export const adminApi = {
  login: (username, password) => post('/auth/login', { username, password }),
  logout: () => post('/auth/logout'),
  me: () => request('/auth/me'),

  staff: () => request('/staff'),
  createStaff: (body) => post('/staff', body),

  dashboard: () => request('/dashboard'),

  orders: (params) => request(`/orders${qs(params)}`),
  order: (id) => request(`/orders/${id}`),
  setOrderStatus: (id, status, note) => patch(`/orders/${id}/status`, { status, note }),
  addOrderNote: (id, note) => post(`/orders/${id}/notes`, { note }),

  reviews: (params) => request(`/reviews${qs(params)}`),
  moderateReview: (id, approved) => patch(`/reviews/${id}`, { approved }),
  deleteReview: (id) => del(`/reviews/${id}`),

  coupons: () => request('/coupons'),
  createCoupon: (body) => post('/coupons', body),
  updateCoupon: (id, body) => patch(`/coupons/${id}`, body),
  deleteCoupon: (id) => del(`/coupons/${id}`),

  products: (params) => request(`/products${qs(params)}`),
  updateProduct: (id, body) => patch(`/products/${id}`, body),

  specialRequests: (params) => request(`/special-requests${qs(params)}`),
  updateSpecialRequest: (id, body) => patch(`/special-requests/${id}`, body),
  deleteSpecialRequest: (id) => del(`/special-requests/${id}`),

  notificationSettings: () => request('/settings/notifications'),
  updateNotificationSettings: (body) => patch('/settings/notifications', body),
  testNotification: () => post('/settings/notifications/test'),

  customers: () => request('/customers'),
  messages: () => request('/messages'),
  deleteMessage: (id) => del(`/messages/${id}`),
  subscribers: () => request('/subscribers'),
  stockAlerts: () => request('/stock-alerts'),
  audit: () => request('/audit'),
}

export function formatJOD(value) {
  return `${Number(value || 0).toFixed(2)} JOD`
}

export function formatDate(value, withTime = false) {
  const d = new Date(value)
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

export const STATUS_LABELS = {
  placed: 'Placed',
  confirmed: 'Confirmed',
  ready: 'Ready',
  out_for_delivery: 'Out for delivery',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

// Mirrors ALLOWED_TRANSITIONS on the server so the UI only offers legal moves.
export const NEXT_STATUS = {
  placed: ['confirmed', 'cancelled'],
  confirmed: ['ready', 'cancelled'],
  ready: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
}

export function statusStyle(status) {
  switch (status) {
    case 'placed':
      return 'bg-amber-100 text-amber-800'
    case 'confirmed':
      return 'bg-blue-100 text-blue-800'
    case 'ready':
      return 'bg-indigo-100 text-indigo-800'
    case 'out_for_delivery':
      return 'bg-purple-100 text-purple-800'
    case 'completed':
      return 'bg-green-100 text-green-800'
    case 'cancelled':
      return 'bg-slate-200 text-slate-600'
    default:
      return 'bg-slate-100 text-slate-700'
  }
}
