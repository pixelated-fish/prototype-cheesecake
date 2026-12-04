import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, Minus, Plus, Star, X } from 'lucide-react'
import { api } from '../api'
import { formatScheduleShort, statusLabel, statusStyles } from '../lib'
import type { DeliveryMethod, ScheduleSlot, Variant } from '../types'

export function Stars({ rating, reviews, size = 14 }: { rating: number; reviews?: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-cocoa">
      <Star size={size} className="fill-amber text-amber" />
      <span className="text-brown">{rating.toFixed(1)}</span>
      {typeof reviews === 'number' && <span className="font-medium text-cocoa/80">({reviews})</span>}
    </span>
  )
}

export function StatusPill({ status, method }: { status: string; method: DeliveryMethod }) {
  return <span className={`pill ${statusStyles(status)}`}>{statusLabel(status, method)}</span>
}

export function Avatar({ name, small = false }: { name: string; small?: boolean }) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('')
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-brown font-bold text-cream ${
        small ? 'h-9 w-9 text-xs' : 'h-10 w-10 text-sm'
      }`}
    >
      {initials || 'CK'}
    </span>
  )
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-brown/50 backdrop-blur-[2px] sm:items-center sm:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div
        className={`flex max-h-[92vh] w-full animate-slide-up flex-col rounded-t-3xl bg-cream shadow-lift sm:animate-pop sm:rounded-3xl ${
          wide ? 'sm:max-w-2xl' : 'sm:max-w-md'
        }`}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-start justify-between gap-4 border-b border-crust/60 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-lg font-bold text-brown">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-cocoa">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-crust bg-white text-cocoa transition hover:bg-sand hover:text-brown"
          >
            <X size={16} />
          </button>
        </div>
        <div className="no-scrollbar overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string
  error?: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-xs font-semibold text-red-600">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-cocoa/80">{hint}</span>
      ) : null}
    </label>
  )
}

export function QtyStepper({
  value,
  max,
  onChange,
  size = 'normal',
}: {
  value: number
  max: number
  onChange: (next: number) => void
  size?: 'normal' | 'small'
}) {
  const btn = size === 'small' ? 'h-9 w-9' : 'h-11 w-11'
  return (
    <div className="inline-flex items-center gap-3 rounded-full border border-crust bg-white p-1">
      <button
        type="button"
        aria-label="Kurangi jumlah"
        onClick={() => onChange(Math.max(1, value - 1))}
        disabled={value <= 1}
        className={`flex ${btn} items-center justify-center rounded-full text-brown transition hover:bg-sand disabled:opacity-40`}
      >
        <Minus size={16} />
      </button>
      <span className="min-w-[24px] text-center text-base font-bold tabular-nums text-brown">{value}</span>
      <button
        type="button"
        aria-label="Tambah jumlah"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        className={`flex ${btn} items-center justify-center rounded-full text-brown transition hover:bg-sand disabled:opacity-40`}
      >
        <Plus size={16} />
      </button>
    </div>
  )
}

export function VariantPicker({
  variants,
  value,
  onChange,
}: {
  variants: Variant[]
  value: string
  onChange: (name: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {variants.map((variant) => {
        const active = variant.name === value
        return (
          <button
            key={variant.name}
            type="button"
            onClick={() => onChange(variant.name)}
            className={`chip ${active ? 'chip-active' : ''}`}
          >
            {active && <Check size={14} className="text-amber-dark" />}
            {variant.name}
            {variant.extra > 0 && (
              <span className="text-[11px] font-bold text-cocoa/80">+{variant.extra / 1000}rb</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function SchedulePicker({
  date,
  time,
  onDate,
  onTime,
}: {
  date: string
  time: string
  onDate: (value: string) => void
  onTime: (value: string) => void
}) {
  const [slots, setSlots] = useState<ScheduleSlot[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api
      .schedule()
      .then((result) => {
        if (active) setSlots(result.slots)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Jadwal gagal dimuat.')
      })
    return () => {
      active = false
    }
  }, [])

  const dates = slots ? Array.from(new Set(slots.map((slot) => slot.date))) : []

  // Pilih tanggal/jam tersedia pertama saat jadwal masuk atau pilihan lama sudah tidak valid.
  useEffect(() => {
    if (!slots || slots.length === 0) return
    const availableDates = Array.from(new Set(slots.map((slot) => slot.date)))
    const nextDate = availableDates.includes(date) ? date : availableDates[0]
    if (nextDate !== date) onDate(nextDate)
    const options = slots.filter((slot) => slot.date === nextDate)
    if (!options.some((slot) => slot.time === time)) {
      const firstOpen = options.find((slot) => slot.remaining > 0) ?? options[0]
      if (firstOpen) onTime(firstOpen.time)
    }
    // onDate/onTime sengaja tidak masuk dependensi: hanya jalan saat data jadwal berubah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots])

  if (error) {
    return <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>
  }

  if (!slots) {
    return (
      <div className="flex min-h-[52px] items-center">
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-cocoa">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-crust border-t-amber-dark" />
          Memuat jadwal...
        </span>
      </div>
    )
  }

  const options = slots.filter((slot) => slot.date === date)

  return (
    <div className="space-y-3">
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {dates.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => onDate(value)}
            className={`flex min-h-[52px] shrink-0 flex-col items-center justify-center rounded-2xl border px-3.5 text-xs font-semibold transition ${
              date === value
                ? 'border-amber bg-amber-soft text-brown shadow-sm'
                : 'border-crust bg-white text-cocoa hover:border-amber'
            }`}
          >
            {formatScheduleShort(value)}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((slot) => {
          const full = slot.remaining <= 0 && slot.time !== time
          return (
            <button
              key={slot.time}
              type="button"
              onClick={() => onTime(slot.time)}
              disabled={full}
              className={`chip ${time === slot.time ? 'chip-active' : ''} ${full ? 'cursor-not-allowed opacity-50' : ''}`}
            >
              {time === slot.time && <Check size={14} className="text-amber-dark" />}
              {slot.time}
              <span className="text-[10px] font-bold text-cocoa/70">
                {full ? 'penuh' : `sisa ${slot.remaining}`}
              </span>
            </button>
          )
        })}
      </div>
      <p className="text-[11px] text-cocoa/80">
        Kapasitas tiap slot terbatas. Pilih jam lain bila bertanda penuh.
      </p>
    </div>
  )
}

export function DeliveryPicker({
  value,
  onChange,
}: {
  value: DeliveryMethod
  onChange: (method: DeliveryMethod) => void
}) {
  const options: { key: DeliveryMethod; title: string; desc: string }[] = [
    { key: 'pickup', title: 'Ambil di Tempat', desc: 'Gratis, ambil sesuai jadwal' },
    { key: 'delivery', title: 'Kirim Kurir', desc: 'Ongkir Rp12.000 area kota' },
  ]
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {options.map((option) => {
        const active = value === option.key
        return (
          <button
            key={option.key}
            type="button"
            onClick={() => onChange(option.key)}
            className={`rounded-2xl border p-3.5 text-left transition ${
              active ? 'border-amber bg-amber-soft shadow-sm' : 'border-crust bg-white hover:border-amber/70'
            }`}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-brown">{option.title}</span>
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                  active ? 'border-amber-dark bg-amber-dark text-white' : 'border-crust'
                }`}
              >
                {active && <Check size={12} />}
              </span>
            </span>
            <span className="mt-0.5 block text-xs text-cocoa">{option.desc}</span>
          </button>
        )
      })}
    </div>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm font-semibold text-cocoa">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-crust border-t-amber-dark" />
      {label}
    </span>
  )
}
