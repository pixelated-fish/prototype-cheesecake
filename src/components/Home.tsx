import { useEffect, useState } from 'react'
import { ArrowRight, BadgeCheck, Clock3, MapPin, Sparkles, Star, Truck } from 'lucide-react'
import { formatScheduleDate, poCountdown, PO_BATCH, rupiah } from '../lib'
import type { Product } from '../types'
import { Stars } from './ui'

function Countdown() {
  const [time, setTime] = useState(() => poCountdown())

  useEffect(() => {
    const id = window.setInterval(() => setTime(poCountdown()), 60000)
    return () => window.clearInterval(id)
  }, [])

  if (time.closed) {
    return (
      <p className="rounded-2xl bg-white/70 px-4 py-3 text-sm font-bold text-brown">
        PO batch ini sudah ditutup. Nantikan batch berikutnya ya!
      </p>
    )
  }

  const boxes = [
    { value: time.days, label: 'Hari' },
    { value: time.hours, label: 'Jam' },
    { value: time.minutes, label: 'Menit' },
  ]

  return (
    <div className="flex items-center gap-2">
      {boxes.map((box) => (
        <div
          key={box.label}
          className="flex min-w-[64px] flex-col items-center rounded-2xl border border-white/70 bg-white/80 px-3 py-2 shadow-sm"
        >
          <span className="font-display text-xl font-bold tabular-nums text-brown">
            {String(box.value).padStart(2, '0')}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wide text-cocoa">{box.label}</span>
        </div>
      ))}
      <span className="ml-1 max-w-[110px] text-xs font-semibold leading-snug text-cocoa">
        lagi menuju tutup PO
      </span>
    </div>
  )
}

