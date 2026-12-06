import { useState } from 'react'
import {
  ArrowLeft,
  CalendarClock,
  Check,
  Clock3,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
} from 'lucide-react'
import { formatScheduleDate, PO_BATCH, rupiah } from '../lib'
import type { CartItem, Draft, Product, User } from '../types'
import { QtyStepper, SchedulePicker, Stars, VariantPicker } from './ui'

export default function Detail({
  product,
  user,
  onBack,
  onOrder,
  onAddToCart,
}: {
  product: Product
  user: User | null
  onBack: () => void
  onOrder: (draft: Draft) => void
  onAddToCart: (item: CartItem) => void
}) {
  const [variant, setVariant] = useState(product.variants[0]?.name ?? '')
  const [quantity, setQuantity] = useState(1)
  const [scheduleDate, setScheduleDate] = useState('')
  const [scheduleTime, setScheduleTime] = useState('')

  const selected = product.variants.find((item) => item.name === variant) ?? product.variants[0]
  const unit = product.promo_price + (selected?.extra ?? 0)
  const total = unit * quantity
  const soldOut = product.stock <= 0
  const hasPromo = product.promo_price < product.price

  const handleOrder = () => {
    onOrder({
      items: [{ product, variant, quantity }],
      delivery: 'pickup',
      scheduleDate,
      scheduleTime,
      address: '',
      recipientName: user?.name ?? '',
      recipientPhone: user?.phone ?? '',
      paymentMethod: 'QRIS',
    })
  }

  const handleAddToCart = () => {
    onAddToCart({
      productId: product.id,
      name: product.name,
      image: product.image,
      variant,
      quantity,
      unitPrice: unit,
      stock: product.stock,
    })
  }

  return (
    <div className="container-page pb-10 pt-3 sm:pt-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-2 text-sm font-bold text-cocoa transition hover:text-brown"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-crust bg-white">
          <ArrowLeft size={16} />
        </span>
        Kembali ke beranda
      </button>

      <div className="mt-3 grid gap-6 lg:grid-cols-2 lg:items-start lg:gap-10">
        {/* Kiri: foto + cerita produk */}
        <div className="lg:sticky lg:top-24">
          <div className="relative overflow-hidden rounded-[28px] border border-crust/60 bg-white shadow-card">
            <img src={product.image} alt={product.name} className="aspect-[4/3] w-full object-cover" />
            <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold text-brown shadow-sm">
              <span className={`h-1.5 w-1.5 rounded-full ${product.stock <= 2 ? 'bg-amber-dark' : 'bg-leaf'}`} />
              {soldOut ? 'Stok habis' : `Tersedia • Sisa ${product.stock}`}
            </span>
            {product.bestseller && (
              <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber px-3 py-1.5 text-[11px] font-bold text-brown shadow-sm">
                <Sparkles size={11} /> Best seller
              </span>
            )}
          </div>

          <div className="mt-5 rounded-3xl border border-crust/60 bg-white p-5 shadow-card">
            <h2 className="font-display text-base font-bold text-brown">Tentang cheesecake ini</h2>
            <p className="mt-2 text-sm leading-relaxed text-cocoa">{product.description}</p>

            <h3 className="mt-4 text-xs font-bold uppercase tracking-wide text-cocoa">Bahan utama</h3>
            <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {product.ingredients.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-brown">
                  <Check size={15} className="mt-0.5 shrink-0 text-leaf" />
                  {item}
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-crust/60 pt-3 text-xs font-semibold text-cocoa">
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={13} className="text-amber-dark" /> {product.distance} dari lokasi kamu
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={13} className="text-leaf" /> Higienis & homemade
              </span>
            </div>
          </div>
        </div>

        {/* Kanan: pemesanan */}
        <div className="space-y-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {product.reviews > 0 ? (
                <Stars rating={product.rating} reviews={product.reviews} size={15} />
              ) : (
                <span className="text-[11px] font-bold text-amber-dark">Menu baru</span>
              )}
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-cocoa">
                <MapPin size={12} className="text-amber-dark" /> {product.distance}
              </span>
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold leading-tight tracking-tight text-brown sm:text-3xl">
              {product.name}
            </h1>
            <div className="mt-2 flex items-end gap-2">
              <span className="font-display text-2xl font-bold text-brown">{rupiah(product.promo_price)}</span>
              {hasPromo && (
                <span className="pb-1 text-sm font-semibold text-cocoa/70 line-through">{rupiah(product.price)}</span>
              )}
              {hasPromo && (
                <span className="mb-1 rounded-full bg-leaf/15 px-2 py-0.5 text-[11px] font-bold text-leaf">
                  Hemat {rupiah(product.price - product.promo_price)}
                </span>
              )}
            </div>
          </div>

          {/* Infobox PO */}
          <div className="rounded-3xl border border-amber/40 bg-amber-soft/70 p-4">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-dark">
              <CalendarClock size={15} /> Informasi pre-order
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <div className="rounded-2xl bg-white/80 px-3 py-2">
                <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-cocoa">
                  <Package size={11} /> Stok batch
                </p>
                <p className="mt-0.5 text-sm font-bold text-brown">{product.stock} box tersisa</p>
              </div>
              <div className="rounded-2xl bg-white/80 px-3 py-2">
                <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-cocoa">
                  <Clock3 size={11} /> Tutup PO
                </p>
                <p className="mt-0.5 text-sm font-bold text-brown">
                  {formatScheduleDate(PO_BATCH.closeAt.slice(0, 10))}
                </p>
                <p className="text-[10px] font-semibold text-cocoa">pukul 20.00 WIB</p>
              </div>
              <div className="rounded-2xl bg-white/80 px-3 py-2">
                <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-cocoa">
                  <CalendarClock size={11} /> Jadwal ambil
                </p>
                <p className="mt-0.5 text-sm font-bold text-brown">{PO_BATCH.pickupRange}</p>
                <p className="text-[10px] font-semibold text-cocoa">atau kirim kurir</p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-crust/60 bg-white p-4 shadow-card sm:p-5">
            <p className="label">Pilih varian rasa</p>
            <VariantPicker variants={product.variants} value={variant} onChange={setVariant} />

            <div className="mt-4 flex items-end justify-between gap-3 border-t border-crust/60 pt-4">
              <div>
                <p className="label mb-1">Jumlah pesanan</p>
                <QtyStepper value={quantity} max={product.stock} onChange={setQuantity} />
                <p className="mt-1.5 text-[11px] font-semibold text-cocoa">
                  Maksimal {product.stock} box per pesanan
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-bold uppercase tracking-wide text-cocoa">Total sementara</p>
                <p className="font-display text-xl font-bold text-brown">{rupiah(total)}</p>
              </div>
            </div>

            <div className="mt-4 border-t border-crust/60 pt-4">
              <p className="label">Rencana jadwal ambil</p>
              <SchedulePicker
                date={scheduleDate}
                time={scheduleTime}
                onDate={setScheduleDate}
                onTime={setScheduleTime}
              />
              <p className="mt-2 text-[11px] text-cocoa">
                Jadwal masih bisa diubah di ringkasan pesanan sebelum konfirmasi.
              </p>
            </div>

            <button type="button" onClick={handleOrder} disabled={soldOut} className="btn-primary mt-4 w-full">
              <ShoppingBag size={17} /> {soldOut ? 'Stok habis' : 'Pesan Sekarang'}
            </button>
            <button type="button" onClick={handleAddToCart} disabled={soldOut} className="btn-ghost mt-2 w-full">
              <ShoppingCart size={17} /> Masukkan ke Keranjang
            </button>
            <p className="mt-2 text-center text-[11px] font-semibold text-cocoa">
              Mau beberapa rasa sekaligus? Masukkan ke keranjang, lalu checkout sekali. Belum perlu bayar sekarang.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
