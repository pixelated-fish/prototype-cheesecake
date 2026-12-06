import { ArrowRight, ShoppingBag, Trash2 } from 'lucide-react'
import { rupiah } from '../lib'
import type { CartItem } from '../types'
import { QtyStepper } from './ui'

export default function Cart({
  items,
  onQuantity,
  onRemove,
  onClear,
  onCheckout,
  onGoHome,
}: {
  items: CartItem[]
  onQuantity: (productId: number, variant: string, quantity: number) => void
  onRemove: (productId: number, variant: string) => void
  onClear: () => void
  onCheckout: () => void
  onGoHome: () => void
}) {
  const boxes = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)

  if (items.length === 0) {
    return (
      <div className="container-page py-14">
        <div className="card mx-auto max-w-md p-8 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-soft text-amber-dark">
            <ShoppingBag size={26} />
          </span>
          <h1 className="mt-4 font-display text-xl font-bold text-brown">Keranjang masih kosong</h1>
          <p className="mt-1.5 text-sm text-cocoa">
            Pilih cheesecake favoritmu, lalu tekan <span className="font-semibold text-brown">Masukkan ke Keranjang</span>{' '}
            supaya bisa memesan beberapa rasa sekaligus.
          </p>
          <button type="button" onClick={onGoHome} className="btn-primary mt-5 w-full">
            Lihat menu cheesecake
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="container-page pb-10 pt-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-dark">Keranjang belanja</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-brown sm:text-3xl">
            {items.length} cheesecake dipilih
          </h1>
          <p className="mt-1 text-sm text-cocoa">{boxes} box • ongkir dihitung di langkah berikutnya.</p>
        </div>
        <button type="button" onClick={onClear} className="btn-ghost px-4 text-xs">
          <Trash2 size={14} /> Kosongkan
        </button>
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="space-y-3">
          {items.map((item) => (
            <article key={`${item.productId}-${item.variant}`} className="card flex gap-3 p-3 sm:p-4">
              <img
                src={item.image}
                alt={item.name}
                className="h-20 w-20 shrink-0 rounded-2xl object-cover sm:h-24 sm:w-24"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-sm font-bold text-brown sm:text-base">{item.name}</h2>
                    <p className="text-xs text-cocoa">{item.variant}</p>
                    <p className="mt-0.5 text-xs text-cocoa">{rupiah(item.unitPrice)} / box</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(item.productId, item.variant)}
                    aria-label={`Hapus ${item.name}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-crust bg-white text-red-600 transition hover:bg-red-50"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="mt-2.5 flex items-end justify-between gap-2">
                  <QtyStepper
                    value={item.quantity}
                    max={Math.max(1, item.stock)}
                    onChange={(quantity) => onQuantity(item.productId, item.variant, quantity)}
                    size="small"
                  />
                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-cocoa">Subtotal</p>
                    <p className="font-display text-base font-bold text-brown">{rupiah(item.unitPrice * item.quantity)}</p>
                  </div>
                </div>
                {item.quantity >= item.stock && (
                  <p className="mt-1.5 text-[11px] font-semibold text-amber-dark">Sisa stok tinggal {item.stock} box.</p>
                )}
              </div>
            </article>
          ))}
        </div>

        <div className="card p-4 sm:p-5 lg:sticky lg:top-24">
          <h2 className="font-display text-base font-bold text-brown">Ringkasan keranjang</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-2 text-cocoa">
              <dt>Total box</dt>
              <dd className="font-semibold text-brown">{boxes} box</dd>
            </div>
            <div className="flex justify-between gap-2 text-cocoa">
              <dt>Subtotal</dt>
              <dd className="font-semibold text-brown">{rupiah(subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-2 text-cocoa">
              <dt>Ongkir</dt>
              <dd className="font-semibold text-brown">Dihitung nanti</dd>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-crust/60 pt-2.5">
              <dt className="font-bold text-brown">Perkiraan total</dt>
              <dd className="font-display text-xl font-bold text-brown">{rupiah(subtotal)}</dd>
            </div>
          </dl>

          <button type="button" onClick={onCheckout} className="btn-primary mt-4 w-full">
            <ShoppingBag size={17} /> Lanjut ke Checkout <ArrowRight size={16} />
          </button>
          <button type="button" onClick={onGoHome} className="btn-ghost mt-2 w-full">
            Tambah cheesecake lain
          </button>
          <p className="mt-2 text-center text-[11px] text-cocoa">
            Jumlah dan varian masih bisa diubah sebelum pesanan dikonfirmasi.
          </p>
        </div>
      </div>
    </div>
  )
}
