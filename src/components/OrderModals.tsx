import { useEffect, useState } from 'react'
import { AlertTriangle, Check, Save, Trash2 } from 'lucide-react'
import { api } from '../api'
import {
  COMPLAINT_CATEGORIES,
  DELIVERY_FEE,
  PAYMENT_METHODS,
  rupiah,
} from '../lib'
import type { Draft, Order, Product } from '../types'
import { DeliveryPicker, Field, Modal, QtyStepper, SchedulePicker, Spinner, VariantPicker } from './ui'


export function EditOrderModal({
  order,
  product,
  open,
  onClose,
  onSaved,
}: {
  order: Order | null
  product?: Product
  open: boolean
  onClose: () => void
  onSaved: (order: Order) => void
}) {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open || !order || !product) return
    setDraft({
      items: [
        {
          product,
          variant: product.variants.some((item) => item.name === order.variant)
            ? order.variant
            : product.variants[0].name,
          // Stok produk sudah dikurangi pesanan ini, jadi jumlah lama tetap bisa dipilih.
          quantity: Math.min(order.quantity, product.stock + order.quantity),
        },
      ],
      delivery: order.delivery_method,
      scheduleDate: order.schedule_date,
      scheduleTime: order.schedule_time || '',
      address: order.address ?? '',
      recipientName: order.recipient_name ?? '',
      recipientPhone: order.recipient_phone ?? '',
      paymentMethod: order.payment_method,
    })
    setError('')
    setSaving(false)
  }, [open, order, product])

  const update = (partial: Partial<Draft>) => setDraft((prev) => (prev ? { ...prev, ...partial } : prev))

  if (!order) return null
  if (!product || !draft) {
    return (
      <Modal open={open} onClose={onClose} title="Ubah pesanan">
        <p className="text-sm text-cocoa">Produk untuk pesanan ini sudah tidak tersedia, jadi pesanan tidak bisa diubah.</p>
      </Modal>
    )
  }

  const available = product.stock + order.quantity
  const line = draft.items[0]
  const variant = line?.product.variants.find((item) => item.name === line.variant)
  const unit = (line?.product.promo_price ?? 0) + (variant?.extra ?? 0)
  const total = unit * (line?.quantity ?? 0) + (draft.delivery === 'delivery' ? DELIVERY_FEE : 0)

  const save = async () => {
    const problems: Record<string, string> = {}
    if (draft.delivery === 'delivery') {
      if (draft.recipientName.trim().length < 3) problems.recipientName = 'Nama penerima wajib diisi.'
      if (draft.recipientPhone.replace(/[^0-9]/g, '').length < 8) problems.recipientPhone = 'Nomor HP minimal 8 digit.'
      if (draft.address.trim().length < 10) problems.address = 'Alamat minimal 10 karakter.'
    }
    if (Object.keys(problems).length > 0) {
      setError('Lengkapi data penerimaan dulu ya.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const result = await api.updateOrder(order.id, draft)
      onSaved(result.order)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ubah pesanan"
      subtitle={`${order.product_name} • #${String(order.id).padStart(4, '0')}`}
      wide
    >
      <div className="space-y-4">
        <div>
          <p className="label">Varian rasa</p>
          <VariantPicker
            variants={product.variants}
            value={line?.variant ?? ''}
            onChange={(nextVariant) =>
              update({ items: [{ ...line, variant: nextVariant }, ...draft.items.slice(1)] })
            }
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="label mb-1">Jumlah pesanan</p>
            <QtyStepper
              value={line?.quantity ?? 1}
              max={available}
              onChange={(quantity) => update({ items: [{ ...line, quantity }, ...draft.items.slice(1)] })}
            />
          </div>
          <p className="text-xs font-semibold text-cocoa">
            Sisa stok <span className="font-bold text-brown">{available}</span>
          </p>
        </div>

        <div>
          <p className="label">Metode penerimaan</p>
          <DeliveryPicker value={draft.delivery} onChange={(delivery) => update({ delivery })} />
        </div>

        <div>
          <p className="label">Jadwal</p>
          <SchedulePicker
            date={draft.scheduleDate}
            time={draft.scheduleTime}
            onDate={(scheduleDate) => update({ scheduleDate })}
            onTime={(scheduleTime) => update({ scheduleTime })}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nama penerima">
            <input
              className="input"
              value={draft.recipientName}
              onChange={(event) => update({ recipientName: event.target.value })}
            />
          </Field>
          <Field label="No. HP penerima">
            <input
              className="input"
              inputMode="tel"
              value={draft.recipientPhone}
              onChange={(event) => update({ recipientPhone: event.target.value })}
            />
          </Field>
        </div>

        {draft.delivery === 'delivery' && (
          <Field label="Alamat pengiriman">
            <textarea
              className="input min-h-[80px] py-3"
              value={draft.address}
              onChange={(event) => update({ address: event.target.value })}
            />
          </Field>
        )}

        <Field label="Metode pembayaran">
          <select
            className="input"
            value={draft.paymentMethod}
            onChange={(event) => update({ paymentMethod: event.target.value })}
          >
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </select>
        </Field>

        <div className="flex items-center justify-between rounded-2xl bg-sand/70 px-4 py-3">
          <span className="text-sm font-semibold text-cocoa">Total setelah diubah</span>
          <span className="font-display text-xl font-bold text-brown">{rupiah(total)}</span>
        </div>

        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}

        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <button type="button" onClick={save} disabled={saving} className="btn-primary flex-1">
            {saving ? <Spinner label="Menyimpan..." /> : <><Save size={16} /> Simpan perubahan</>}
          </button>
          <button type="button" onClick={onClose} className="btn-ghost flex-1">
            Batal
          </button>
        </div>
      </div>
    </Modal>
  )
}

