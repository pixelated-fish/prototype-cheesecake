import { useState } from 'react'
import {
  ArrowLeft,
  CalendarClock,
  Check,
  ChevronDown,
  CreditCard,
  Landmark,
  MapPin,
  Pencil,
  QrCode,
  ShoppingBag,
  Truck,
  Wallet,
} from 'lucide-react'
import { DELIVERY_FEE, PAYMENT_METHODS, formatScheduleDate, rupiah } from '../lib'
import type { Draft, DraftItem } from '../types'
import { DeliveryPicker, Field, QtyStepper, SchedulePicker, Spinner, VariantPicker } from './ui'

const PAYMENT_ICONS: Record<string, typeof Landmark> = {
  'Transfer BCA': Landmark,
  QRIS: QrCode,
  GoPay: Wallet,
  OVO: CreditCard,
}

const PAYMENT_NOTES: Record<string, string> = {
  'Transfer BCA': 'Transfer ke rekening BCA penjual',
  QRIS: 'Scan QRIS dari semua e-wallet',
  GoPay: 'Bayar dengan saldo GoPay',
  OVO: 'Bayar dengan saldo OVO',
}

const variantOf = (item: DraftItem) =>
  item.product.variants.find((variant) => variant.name === item.variant) ?? item.product.variants[0]

const unitOf = (item: DraftItem) => item.product.promo_price + (variantOf(item)?.extra ?? 0)

