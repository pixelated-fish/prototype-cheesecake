import type {
  ChatMessage,
  Complaint,
  Draft,
  Order,
  Product,
  ProductInput,
  ScheduleResponse,
  SellerComplaint,
  SellerOrder,
  User,
} from './types'

const TOKEN_KEY = 'cheesecake_token'

// Backend bisa dipisah dari frontend (mis. deploy Vercel + API di host lain).
// Kosongkan VITE_API_URL saat development agar proxy Vite ke localhost:4000 dipakai.
const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
const apiPath = (path: string) => `${API_BASE}${path}`

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(options.headers as Record<string, string>) }
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(apiPath(path), { ...options, headers })
  } catch {
    throw new Error('Tidak dapat terhubung ke server. Pastikan backend berjalan (npm run dev).')
  }

  const text = await response.text()
  let data: any = {}
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = {}
    }
  }

  if (!response.ok) {
    if (response.status === 401 && token) clearToken()
    throw new Error(data.message || 'Terjadi kesalahan. Coba lagi.')
  }
  if (text.trimStart().startsWith('<')) {
    throw new Error('API backend belum terhubung. Atur VITE_API_URL ke alamat server API saat build.')
  }
  return data as T
}

export const api = {
  register: (payload: { name: string; email: string; phone: string; password: string }) =>
    request<{ token: string; user: User }>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),

  me: () => request<{ user: User }>('/api/auth/me'),

  products: () => request<{ products: Product[] }>('/api/products'),
  product: (slug: string) => request<{ product: Product }>(`/api/products/${slug}`),

  schedule: () => request<ScheduleResponse>('/api/schedule'),

  orders: () => request<{ orders: Order[] }>('/api/orders'),

  createOrder: (draft: Draft) =>
    request<{ order: Order }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        items: draft.items.map((item) => ({
          productId: item.product.id,
          variant: item.variant,
          quantity: item.quantity,
        })),
        deliveryMethod: draft.delivery,
        scheduleDate: draft.scheduleDate,
        scheduleTime: draft.scheduleTime,
        address: draft.address,
        recipientName: draft.recipientName,
        recipientPhone: draft.recipientPhone,
        paymentMethod: draft.paymentMethod,
      }),
    }),

  updateOrder: (id: number, draft: Draft) =>
    request<{ order: Order }>(`/api/orders/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        variant: draft.items[0]?.variant,
        quantity: draft.items[0]?.quantity,
        deliveryMethod: draft.delivery,
        scheduleDate: draft.scheduleDate,
        scheduleTime: draft.scheduleTime,
        address: draft.address,
        recipientName: draft.recipientName,
        recipientPhone: draft.recipientPhone,
        paymentMethod: draft.paymentMethod,
      }),
    }),

  sellerOrders: () => request<{ orders: SellerOrder[] }>('/api/seller/orders'),

  sellerComplaints: () => request<{ complaints: SellerComplaint[] }>('/api/seller/complaints'),

  updateComplaint: (id: number, payload: { status: string; response: string }) =>
    request<{ complaint: Complaint }>(`/api/seller/complaints/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createProduct: (payload: ProductInput) =>
    request<{ product: Product }>('/api/seller/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProduct: (id: number, payload: Omit<ProductInput, 'name'>) =>
    request<{ product: Product }>(`/api/seller/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  sellerAdvanceStatus: (id: number) =>
    request<{ order: Order }>(`/api/seller/orders/${id}/status`, { method: 'PATCH' }),

  cancelOrder: (id: number, reason: string) =>
    request<{ order: Order }>(`/api/orders/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),

  completeOrder: (id: number) => request<{ order: Order }>(`/api/orders/${id}/complete`, { method: 'POST' }),

  complaints: () => request<{ complaints: Complaint[] }>('/api/complaints'),

  createComplaint: (payload: { orderId: number; category: string; description: string }) =>
    request<{ complaint: Complaint }>('/api/complaints', { method: 'POST', body: JSON.stringify(payload) }),

  chats: (orderId: number) => request<{ messages: ChatMessage[] }>(`/api/chats/${orderId}`),

  sendChat: (orderId: number, message: string) =>
    request<{ messages: ChatMessage[] }>('/api/chats', {
      method: 'POST',
      body: JSON.stringify({ orderId, message }),
    }),
}
