import { useEffect, useRef, useState } from 'react'
import { CakeSlice, House, LogIn, LogOut, ReceiptText, ShoppingCart, Store } from 'lucide-react'
import type { User } from '../types'
import { Avatar } from './ui'

type Props = {
  user: User | null
  active: 'home' | 'orders' | 'cart'
  cartCount: number
  onHome: () => void
  onOrders: () => void
  onCart: () => void
  onLogin: (mode: 'login' | 'register') => void
  onLogout: () => void
}

function CartBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber px-1 text-[10px] font-bold text-brown ring-2 ring-cream">
      {count > 9 ? '9+' : count}
    </span>
  )
}

function ProfileMenu({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-[44px] items-center gap-2 rounded-full border border-crust bg-white py-1 pl-1 pr-3 transition hover:border-amber"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Avatar name={user.name} small />
        <span className="hidden max-w-[120px] truncate text-sm font-bold text-brown sm:block">
          {user.name.split(' ')[0]}
        </span>
      </button>

      {open && (
        <div
          className="absolute right-0 top-[52px] w-60 animate-pop rounded-2xl border border-crust bg-white p-2 shadow-lift"
          role="menu"
        >
          <div className="rounded-xl bg-sand/60 px-3 py-2.5">
            <p className="truncate text-sm font-bold text-brown">{user.name}</p>
            <p className="truncate text-xs text-cocoa">{user.email}</p>
            <p className="mt-0.5 text-xs text-cocoa">{user.phone}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onLogout()
            }}
            className="mt-1 flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 text-sm font-semibold text-red-600 transition hover:bg-red-50"
          >
            <LogOut size={16} /> Keluar
          </button>
        </div>
      )}
    </div>
  )
}

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber text-brown shadow-sm">
        <CakeSlice size={21} />
      </span>
      <span className="leading-tight">
        <span className="block font-display text-[15px] font-bold tracking-tight text-brown">Cheesecake Kita</span>
        {!compact && <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-cocoa">UMKM</span>}
      </span>
    </span>
  )
}

export default function Nav({ user, active, cartCount, onHome, onOrders, onCart, onLogin, onLogout }: Props) {
  const isSeller = user?.role === 'seller'

  return (
    <>
      {/* Header mobile */}
      <header className="sticky top-0 z-40 border-b border-crust/60 bg-cream/90 backdrop-blur md:hidden">
        <div className="container-page flex h-16 items-center justify-between">
          <button type="button" onClick={onHome} aria-label="Beranda Cheesecake Kita">
            <Logo compact />
          </button>
          <div className="flex items-center gap-2">
            {!isSeller && (
              <button
                type="button"
                onClick={onCart}
                aria-label={`Keranjang${cartCount > 0 ? `, ${cartCount} box` : ''}`}
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-crust bg-white text-brown transition hover:border-amber"
              >
                <ShoppingCart size={18} />
                <CartBadge count={cartCount} />
              </button>
            )}
            {user ? (
              <ProfileMenu user={user} onLogout={onLogout} />
            ) : (
              <button type="button" onClick={() => onLogin('login')} className="btn-primary px-4">
                <LogIn size={15} /> Masuk
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Header desktop */}
      <header className="sticky top-0 z-40 hidden border-b border-crust/60 bg-cream/90 backdrop-blur md:block">
        <div className="container-page flex h-[72px] items-center justify-between gap-6">
          <button type="button" onClick={onHome} aria-label="Beranda Cheesecake Kita">
            <Logo />
          </button>

          {isSeller ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-brown px-4 py-2.5 text-sm font-bold text-cream">
              <Store size={16} /> Dashboard Penjual
            </span>
          ) : (
            <nav className="flex items-center gap-1 rounded-full border border-crust/70 bg-white/70 p-1">
              <button
                type="button"
                onClick={onHome}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-5 text-sm font-bold transition ${
                  active === 'home' ? 'bg-brown text-cream shadow-sm' : 'text-cocoa hover:text-brown'
                }`}
              >
                <House size={16} /> Beranda
              </button>
              <button
                type="button"
                onClick={onCart}
                className={`relative inline-flex min-h-[40px] items-center gap-2 rounded-full px-5 text-sm font-bold transition ${
                  active === 'cart' ? 'bg-brown text-cream shadow-sm' : 'text-cocoa hover:text-brown'
                }`}
              >
                <ShoppingCart size={16} /> Keranjang
                {cartCount > 0 && (
                  <span className="rounded-full bg-amber px-1.5 text-[10px] font-bold text-brown">{cartCount}</span>
                )}
              </button>
              <button
                type="button"
                onClick={onOrders}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-5 text-sm font-bold transition ${
                  active === 'orders' ? 'bg-brown text-cream shadow-sm' : 'text-cocoa hover:text-brown'
                }`}
              >
                <ReceiptText size={16} /> Pesanan
              </button>
            </nav>
          )}

          <div className="flex items-center gap-2">
            {user ? (
              <ProfileMenu user={user} onLogout={onLogout} />
            ) : (
              <>
                <button type="button" onClick={() => onLogin('register')} className="btn-ghost">
                  Daftar
                </button>
                <button type="button" onClick={() => onLogin('login')} className="btn-primary">
                  <LogIn size={15} /> Masuk
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Bottom nav mobile (hanya pembeli) */}
      {!isSeller && (
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-crust/70 bg-white/95 backdrop-blur md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        aria-label="Navigasi utama"
      >
        <div className="mx-auto flex h-16 max-w-md items-stretch">
          <button
            type="button"
            onClick={onHome}
            className={`flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-bold transition ${
              active === 'home' ? 'text-amber-dark' : 'text-cocoa/70'
            }`}
          >
            <span
              className={`flex h-9 w-14 items-center justify-center rounded-full transition ${
                active === 'home' ? 'bg-amber-soft' : ''
              }`}
            >
              <House size={19} />
            </span>
            Beranda
          </button>
          <button
            type="button"
            onClick={onOrders}
            className={`flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-bold transition ${
              active === 'orders' ? 'text-amber-dark' : 'text-cocoa/70'
            }`}
          >
            <span
              className={`flex h-9 w-14 items-center justify-center rounded-full transition ${
                active === 'orders' ? 'bg-amber-soft' : ''
              }`}
            >
              <ReceiptText size={19} />
            </span>
            Pesanan
          </button>
          <button
            type="button"
            onClick={onCart}
            className={`relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-bold transition ${
              active === 'cart' ? 'text-amber-dark' : 'text-cocoa/70'
            }`}
          >
            <span
              className={`relative flex h-9 w-14 items-center justify-center rounded-full transition ${
                active === 'cart' ? 'bg-amber-soft' : ''
              }`}
            >
              <ShoppingCart size={19} />
              <CartBadge count={cartCount} />
            </span>
            Keranjang
          </button>
        </div>
      </nav>
      )}
    </>
  )
}