export default function Checkout({
  draft,
  onChange,
  onBack,
  onConfirm,
}: {
  draft: Draft
  onChange: (partial: Partial<Draft>) => void
  onBack: () => void
  onConfirm: () => Promise<void>
}) {
  const [editing, setEditing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const items = draft.items
  const single = items.length === 1
  const totalBoxes = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + unitOf(item) * item.quantity, 0)
  const shipping = draft.delivery === 'delivery' ? DELIVERY_FEE : 0
  const total = subtotal + shipping

  const updateFirstItem = (partial: { variant?: string; quantity?: number }) => {
    const first = items[0]
    if (!first) return
    onChange({ items: [{ ...first, ...partial }, ...items.slice(1)] })
  }

  const submit = async () => {
    const next: Record<string, string> = {}
    if (!draft.scheduleDate) next.scheduleDate = 'Pilih tanggal.'
    if (!draft.scheduleTime) next.scheduleTime = 'Pilih jam.'
    if (draft.delivery === 'delivery') {
      if (draft.recipientName.trim().length < 3) next.recipientName = 'Nama penerima wajib diisi.'
      if (draft.recipientPhone.replace(/[^0-9]/g, '').length < 8) next.recipientPhone = 'Nomor HP minimal 8 digit.'
      if (draft.address.trim().length < 10) next.address = 'Alamat lengkap minimal 10 karakter.'
    }
    if (!draft.paymentMethod) next.paymentMethod = 'Pilih metode pembayaran.'
    setErrors(next)
    if (Object.keys(next).length > 0) {
      setError('Lengkapi data yang masih kurang dulu ya.')
      return
    }

    setError('')
    setSubmitting(true)
    try {
      await onConfirm()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat pesanan.')
    } finally {
      setSubmitting(false)
    }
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
        {single ? 'Kembali ke detail produk' : 'Kembali ke keranjang'}
      </button>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-dark">Langkah 2 dari 2</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-brown sm:text-3xl">
            Ringkasan pesanan
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-crust bg-white px-3 py-1.5 text-xs font-bold text-cocoa">
          <CalendarClock size={13} className="text-amber-dark" /> PO Batch #12
        </span>
      </div>

      <div className="mt-4 grid items-start gap-5 lg:grid-cols-[1.02fr_0.98fr] lg:gap-6">
        {/* Ringkasan cheesecake */}
        <div className="card overflow-hidden">
          <div className="border-b border-crust/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-brown">
                {single ? items[0]?.product.name : `${items.length} cheesecake dipilih`}
              </h2>
              <span className="pill bg-sand text-brown">{totalBoxes} box</span>
            </div>
            <ul className="mt-3 space-y-3">
              {items.map((item) => (
                <li key={`${item.product.id}-${item.variant}`} className="flex gap-3">
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                    className="h-16 w-16 shrink-0 rounded-2xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-brown">{item.product.name}</p>
                    <p className="text-xs text-cocoa">
                      {item.variant} • {item.quantity} box
                    </p>
                    <p className="text-[11px] text-cocoa">{rupiah(unitOf(item))} / box</p>
                  </div>
                  <p className="shrink-0 text-sm font-bold text-brown">{rupiah(unitOf(item) * item.quantity)}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="label mb-1">Jadwal {draft.delivery === 'delivery' ? 'dikirim' : 'diambil'}</p>
                <p className="text-sm font-bold text-brown">{formatScheduleDate(draft.scheduleDate)}</p>
                <p className="text-xs text-cocoa">Pukul {draft.scheduleTime || '-'} WIB</p>
              </div>
              {single ? (
                <button
                  type="button"
                  onClick={() => setEditing((value) => !value)}
                  className="btn-ghost min-h-[40px] px-3 text-xs"
                  aria-expanded={editing}
                >
                  <Pencil size={14} /> Ubah Pesanan
                  <ChevronDown size={14} className={`transition ${editing ? 'rotate-180' : ''}`} />
                </button>
              ) : (
                <button type="button" onClick={onBack} className="btn-ghost min-h-[40px] px-3 text-xs">
                  <Pencil size={14} /> Ubah di keranjang
                </button>
              )}
            </div>

            <div className="rounded-2xl border border-crust/60 bg-white p-3">
              <p className="label">Pilih tanggal & jam</p>
              <SchedulePicker
                date={draft.scheduleDate}
                time={draft.scheduleTime}
                onDate={(scheduleDate) => onChange({ scheduleDate })}
                onTime={(scheduleTime) => onChange({ scheduleTime })}
              />
            </div>

            {editing && single && items[0] && (
              <div className="animate-fade-up space-y-4 rounded-2xl border border-dashed border-amber/60 bg-amber-soft/40 p-3.5">
                <div>
                  <p className="label">Varian rasa</p>
                  <VariantPicker
                    variants={items[0].product.variants}
                    value={items[0].variant}
                    onChange={(variant) => updateFirstItem({ variant })}
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="label mb-1">Jumlah</p>
                    <QtyStepper
                      value={items[0].quantity}
                      max={items[0].product.stock}
                      onChange={(quantity) => updateFirstItem({ quantity })}
                      size="small"
                    />
                  </div>
                  <p className="text-xs font-semibold text-cocoa">
                    Sisa stok <span className="font-bold text-brown">{items[0].product.stock}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="btn-dark min-h-[40px] w-full text-xs"
                >
                  <Check size={14} /> Simpan perubahan
                </button>
              </div>
            )}

            {!editing && (
              <div className="rounded-2xl bg-sand/60 p-3">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-cocoa">
                  <CalendarClock size={12} /> Jadwal pickup / kirim
                </p>
                <p className="mt-1 text-xs leading-relaxed text-cocoa">
                  Jadwal dan metode penerimaan masih bisa diubah sebelum pesanan dikonfirmasi.
                </p>
              </div>
            )}

            <div className="rounded-2xl bg-sand/60 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-cocoa">
                {draft.delivery === 'delivery' ? <Truck size={12} /> : <MapPin size={12} />}
                {draft.delivery === 'delivery' ? 'Dikirim kurir' : 'Ambil di tempat'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-cocoa">
                {draft.delivery === 'delivery'
                  ? 'Kurir kami menghubungi nomor penerima sebelum berangkat.'
                  : 'Alamat pickup: Dapur Cheesecake Kita, Jl. Melati No. 18, Bandung.'}
              </p>
            </div>
          </div>
        </div>

        {/* Form penerimaan & pembayaran */}
        <div className="space-y-4">
          <div className="card p-4 sm:p-5">
            <h2 className="font-display text-base font-bold text-brown">Metode penerimaan</h2>
            <div className="mt-3">
              <DeliveryPicker value={draft.delivery} onChange={(delivery) => onChange({ delivery })} />
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Nama penerima" error={errors.recipientName}>
                <input
                  className="input"
                  placeholder="Nama lengkap"
                  value={draft.recipientName}
                  onChange={(event) => onChange({ recipientName: event.target.value })}
                />
              </Field>
              <Field label="No. HP penerima" error={errors.recipientPhone}>
                <input
                  className="input"
                  inputMode="tel"
                  placeholder="0812xxxxxxx"
                  value={draft.recipientPhone}
                  onChange={(event) => onChange({ recipientPhone: event.target.value })}
                />
              </Field>
            </div>

            {draft.delivery === 'delivery' && (
              <div className="mt-3 animate-fade-up">
                <Field
                  label="Alamat pengiriman"
                  error={errors.address}
                  hint="Sertakan nama jalan, nomor rumah, dan patokan."
                >
                  <textarea
                    className="input min-h-[92px] py-3"
                    placeholder="Contoh: Jl. Kenanga No. 12, RT 03/RW 05, dekat masjid, Bandung"
                    value={draft.address}
                    onChange={(event) => onChange({ address: event.target.value })}
                  />
                </Field>
              </div>
            )}
          </div>

          <div className="card p-4 sm:p-5">
            <h2 className="font-display text-base font-bold text-brown">Metode pembayaran</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {PAYMENT_METHODS.map((method) => {
                const Icon = PAYMENT_ICONS[method] ?? CreditCard
                const active = draft.paymentMethod === method
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => onChange({ paymentMethod: method })}
                    className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition ${
                      active ? 'border-amber bg-amber-soft shadow-sm' : 'border-crust bg-white hover:border-amber/70'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        active ? 'bg-amber text-brown' : 'bg-sand text-cocoa'
                      }`}
                    >
                      <Icon size={16} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-brown">{method}</span>
                      <span className="block text-[11px] leading-snug text-cocoa">{PAYMENT_NOTES[method]}</span>
                    </span>
                  </button>
                )
              })}
            </div>
            {errors.paymentMethod && (
              <p className="mt-2 text-xs font-semibold text-red-600">{errors.paymentMethod}</p>
            )}
          </div>

          <div className="card p-4 sm:p-5">
            <h2 className="font-display text-base font-bold text-brown">Rincian biaya</h2>
            <dl className="mt-3 space-y-2 text-sm">
              {items.map((item) => (
                <div key={`${item.product.id}-${item.variant}`} className="flex justify-between gap-2 text-cocoa">
                  <dt className="min-w-0">
                    <span className="line-clamp-1">
                      {rupiah(unitOf(item))} × {item.quantity} {item.product.name}
                    </span>
                    <span className="block text-[11px] text-cocoa/80">{item.variant}</span>
                  </dt>
                  <dd className="shrink-0 font-semibold text-brown">{rupiah(unitOf(item) * item.quantity)}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-2 text-cocoa">
                <dt>{draft.delivery === 'delivery' ? 'Ongkir kurir' : 'Ambil di tempat'}</dt>
                <dd className="font-semibold text-brown">{shipping === 0 ? 'Gratis' : rupiah(shipping)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-crust/60 pt-2.5">
                <dt className="font-bold text-brown">Total bayar</dt>
                <dd className="font-display text-xl font-bold text-brown">{rupiah(total)}</dd>
              </div>
            </dl>

            {error && (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>
            )}

            <button type="button" onClick={submit} disabled={submitting} className="btn-primary mt-4 w-full">
              {submitting ? <Spinner label="Mengirim pesanan..." /> : <><ShoppingBag size={17} /> Konfirmasi Pesanan</>}
            </button>
            <p className="mt-2 text-center text-[11px] text-cocoa">
              Status awal: <span className="font-semibold text-brown">Menunggu Konfirmasi Penjual</span>. Kamu masih
              bisa mengubah pesanan selama status ini.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
