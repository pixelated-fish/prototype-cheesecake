export type Variant = { name: string; extra: number }

export type Product = {
  id: number
  slug: string
  name: string
  price: number
  promo_price: number
  image: string
  rating: number
  reviews: number
  distance: string
  stock: number
  bestseller: boolean
  short: string
  description: string
  ingredients: string[]
  variants: Variant[]
}

export type User = {
  id: number
  name: string
  email: string
  phone: string
  role: 'user' | 'seller'
}

export type DeliveryMethod = 'pickup' | 'delivery'

export type Order = {
  id: number
  user_id: number
  product_id: number | null
  product_name: string
  product_image: string
  variant: string
  quantity: number
  total_price: number
  delivery_method: DeliveryMethod
  schedule_date: string
  schedule_time: string
  address: string | null
  recipient_name: string | null
  recipient_phone: string | null
  payment_method: string
  status: string
  cancel_reason: string | null
  pickup_code: string | null
  created_at: string
}

export type SellerOrder = Order & {
  customer_name: string
  customer_email: string
  customer_phone: string
}

export type SellerComplaint = {
  id: number
  order_id: number
  user_id: number
  category: string
  description: string
  status: 'Baru' | 'Diproses' | 'Selesai'
  response: string | null
  created_at: string
  product_name: string
  order_status: string
  customer_name: string
  customer_phone: string
}

export type ChatMessage = {
  id: number
  order_id: number
  user_id: number
  sender: 'user' | 'seller'
  message: string
  created_at: string
}

export type Complaint = {
  id: number
  order_id: number
  user_id: number
  category: string
  description: string
  status: 'Baru' | 'Diproses' | 'Selesai'
  response: string | null
  created_at: string
}

export type ScheduleSlot = {
  date: string
  time: string
  remaining: number
}

export type ScheduleResponse = {
  closeAt: string
  capacity: number
  slots: ScheduleSlot[]
}

export type ProductInput = {
  name?: string
  price: number
  promo_price: number
  stock: number
  image: string
  short: string
  description: string
  variants: Variant[]
}

export type Draft = {
  product: Product
  variant: string
  quantity: number
  delivery: DeliveryMethod
  scheduleDate: string
  scheduleTime: string
  address: string
  recipientName: string
  recipientPhone: string
  paymentMethod: string
}
