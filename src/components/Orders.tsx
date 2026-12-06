import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock3,
  MapPin,
  MessageCircle,
  Package,
  Pencil,
  Receipt,
  RefreshCw,
  Store,
  Truck,
  XCircle,
} from 'lucide-react'
import { api } from '../api'
import {
  canEdit,
  formatOrderDate,
  formatScheduleDate,
  isCanceled,
  isFinished,
  rupiah,
  stageIndex,
  STATUS_STEPS,
} from '../lib'
import type { Complaint, Order, Product, User } from '../types'
import ChatSheet from './ChatSheet'
import { CancelModal, ComplaintModal, EditOrderModal } from './OrderModals'
import { Spinner, StatusPill } from './ui'

const COMPLAINT_STATUS_STYLES: Record<string, string> = {
  Baru: 'bg-amber-soft text-amber-dark',
  Diproses: 'bg-sand text-brown',
  Selesai: 'bg-leaf/15 text-leaf',
}

function Tracker({ order }: { order: Order }) {
  const idx = stageIndex(order.status)
  const finished = isFinished(order.status)

  return (
    <ol className="mt-4 grid gap-2 sm:grid-cols-4 sm:gap-1.5">
      {STATUS_STEPS.map((label, index) => {
        const done = finished || index < idx
        const active = !finished && index === idx
        const display =
          index === 3 ? (order.delivery_method === 'delivery' ? 'Dalam Pengiriman' : 'Siap Diambil') : label
        return (
          <li key={label} className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-1">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                done
                  ? 'bg-leaf text-white'
                  : active
                    ? 'bg-amber text-brown ring-4 ring-amber/25'
                    : 'border border-crust bg-white text-cocoa/60'
              }`}
            >
              {done ? <Check size={12} /> : index + 1}
            </span>
            <span
              className={`text-[11px] font-semibold leading-tight ${
                done || active ? 'text-brown' : 'text-cocoa/60'
              }`}
            >
              {display}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export default function Orders({
  user,
  orders,
  loading,
  error,
  products,
  onRefresh,
  onProductsChanged,
  onGoHome,
  onLogin,
  notify,
}: {
  user: User | null
  orders: Order[]
  loading: boolean
  error: string
  products: Product[]
  onRefresh: () => void
  onProductsChanged: () => void
  onGoHome: () => void
  onLogin: () => void
  notify: (message: string, tone?: 'success' | 'error') => void
}) {
  const [chatOrder, setChatOrder] = useState<Order | null>(null)
  const [editOrder, setEditOrder] = useState<Order | null>(null)
  const [complaintOrder, setComplaintOrder] = useState<Order | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null)
  const [completingId, setCompletingId] = useState<number | null>(null)
  const [complaints, setComplaints] = useState<Complaint[]>([])

  useEffect(() => {
    if (!user) return
    let active = true
    api
      .complaints()
      .then((result) => {
        if (active) setComplaints(result.complaints)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [user, orders])

  if (!user) {
    return (
      <div className="container-page py-14">
        <div className="card mx-auto max-w-md p-8 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-soft text-amber-dark">
            <Receipt size={26} />
          </span>
          <h1 className="mt-4 font-display text-xl font-bold text-brown">Masuk untuk melihat pesanan</h1>
          <p className="mt-1.5 text-sm text-cocoa">
            Riwayat dan status pesananmu tersimpan di akun, jadi kamu bisa memantaunya kapan saja.
          </p>
          <button type="button" onClick={onLogin} className="btn-primary mt-5 w-full">
            Masuk atau daftar
          </button>
          <button type="button" onClick={onGoHome} className="btn-ghost mt-2 w-full">
            Kembali ke beranda
          </button>
        </div>
      </div>
    )
  }

  const completeOrder = async (order: Order) => {
    setCompletingId(order.id)
    try {
      await api.completeOrder(order.id)
      notify(
        order.delivery_method === 'delivery'
          ? 'Pesanan ditandai sudah diterima. Terima kasih!'
          : 'Pesanan ditandai sudah diambil. Terima kasih!',
      )
      onRefresh()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyelesaikan pesanan.', 'error')
    } finally {
      setCompletingId(null)
    }
  }

  return (
    <div className="container-page pb-10 pt-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-dark">Akun {user.name}</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-brown sm:text-3xl">Pesanan saya</h1>
          <p className="mt-1 text-sm text-cocoa">
            {orders.length > 0
              ? `${orders.length} pesanan tercatat. Pantau proses produksinya di sini.`
              : 'Belum ada pesanan. Yuk pilih cheesecake favoritmu.'}
          </p>
        </div>
        <button type="button" onClick={onRefresh} disabled={loading} className="btn-ghost px-4 text-xs">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Muat ulang
        </button>
      </div>

      {error && (
        <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </p>
      )}

      {loading && orders.length === 0 && (
        <div className="flex justify-center py-14">
          <Spinner label="Memuat pesanan..." />
        </div>
      )}

      {!loading && orders.length === 0 && (
        <div className="card mt-5 p-8 text-center sm:p-12">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sand text-cocoa">
            <Package size={26} />
          </span>
          <h2 className="mt-4 font-display text-lg font-bold text-brown">Belum ada pesanan</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-cocoa">
            Pesanan batch #12 masih dibuka. Pilih cheesecake, tentukan jadwal, lalu konfirmasi — nanti statusnya muncul
            di halaman ini.
          </p>
          <button type="button" onClick={onGoHome} className="btn-primary mt-5">
            Lihat menu cheesecake
          </button>
        </div>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {orders.map((order) => {
          const product = products.find((item) => item.name === order.product_name)
          const canceled = isCanceled(order.status)
          const complaint = complaints.find((item) => item.order_id === order.id)
          return (
            <article key={order.id} className="card overflow-hidden">
              <div className="flex gap-3 border-b border-crust/50 p-4">
                <img
                  src={order.product_image}
                  alt={order.product_name}
                  className="h-16 w-16 shrink-0 rounded-2xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-sm font-bold text-brown sm:text-base">
                        {order.product_name}
                      </h2>
                      <p className="text-xs text-cocoa">
                        {order.items && order.items.length > 1
                          ? `${order.quantity} box • ${order.items.length} cheesecake`
                          : `${order.variant} • ${order.quantity} box`}
                      </p>
                    </div>
                    <StatusPill status={order.status} method={order.delivery_method} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold text-cocoa">
                    <span>#{String(order.id).padStart(4, '0')}</span>
                    <span className="h-1 w-1 rounded-full bg-crust" />
                    <span>{formatOrderDate(order.created_at)}</span>
                    <span className="h-1 w-1 rounded-full bg-crust" />
                    <span className="font-bold text-brown">{rupiah(order.total_price)}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3 p-4">
                {order.items && order.items.length > 1 && (
                  <ul className="space-y-1.5 rounded-2xl bg-sand/50 px-3 py-2">
                    {order.items.map((item) => (
                      <li
                        key={`${item.name}-${item.variant}`}
                        className="flex items-start justify-between gap-2 text-[11px]"
                      >
                        <span className="min-w-0 text-cocoa">
                          <span className="font-bold text-brown">{item.quantity}×</span> {item.name}{' '}
                          <span className="text-cocoa/80">• {item.variant}</span>
                        </span>
                        <span className="shrink-0 font-semibold text-brown">{rupiah(item.subtotal)}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-2xl bg-sand/60 px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-cocoa">
                      {order.delivery_method === 'delivery' ? <Truck size={11} /> : <Store size={11} />}
                      {order.delivery_method === 'delivery' ? 'Dikirim kurir' : 'Ambil di tempat'}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-brown">{formatScheduleDate(order.schedule_date)}</p>
                    <p className="text-[11px] text-cocoa">Pukul {order.schedule_time} WIB</p>
                  </div>
                  <div className="rounded-2xl bg-sand/60 px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-cocoa">
                      {order.delivery_method === 'delivery' ? <MapPin size={11} /> : <Clock3 size={11} />}
                      {order.delivery_method === 'delivery' ? 'Alamat kirim' : 'Lokasi pickup'}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] font-semibold text-brown">
                      {order.delivery_method === 'delivery'
                        ? order.address
                        : 'Dapur Cheesecake Kita, Jl. Melati No. 18, Bandung'}
                    </p>
                    <p className="text-[11px] text-cocoa">Pembayaran: {order.payment_method}</p>
                    {order.pickup_code && (
                      <p className="text-[11px] text-cocoa">
                        Kode {order.delivery_method === 'delivery' ? 'terima' : 'ambil'}:{' '}
                        <span className="font-bold tracking-widest text-brown">{order.pickup_code}</span>
                      </p>
                    )}
                  </div>
                </div>

                {complaint && (
                  <div className="rounded-2xl border border-crust/60 bg-sand/40 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold text-brown">Komplain: {complaint.category}</p>
                      <span className={`pill ${COMPLAINT_STATUS_STYLES[complaint.status] ?? 'bg-sand text-brown'}`}>
                        {complaint.status}
                      </span>
                    </div>
                    {complaint.response && (
                      <p className="mt-1 text-[11px] leading-relaxed text-cocoa">
                        <span className="font-bold text-brown">Tanggapan penjual: </span>
                        {complaint.response}
                      </p>
                    )}
                  </div>
                )}

                {canceled ? (
                  <p className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">
                    Pesanan dibatalkan{order.cancel_reason ? `: ${order.cancel_reason}` : '.'}
                  </p>
                ) : (
                  <>
                    <Tracker order={order} />
                    <p className="flex items-start gap-1.5 rounded-2xl bg-white px-3 py-2 text-[11px] text-cocoa ring-1 ring-crust/50">
                      {order.delivery_method === 'delivery' ? (
                        <Truck size={13} className="mt-0.5 shrink-0 text-amber-dark" />
                      ) : (
                        <Store size={13} className="mt-0.5 shrink-0 text-amber-dark" />
                      )}
                      {order.delivery_method === 'delivery'
                        ? order.status === 'Dalam Pengiriman'
                          ? 'Kurir sedang di perjalanan, estimasi tiba 15–30 menit lagi.'
                          : 'Kurir berangkat setelah pesanan selesai dikemas dan dikonfirmasi penjual.'
                        : order.status === 'Siap Diambil'
                          ? 'Pesanan sudah siap. Tunjukkan kode pesanan saat mengambil.'
                          : 'Kami kabari lewat chat begitu pesanan siap diambil.'}
                    </p>
                  </>
                )}

                {(order.status === 'Siap Diambil' || order.status === 'Dalam Pengiriman') && (
                  <button
                    type="button"
                    onClick={() => completeOrder(order)}
                    disabled={completingId === order.id}
                    className="btn-primary min-h-[44px] w-full text-xs"
                  >
                    {completingId === order.id ? (
                      <Spinner label="Menyelesaikan..." />
                    ) : (
                      <>
                        <CheckCircle2 size={15} />
                        {order.delivery_method === 'delivery' ? 'Pesanan Sudah Diterima' : 'Pesanan Sudah Diambil'}
                      </>
                    )}
                  </button>
                )}

                <div className="flex flex-wrap items-center gap-2 border-t border-crust/50 pt-3">
                  {canEdit(order.status) && (!order.items || order.items.length <= 1) && (
                    <button type="button" onClick={() => setEditOrder(order)} className="btn-ghost min-h-[40px] px-3 text-xs">
                      <Pencil size={14} /> Ubah Pesanan
                    </button>
                  )}
                  <button type="button" onClick={() => setChatOrder(order)} className="btn-ghost min-h-[40px] px-3 text-xs">
                    <MessageCircle size={14} /> Chat Penjual
                  </button>
                  <button
                    type="button"
                    onClick={() => setComplaintOrder(order)}
                    className="btn-ghost min-h-[40px] px-3 text-xs"
                  >
                    <AlertTriangle size={14} /> Komplain
                  </button>
                  {!canceled && !isFinished(order.status) && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(order)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                    >
                      <XCircle size={14} /> Batalkan
                    </button>
                  )}
                </div>
              </div>
            </article>
          )
        })}
      </div>

      <ChatSheet order={chatOrder} open={Boolean(chatOrder)} onClose={() => setChatOrder(null)} />
      <ComplaintModal
        order={complaintOrder}
        open={Boolean(complaintOrder)}
        onClose={() => setComplaintOrder(null)}
        onSaved={() => notify('Komplain berhasil dikirim.')}
      />
      <CancelModal
        order={cancelTarget}
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onSaved={() => {
          setCancelTarget(null)
          notify('Pesanan dibatalkan, stok dikembalikan.')
          onRefresh()
          onProductsChanged()
        }}
      />
      <EditOrderModal
        order={editOrder}
        product={editOrder ? products.find((item) => item.name === editOrder.product_name) : undefined}
        open={Boolean(editOrder)}
        onClose={() => setEditOrder(null)}
        onSaved={() => {
          setEditOrder(null)
          notify('Perubahan pesanan disimpan.')
          onRefresh()
          onProductsChanged()
        }}
      />
    </div>
  )
}