function ProductCard({ product, onOpen }: { product: Product; onOpen: () => void }) {
  const hasPromo = product.promo_price < product.price
  const lowStock = product.stock <= 2

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-crust/60 bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-lift">
      <button type="button" onClick={onOpen} className="relative block aspect-[4/3] w-full overflow-hidden text-left">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
        />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-brown shadow-sm">
          <span className={`h-1.5 w-1.5 rounded-full ${lowStock ? 'bg-amber-dark' : 'bg-leaf'}`} />
          {product.stock > 0 ? `Tersedia • Sisa ${product.stock}` : 'Stok habis'}
        </span>
        {product.bestseller && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber px-2.5 py-1 text-[11px] font-bold text-brown shadow-sm">
            <Sparkles size={11} /> Best seller
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          {product.reviews > 0 ? (
            <Stars rating={product.rating} reviews={product.reviews} />
          ) : (
            <span className="text-[11px] font-bold text-amber-dark">Menu baru</span>
          )}
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-cocoa">
            <MapPin size={12} className="text-amber-dark" /> {product.distance}
          </span>
        </div>

        <h3 className="font-display text-base font-bold leading-snug text-brown">{product.name}</h3>
        <p className="line-clamp-2 text-xs leading-relaxed text-cocoa">{product.short}</p>

        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div>
            <p className="font-display text-lg font-bold leading-none text-brown">{rupiah(product.promo_price)}</p>
            {hasPromo && (
              <p className="mt-1 text-[11px] font-semibold text-cocoa/70 line-through">{rupiah(product.price)}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-sand px-4 text-xs font-bold text-brown transition group-hover:bg-amber"
          >
            Lihat Detail <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </article>
  )
}

export default function Home({ products, onOpen }: { products: Product[]; onOpen: (product: Product) => void }) {
  const bestseller = products.find((product) => product.bestseller) ?? products[0]

  return (
    <div className="pb-10">
      {/* Banner */}
      <section className="container-page pt-5 sm:pt-8">
        <div className="relative overflow-hidden rounded-[28px] border border-crust/70 bg-gradient-to-br from-[#FCEBCE] via-[#FFF6E7] to-[#F4DFC0] p-5 shadow-card sm:p-8 lg:p-10">
          <div
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-amber/25 blur-2xl"
            aria-hidden="true"
          />
          <div className="relative grid items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-bold text-brown shadow-sm">
                <span className="flex h-1.5 w-1.5 rounded-full bg-leaf" />
                PO Batch #{PO_BATCH.number} Dibuka
                <span className="font-semibold text-cocoa">• tutup {poCountdown().closed ? 'segera' : `${poCountdown().days} hari`}</span>
              </span>

              <h1 className="mt-4 max-w-xl font-display text-[30px] font-bold leading-[1.12] tracking-tight text-brown sm:text-4xl lg:text-[44px]">
                Cheesecake lembut,
                <br className="hidden sm:block" /> dibuat batch terbatas.
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-cocoa sm:text-base">
                Cheesecake homemade dari dapur UMKM kami, dipanggang setelah pesanan masuk. Pilih rasa favoritmu, atur
                jadwal ambil atau kirim, lalu pantau prosesnya sampai siap.
              </p>

              <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
                <a href="#menu" className="btn-primary w-full sm:w-auto">
                  Lihat menu batch #{PO_BATCH.number} <ArrowRight size={16} />
                </a>
                <Countdown />
              </div>

              <div className="mt-6 grid grid-cols-1 gap-2 text-xs font-semibold text-cocoa sm:grid-cols-3">
                <span className="inline-flex items-center gap-2">
                  <BadgeCheck size={15} className="text-leaf" /> Bahan premium
                </span>
                <span className="inline-flex items-center gap-2">
                  <Clock3 size={15} className="text-amber-dark" /> Digarap after order
                </span>
                <span className="inline-flex items-center gap-2">
                  <Truck size={15} className="text-amber-dark" /> Ambil / kirim kurir
                </span>
              </div>
            </div>

            {bestseller && (
              <div className="relative mx-auto w-full max-w-sm lg:max-w-none">
                <div className="relative overflow-hidden rounded-[26px] border-4 border-white/80 shadow-lift">
                  <img
                    src={bestseller.image}
                    alt={bestseller.name}
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <span className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 rounded-2xl bg-white/95 px-3 py-2 shadow-sm backdrop-blur">
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold text-brown">{bestseller.name}</span>
                      <span className="text-[10px] font-semibold text-cocoa">Favorit batch ini</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2 py-1 text-[11px] font-bold text-brown">
                      <Star size={11} className="fill-amber text-amber" /> {bestseller.rating.toFixed(1)}
                    </span>
                  </span>
                </div>
                <span className="absolute -top-3 -right-3 hidden rotate-6 rounded-full bg-brown px-3 py-1.5 text-[11px] font-bold text-cream shadow-lg sm:inline-flex">
                  Homemade 🍰
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Menu */}
      <section id="menu" className="container-page scroll-mt-24 pt-9">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-dark">Menu pre-order</p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-brown sm:text-3xl">
              Pilih cheesecake favoritmu
            </h2>
          </div>
          <span className="rounded-full border border-crust bg-white px-3 py-1.5 text-xs font-bold text-cocoa">
            {products.length} varian • jadwal ambil {PO_BATCH.pickupRange}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} onOpen={() => onOpen(product)} />
          ))}
        </div>
      </section>

      {/* Info batch */}
      <section className="container-page mt-9">
        <div className="grid gap-3 rounded-3xl border border-crust/70 bg-white p-5 sm:grid-cols-3 sm:p-6">
          <div className="sm:col-span-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-dark">Cara kerja pre-order</p>
            <h2 className="mt-1 font-display text-xl font-bold text-brown">Pesan hari ini, kami buat sesuai jadwal</h2>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-cocoa">
              Setiap batch dibatasi supaya kualitas cheesecake tetap terjaga. Setelah konfirmasi, pesanan masuk antrean
              produksi dan statusnya bisa kamu pantau dari halaman Pesanan.
            </p>
          </div>
          <div className="flex flex-col gap-2 rounded-2xl bg-sand/70 p-4 text-xs font-semibold text-cocoa">
            <span className="flex items-center justify-between gap-2">
              PO ditutup
              <span className="font-bold text-brown">
                {formatScheduleDate(PO_BATCH.closeAt.slice(0, 10))} • 20.00
              </span>
            </span>
            <span className="flex items-center justify-between gap-2">
              Jadwal ambil
              <span className="font-bold text-brown">{PO_BATCH.pickupRange}</span>
            </span>
            <span className="flex items-center justify-between gap-2">
              Ongkir kurir
              <span className="font-bold text-brown">Rp12.000</span>
            </span>
          </div>
        </div>
      </section>
    </div>
  )
}