export function ComplaintModal({
  order,
  open,
  onClose,
  onSaved,
}: {
  order: Order | null
  open: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!open) return
    setCategory('')
    setDescription('')
    setError('')
    setSaving(false)
    setDone(false)
  }, [open])

  if (!order) return null

  const submit = async () => {
    if (!category) return setError('Pilih kategori kendala dulu.')
    if (description.trim().length < 10) return setError('Ceritakan kendalamu minimal 10 karakter.')
    setSaving(true)
    setError('')
    try {
      await api.createComplaint({ orderId: order.id, category, description: description.trim() })
      setDone(true)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim komplain.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ajukan komplain"
      subtitle={`Pesanan #${String(order.id).padStart(4, '0')} • ${order.product_name}`}
    >
      {done ? (
        <div className="py-4 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-leaf/15 text-leaf">
            <Check size={24} />
          </span>
          <h3 className="mt-3 font-display text-lg font-bold text-brown">Komplain terkirim</h3>
          <p className="mt-1 text-sm text-cocoa">
            Tim penjual akan meninjau laporanmu dan menghubungi lewat chat pesanan ini.
          </p>
          <button type="button" onClick={onClose} className="btn-primary mt-4 w-full">
            Mengerti
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <p className="label">Kategori kendala</p>
            <div className="flex flex-wrap gap-2">
              {COMPLAINT_CATEGORIES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setCategory(item)
                    setError('')
                  }}
                  className={`chip ${category === item ? 'chip-active' : ''}`}
                >
                  {category === item && <Check size={14} className="text-amber-dark" />}
                  {item}
                </button>
              ))}
            </div>
          </div>

          <Field label="Deskripsi kendala" hint="Sertakan detail seperti rasa, jumlah, atau kondisi kemasan.">
            <textarea
              className="input min-h-[110px] py-3"
              placeholder="Contoh: Pesanan yang datang varian Dark Choco, padahal saya pesan Matcha."
              value={description}
              onChange={(event) => {
                setDescription(event.target.value)
                setError('')
              }}
            />
          </Field>

          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}

          <button type="button" onClick={submit} disabled={saving} className="btn-primary w-full">
            {saving ? <Spinner label="Mengirim..." /> : <><AlertTriangle size={16} /> Kirim komplain</>}
          </button>
        </div>
      )}
    </Modal>
  )
}

const CANCEL_REASONS = ['Salah pilih varian', 'Salah jumlah pesanan', 'Ingin ganti jadwal', 'Berubah pikiran']

export function CancelModal({
  order,
  open,
  onClose,
  onSaved,
}: {
  order: Order | null
  open: boolean
  onClose: () => void
  onSaved: (order: Order) => void
}) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setReason('')
    setError('')
    setSaving(false)
  }, [open])

  if (!order) return null

  const submit = async () => {
    if (reason.trim().length < 5) return setError('Tuliskan alasan pembatalan minimal 5 karakter.')
    setSaving(true)
    setError('')
    try {
      const result = await api.cancelOrder(order.id, reason.trim())
      onSaved(result.order)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membatalkan pesanan.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Batalkan pesanan?"
      subtitle={`Pesanan #${String(order.id).padStart(4, '0')} • ${order.product_name}`}
    >
      <div className="space-y-4">
        <div className="flex gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3">
          <Trash2 size={16} className="mt-0.5 shrink-0 text-red-600" />
          <p className="text-xs leading-relaxed text-red-700">
            Pesanan yang dibatalkan tidak bisa diaktifkan kembali. Kamu perlu membuat pesanan baru jika berubah pikiran.
          </p>
        </div>

        <div>
          <p className="label">Alasan pembatalan</p>
          <div className="flex flex-wrap gap-2">
            {CANCEL_REASONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setReason(item)
                  setError('')
                }}
                className={`chip ${reason === item ? 'chip-active' : ''}`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <Field label="Atau tulis alasan sendiri">
          <textarea
            className="input min-h-[84px] py-3"
            placeholder="Alasan pembatalan..."
            value={reason}
            onChange={(event) => {
              setReason(event.target.value)
              setError('')
            }}
          />
        </Field>

        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-red-600 px-5 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
          >
            {saving ? <Spinner label="Membatalkan..." /> : <><Trash2 size={16} /> Ya, batalkan</>}
          </button>
          <button type="button" onClick={onClose} className="btn-ghost flex-1">
            Kembali
          </button>
        </div>
      </div>
    </Modal>
  )
}

