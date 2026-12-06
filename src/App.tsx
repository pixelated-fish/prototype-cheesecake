import { useCallback, useEffect, useState } from 'react'
import { CakeSlice, CheckCircle2, XCircle } from 'lucide-react'
import { api, clearToken, getToken } from './api'
import AuthModal from './components/AuthModal'
import Cart from './components/Cart'
import Checkout from './components/Checkout'
import Detail from './components/Detail'
import Home from './components/Home'
import Nav from './components/Nav'
import Orders from './components/Orders'
import SellerDashboard from './components/SellerDashboard'
import { Spinner } from './components/ui'
import type { CartItem, Draft, Order, Product, User } from './types'

const CART_KEY = 'cheesecake_cart'

type View = { name: 'home' } | { name: 'detail' } | { name: 'checkout' } | { name: 'cart' } | { name: 'orders' }

type PendingAction = { type: 'orders' } | { type: 'checkout'; draft: Draft }

export default function App() {
  const [products, setProducts] = useState<Product[]>([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState('')

  const [user, setUser] = useState<User | null>(null)
  const [view, setView] = useState<View>({ name: 'home' })
  const [selected, setSelected] = useState<Product | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_KEY)
      return raw ? (JSON.parse(raw) as CartItem[]) : []
    } catch {
      return []
    }
  })
  const [cartCheckout, setCartCheckout] = useState(false)

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart))
  }, [cart])

  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authNotice, setAuthNotice] = useState('')
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)

  const [orders, setOrders] = useState<Order[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersError, setOrdersError] = useState('')

  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null)

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone })
  }, [])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 3800)
    return () => window.clearTimeout(id)
  }, [toast])

  useEffect(() => {
    let active = true
    api
      .products()
      .then((result) => {
        if (active) setProducts(result.products)
      })
      .catch((error) => {
        if (active) setProductsError(error instanceof Error ? error.message : 'Gagal memuat produk.')
      })
      .finally(() => {
        if (active) setProductsLoading(false)
      })

    if (getToken()) {
      api
        .me()
        .then((result) => {
          if (active) setUser(result.user)
        })
        .catch(() => {
          clearToken()
        })
    }

    return () => {
      active = false
    }
  }, [])

  const refreshProducts = useCallback(async () => {
    try {
      const result = await api.products()
      setProducts(result.products)
    } catch {
      // Biarkan daftar lama tampil jika gagal memuat ulang.
    }
  }, [])

  // Jaga detail produk yang sedang dibuka tetap memakai stok terbaru.
  useEffect(() => {
    if (!selected) return
    const fresh = products.find((product) => product.id === selected.id)
    if (fresh && fresh !== selected) setSelected(fresh)
  }, [products, selected])

  const refreshOrders = useCallback(async () => {
    if (!user) return
    setOrdersLoading(true)
    setOrdersError('')
    try {
      const result = await api.orders()
      setOrders(result.orders)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal memuat pesanan.'
      setOrdersError(message)
      if (message.toLowerCase().includes('masuk') || message.toLowerCase().includes('sesi')) {
        setUser(null)
        setOrders([])
      }
    } finally {
      setOrdersLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (view.name === 'orders' && user) refreshOrders()
  }, [view.name, user, refreshOrders])

  const scrollTop = () => window.scrollTo({ top: 0, behavior: 'auto' })

  const goHome = () => {
    setView({ name: 'home' })
    scrollTop()
  }

  const openProduct = (product: Product) => {
    setSelected(product)
    setView({ name: 'detail' })
    scrollTop()
  }

  const openAuth = (mode: 'login' | 'register', notice = '') => {
    setAuthMode(mode)
    setAuthNotice(notice)
    setAuthOpen(true)
  }

  const handleOrder = (nextDraft: Draft) => {
    setCartCheckout(false)
    if (!user) {
      setPendingAction({ type: 'checkout', draft: nextDraft })
      openAuth('login', 'Masuk dulu untuk melanjutkan pesananmu.')
      return
    }
    setDraft(nextDraft)
    setView({ name: 'checkout' })
    scrollTop()
  }

  const addToCart = (item: CartItem) => {
    setCart((prev) => {
      const found = prev.find((entry) => entry.productId === item.productId && entry.variant === item.variant)
      if (!found) return [...prev, item]
      return prev.map((entry) =>
        entry === found ? { ...entry, quantity: Math.min(entry.quantity + item.quantity, entry.stock) } : entry,
      )
    })
    notify(`${item.name} (${item.variant}) masuk keranjang.`)
  }

  const changeCartQuantity = (productId: number, variant: string, quantity: number) => {
    setCart((prev) =>
      prev.map((entry) =>
        entry.productId === productId && entry.variant === variant
          ? { ...entry, quantity: Math.max(1, Math.min(quantity, Math.max(1, entry.stock))) }
          : entry,
      ),
    )
  }

  const removeCartItem = (productId: number, variant: string) => {
    setCart((prev) => prev.filter((entry) => !(entry.productId === productId && entry.variant === variant)))
  }

  const clearCart = () => {
    setCart([])
    notify('Keranjang dikosongkan.')
  }

  const goCart = () => {
    setView({ name: 'cart' })
    scrollTop()
  }

  const startCartCheckout = () => {
    const items = cart.flatMap((entry) => {
      const product = products.find((item) => item.id === entry.productId)
      if (!product || product.stock <= 0) return []
      const variant = product.variants.some((item) => item.name === entry.variant)
        ? entry.variant
        : product.variants[0]?.name
      if (!variant) return []
      return [{ product, variant, quantity: Math.min(entry.quantity, product.stock) }]
    })
    if (items.length === 0) {
      notify('Keranjang kosong atau stok cheesecake sudah habis.', 'error')
      return
    }
    const nextDraft: Draft = {
      items,
      delivery: 'pickup',
      scheduleDate: '',
      scheduleTime: '',
      address: '',
      recipientName: user?.name ?? '',
      recipientPhone: user?.phone ?? '',
      paymentMethod: 'QRIS',
    }
    setCartCheckout(true)
    if (!user) {
      setPendingAction({ type: 'checkout', draft: nextDraft })
      openAuth('login', 'Masuk dulu untuk melanjutkan pesanan dari keranjangmu.')
      return
    }
    setDraft(nextDraft)
    setView({ name: 'checkout' })
    scrollTop()
  }

  const goOrders = () => {
    if (!user) {
      setPendingAction({ type: 'orders' })
      openAuth('login', 'Masuk untuk melihat status pesananmu.')
      return
    }
    setView({ name: 'orders' })
    scrollTop()
    refreshOrders()
  }

  const handleAuth = (nextUser: User) => {
    setUser(nextUser)
    setAuthOpen(false)
    notify(
      nextUser.role === 'seller'
        ? `Selamat datang, ${nextUser.name.split(' ')[0]}! Kamu masuk sebagai penjual.`
        : `Selamat datang, ${nextUser.name.split(' ')[0]}!`,
    )

    if (pendingAction?.type === 'checkout') {
      setDraft({
        ...pendingAction.draft,
        recipientName: pendingAction.draft.recipientName || nextUser.name,
        recipientPhone: pendingAction.draft.recipientPhone || nextUser.phone,
      })
      setView({ name: 'checkout' })
      scrollTop()
    } else if (pendingAction?.type === 'orders') {
      setView({ name: 'orders' })
      scrollTop()
    }
    setPendingAction(null)
    setAuthNotice('')
  }

  const handleLogout = () => {
    clearToken()
    setUser(null)
    setOrders([])
    setAuthOpen(false)
    setView({ name: 'home' })
    setDraft(null)
    setCartCheckout(false)
    scrollTop()
    notify('Kamu sudah keluar. Sampai jumpa lagi!')
  }

  const confirmOrder = async () => {
    if (!draft) return
    try {
      const result = await api.createOrder(draft)
      notify(`Pesanan ${result.order.product_name} berhasil dibuat!`)
      setView({ name: 'orders' })
      scrollTop()
      await refreshProducts()
      if (user) {
        setOrdersLoading(true)
        const list = await api.orders()
        setOrders(list.orders)
        setOrdersLoading(false)
      }
      setDraft(null)
      if (cartCheckout) setCart([])
      setCartCheckout(false)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal membuat pesanan.'
      if (message.toLowerCase().includes('masuk') || message.toLowerCase().includes('sesi')) {
        setUser(null)
        setPendingAction(draft ? { type: 'checkout', draft } : null)
        openAuth('login', 'Sesi kamu berakhir. Masuk lagi untuk melanjutkan pesanan.')
      }
      throw error
    }
  }

  const active: 'home' | 'orders' | 'cart' =
    view.name === 'orders' ? 'orders' : view.name === 'cart' ? 'cart' : 'home'
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <div className="flex min-h-screen flex-col">
      <Nav
        user={user}
        active={active}
        cartCount={cartCount}
        onHome={goHome}
        onOrders={goOrders}
        onCart={goCart}
        onLogin={(mode) => openAuth(mode)}
        onLogout={handleLogout}
      />

      <main className="flex-1 pb-20 md:pb-0">
        {user?.role === 'seller' ? (
          <SellerDashboard notify={notify} />
        ) : productsLoading ? (
          <div className="container-page flex min-h-[60vh] items-center justify-center">
            <Spinner label="Menyiapkan menu cheesecake..." />
          </div>
        ) : productsError ? (
          <div className="container-page py-16">
            <div className="card mx-auto max-w-md p-8 text-center">
              <XCircle size={28} className="mx-auto text-red-500" />
              <h1 className="mt-3 font-display text-lg font-bold text-brown">Menu gagal dimuat</h1>
              <p className="mt-1 text-sm text-cocoa">{productsError}</p>
              <p className="mt-2 text-xs text-cocoa/80">
                Jalankan <code className="rounded bg-sand px-1.5 py-0.5 font-mono">npm run dev</code> agar backend dan
                frontend aktif bersamaan.
              </p>
              <button type="button" onClick={() => window.location.reload()} className="btn-primary mt-4 w-full">
                Coba lagi
              </button>
            </div>
          </div>
        ) : view.name === 'detail' && selected ? (
          <Detail
            product={selected}
            user={user}
            onBack={goHome}
            onOrder={handleOrder}
            onAddToCart={addToCart}
          />
        ) : view.name === 'checkout' && draft ? (
          <Checkout
            draft={draft}
            onChange={(partial) => setDraft((prev) => (prev ? { ...prev, ...partial } : prev))}
            onBack={() => {
              if (cartCheckout) setView({ name: 'cart' })
              else if (selected) setView({ name: 'detail' })
              else goHome()
              scrollTop()
            }}
            onConfirm={confirmOrder}
          />
        ) : view.name === 'cart' ? (
          <Cart
            items={cart}
            onQuantity={changeCartQuantity}
            onRemove={removeCartItem}
            onClear={clearCart}
            onCheckout={startCartCheckout}
            onGoHome={goHome}
          />
        ) : view.name === 'orders' ? (
          <Orders
            user={user}
            orders={orders}
            loading={ordersLoading}
            error={ordersError}
            products={products}
            onRefresh={refreshOrders}
            onProductsChanged={refreshProducts}
            onGoHome={goHome}
            onLogin={() => openAuth('login', 'Masuk untuk melihat pesananmu.')}
            notify={notify}
          />
        ) : (
          <Home products={products} onOpen={openProduct} />
        )}
      </main>

      <footer className="hidden border-t border-crust/60 bg-white/60 py-6 md:block">
        <div className="container-page flex flex-col items-start justify-between gap-3 text-xs text-cocoa sm:flex-row sm:items-center">
          <span className="inline-flex items-center gap-2 font-bold text-brown">
            <CakeSlice size={16} className="text-amber-dark" /> Cheesecake Kita UMKM
          </span>
          <span>Pre-order batch #{12} • Dibuat homemade di Bandung • © 2026</span>
        </div>
      </footer>

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        notice={authNotice}
        onClose={() => {
          setAuthOpen(false)
          setPendingAction(null)
          setAuthNotice('')
        }}
        onAuth={handleAuth}
      />

      {toast && (
        <div
          className={`fixed bottom-20 left-1/2 z-[90] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lift md:bottom-6 ${
            toast.tone === 'error' ? 'bg-red-600 text-white' : 'bg-brown text-cream'
          }`}
          role="status"
        >
          {toast.tone === 'error' ? <XCircle size={17} /> : <CheckCircle2 size={17} className="text-amber" />}
          <span className="flex-1">{toast.message}</span>
        </div>
      )}
    </div>
  )
}
