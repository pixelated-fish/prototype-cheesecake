import type { DeliveryMethod } from './types'

export const DELIVERY_FEE = 12000

export const PAYMENT_METHODS = ['Transfer BCA', 'QRIS', 'GoPay', 'OVO']

export const PO_BATCH = {
  number: 12,
  closeAt: '2026-12-18T20:00:00+07:00',
  pickupRange: '19–20 Desember 2026',
}

export const TIME_SLOTS = ['10.00 – 12.00', '13.00 – 15.00', '16.00 – 18.00']

export const COMPLAINT_CATEGORIES = [
  'Salah varian rasa',
  'Jumlah tidak sesuai',
  'Kemasan rusak',
  'Kualitas produk',
  'Pesanan terlambat',
]

export const rupiah = (value: number) => `Rp${Math.round(value).toLocaleString('id-ID')}`

const pad = (n: number) => String(n).padStart(2, '0')
const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/** Tujuh hari ke depan untuk pilihan jadwal ambil/kirim. */
export function scheduleDays() {
  const days: { value: string; label: string; full: string }[] = []
  const today = new Date()
  for (let i = 1; i <= 7; i += 1) {
    const date = new Date(today)
    date.setDate(today.getDate() + i)
    days.push({
      value: toISODate(date),
      label: `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`,
      full: `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`,
    })
  }
  return days
}

export function formatScheduleShort(value: string) {
  if (!value) return '-'
  const parsed = new Date(`${value}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return value
  return `${WEEKDAYS[parsed.getDay()]}, ${parsed.getDate()} ${MONTHS[parsed.getMonth()]}`
}

export function formatScheduleDate(value: string) {
  if (!value) return '-'
  const found = scheduleDays().find((d) => d.value === value)
  if (found) return found.full
  const parsed = new Date(`${value}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return value
  return `${WEEKDAYS[parsed.getDay()]}, ${parsed.getDate()} ${MONTHS[parsed.getMonth()]} ${parsed.getFullYear()}`
}

export function formatOrderDate(value: string) {
  const parsed = new Date(value.replace(' ', 'T'))
  if (Number.isNaN(parsed.getTime())) return value
  return `${parsed.getDate()} ${MONTHS[parsed.getMonth()]} ${parsed.getFullYear()}, ${pad(parsed.getHours())}.${pad(
    parsed.getMinutes(),
  )}`
}

export function poCountdown(now = new Date()) {
  const diff = new Date(PO_BATCH.closeAt).getTime() - now.getTime()
  if (diff <= 0) return { closed: true, days: 0, hours: 0, minutes: 0 }
  const days = Math.floor(diff / 86400000)
  const hours = Math.floor((diff % 86400000) / 3600000)
  const minutes = Math.floor((diff % 3600000) / 60000)
  return { closed: false, days, hours, minutes }
}

export const STATUS_STEPS = [
  'Pesanan Diterima',
  'Sedang Dibuat',
  'Pengemasan',
  'Siap Diambil / Dikirim',
]

/** 0..3 = tahap aktif, 4 = seluruh tahap selesai. */
export function stageIndex(status: string): number {
  switch (status) {
    case 'Menunggu Konfirmasi Penjual':
      return 0
    case 'Sedang Dibuat':
      return 1
    case 'Pengemasan':
      return 2
    case 'Siap Diambil':
    case 'Dalam Pengiriman':
      return 3
    case 'Selesai':
      return 4
    default:
      return 0
  }
}

export const isCanceled = (status: string) => status === 'Dibatalkan'
export const isFinished = (status: string) => status === 'Selesai'
export const canEdit = (status: string) => status === 'Menunggu Konfirmasi Penjual'

export function statusLabel(status: string, method: DeliveryMethod) {
  if (status === 'Siap Diambil') return 'Siap Diambil'
  if (status === 'Dalam Pengiriman') return 'Dalam Pengiriman'
  if (status === 'Selesai') return method === 'delivery' ? 'Pesanan Diterima' : 'Sudah Diambil'
  return status
}

export function statusStyles(status: string) {
  if (status === 'Dibatalkan') return 'bg-red-100 text-red-700'
  if (status === 'Selesai') return 'bg-leaf/15 text-leaf'
  if (status === 'Siap Diambil' || status === 'Dalam Pengiriman') return 'bg-leaf/15 text-leaf'
  if (status === 'Pengemasan') return 'bg-amber-soft text-amber-dark'
  return 'bg-amber-soft text-amber-dark'
}

export function unitPrice(base: number, extra: number) {
  return base + extra
}
