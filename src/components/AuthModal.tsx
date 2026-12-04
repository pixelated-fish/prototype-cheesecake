import { useEffect, useState } from 'react'
import { CakeSlice, Eye, EyeOff, LogIn, Sparkles, UserPlus } from 'lucide-react'
import { api, setToken } from '../api'
import type { User } from '../types'
import { Field, Modal, Spinner } from './ui'

type Mode = 'login' | 'register'

export default function AuthModal({
  open,
  initialMode,
  notice,
  onClose,
  onAuth,
}: {
  open: boolean
  initialMode: Mode
  notice?: string
  onClose: () => void
  onAuth: (user: User) => void
}) {
  const [mode, setMode] = useState<Mode>(initialMode)
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    if (!open) return
    setMode(initialMode)
    setErrors({})
    setServerError('')
    setLoading(false)
  }, [open, initialMode])

  const update = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: '' }))
    setServerError('')
  }

  const validate = () => {
    const next: Record<string, string> = {}
    if (mode === 'register') {
      if (form.name.trim().length < 3) next.name = 'Nama lengkap minimal 3 karakter.'
      if (!/^[0-9+\s-]{8,}$/.test(form.phone.trim())) next.phone = 'Masukkan nomor HP yang valid (min. 8 digit).'
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Format email belum valid.'
    if (form.password.length < 6) next.password = 'Password minimal 6 karakter.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!validate()) return
    setLoading(true)
    setServerError('')
    try {
      const result =
        mode === 'login'
          ? await api.login({ email: form.email.trim(), password: form.password })
          : await api.register({
              name: form.name.trim(),
              email: form.email.trim(),
              phone: form.phone.trim(),
              password: form.password,
            })
      setToken(result.token)
      onAuth(result.user)
      setForm({ name: '', email: '', phone: '', password: '' })
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Terjadi kesalahan.')
    } finally {
      setLoading(false)
    }
  }

  const fillDemo = (email = 'demo@cheesecake.id') => {
    setMode('login')
    setForm({ name: '', email, phone: '', password: 'password123' })
    setErrors({})
    setServerError('')
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'login' ? 'Masuk ke akun kamu' : 'Buat akun baru'}
      subtitle="Pesanan tersimpan rapi dan bisa dipantau kapan saja."
    >
      <div className="mb-5 flex items-center gap-3 rounded-2xl bg-amber-soft p-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber text-brown">
          <CakeSlice size={20} />
        </span>
        <p className="text-xs leading-relaxed text-cocoa">
          <span className="font-bold text-brown">Cheesecake Kita UMKM</span> — pre-order batch #12 dibuka. Masuk untuk
          melanjutkan pesanan.
        </p>
      </div>

      {notice && (
        <p className="mb-4 rounded-2xl border border-amber/40 bg-white px-3 py-2 text-xs font-semibold text-amber-dark">
          {notice}
        </p>
      )}

      <div className="mb-5 grid grid-cols-2 gap-1 rounded-full bg-white p-1 ring-1 ring-crust/70">
        <button
          type="button"
          onClick={() => {
            setMode('login')
            setErrors({})
            setServerError('')
          }}
          className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full text-sm font-bold transition ${
            mode === 'login' ? 'bg-brown text-cream shadow-sm' : 'text-cocoa hover:text-brown'
          }`}
        >
          <LogIn size={15} /> Masuk
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register')
            setErrors({})
            setServerError('')
          }}
          className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full text-sm font-bold transition ${
            mode === 'register' ? 'bg-brown text-cream shadow-sm' : 'text-cocoa hover:text-brown'
          }`}
        >
          <UserPlus size={15} /> Daftar
        </button>
      </div>

      <form onSubmit={submit} className="space-y-3.5" noValidate>
        {mode === 'register' && (
          <Field label="Nama lengkap" error={errors.name}>
            <input
              className="input"
              autoComplete="name"
              placeholder="Contoh: Sinta Ayu"
              value={form.name}
              onChange={(event) => update('name', event.target.value)}
            />
          </Field>
        )}

        <Field label="Email" error={errors.email}>
          <input
            className="input"
            type="email"
            autoComplete="email"
            placeholder="nama@email.com"
            value={form.email}
            onChange={(event) => update('email', event.target.value)}
          />
        </Field>

        {mode === 'register' && (
          <Field label="No. HP" error={errors.phone} hint="Dipakai penjual untuk konfirmasi pesanan.">
            <input
              className="input"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0812xxxxxxx"
              value={form.phone}
              onChange={(event) => update('phone', event.target.value)}
            />
          </Field>
        )}

        <Field label="Password" error={errors.password}>
          <div className="relative">
            <input
              className="input pr-12"
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="Minimal 6 karakter"
              value={form.password}
              onChange={(event) => update('password', event.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              className="absolute inset-y-0 right-1 flex w-10 items-center justify-center text-cocoa hover:text-brown"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </Field>

        {serverError && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{serverError}</p>
        )}

        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? <Spinner label="Memproses..." /> : mode === 'login' ? 'Masuk sekarang' : 'Daftar sekarang'}
        </button>
      </form>

      <button
        type="button"
        onClick={() => fillDemo()}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-crust bg-white/60 px-3 py-2.5 text-xs font-semibold text-cocoa transition hover:border-amber hover:text-brown"
      >
        <Sparkles size={14} className="text-amber-dark" />
        Coba akun pembeli (demo@cheesecake.id / password123)
      </button>
      <button
        type="button"
        onClick={() => fillDemo('seller@cheesecake.id')}
        className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-amber/60 bg-amber-soft/50 px-3 py-2.5 text-xs font-semibold text-brown transition hover:border-amber"
      >
        <Sparkles size={14} className="text-amber-dark" />
        Coba akun penjual (seller@cheesecake.id / password123)
      </button>
    </Modal>
  )
}
