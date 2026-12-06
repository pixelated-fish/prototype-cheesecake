import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Banknote,
  ClipboardList,
  MapPin,
  MessageCircle,
  Package,
  RefreshCw,
  ShoppingBag,
  Store,
  Truck,
  User as UserIcon,
} from 'lucide-react'
import { api } from '../api'
import { formatOrderDate, formatScheduleDate, isCanceled, rupiah } from '../lib'
import type { Product, SellerComplaint, SellerOrder } from '../types'
import ChatSheet from './ChatSheet'
import SellerProducts from './SellerProducts'
import { Field, Modal, Spinner, StatusPill } from './ui'

const nextActionLabel = (order: SellerOrder) => {
  switch (order.status) {
    case 'Menunggu Konfirmasi Penjual':
      return 'Konfirmasi Pesanan'
    case 'Sedang Dibuat':
      return 'Tandai Pengemasan'
    case 'Pengemasan':
      return order.delivery_method === 'delivery' ? 'Serahkan ke Kurir' : 'Tandai Siap Diambil'
    default:
      return ''
  }
}

type Filter = 'all' | 'pending' | 'process' | 'done' | 'canceled'

const FILTERS: Record<Filter, { label: string; statuses?: string[] }> = {
  all: { label: 'Semua' },
  pending: { label: 'Perlu konfirmasi', statuses: ['Menunggu Konfirmasi Penjual'] },
  process: { label: 'Diproses', statuses: ['Sedang Dibuat', 'Pengemasan', 'Siap Diambil', 'Dalam Pengiriman'] },
  done: { label: 'Selesai', statuses: ['Selesai'] },
  canceled: { label: 'Dibatalkan', statuses: ['Dibatalkan'] },
}

const FILTER_KEYS = Object.keys(FILTERS) as Filter[]

const matchFilter = (order: SellerOrder, filter: Filter) => {
  const statuses = FILTERS[filter].statuses
  return !statuses || statuses.includes(order.status)
}

const COMPLAINT_STATUS_STYLES: Record<string, string> = {
  Baru: 'bg-amber-soft text-amber-dark',
  Diproses: 'bg-sand text-brown',
  Selesai: 'bg-leaf/15 text-leaf',
}

const COMPLAINT_STATUSES = ['Baru', 'Diproses', 'Selesai'] as const

type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number]

export default function SellerDashboard({
  notify,
}: {
  notify: (message: string, tone?: 'success' | 'error') => void
}) {
  const [orders, setOrders] = useState<SellerOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [busyId, setBusyId] = useState<number | null>(null)
  const [complaints, setComplaints] = useState<SellerComplaint[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [chatOrder, setChatOrder] = useState<SellerOrder | null>(null)

  const [complaintTarget, setComplaintTarget] = useState<SellerComplaint | null>(null)
  const [complaintStatus, setComplaintStatus] = useState<ComplaintStatus>('Baru')
  const [complaintResponse, setComplaintResponse] = useState('')
  const [complaintSaving, setComplaintSaving] = useState(false)
  const [complaintError, setComplaintError] = useState('')

  const knownOrderIds = useRef<Set<number> | null>(null)
  const knownComplaintIds = useRef<Set<number> | null>(null)

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      setError('')
      try {
        const [result, complaintResult, productResult] = await Promise.all([
          api.sellerOrders(),
          api.sellerComplaints(),
          api.products(),
        ])
        setOrders(result.orders)
        setComplaints(complaintResult.complaints)
        setProducts(productResult.products)

        // Beri notifikasi hanya untuk pesanan/komplain yang benar-benar baru sejak load sebelumnya.
        if (knownOrderIds.current) {
          const firstNewOrder = result.orders.find(
            (order) => !knownOrderIds.current!.has(order.id) && order.status === 'Menunggu Konfirmasi Penjual',
          )
          if (firstNewOrder) {
            notify(
              `Pesanan baru #${String(firstNewOrder.id).padStart(4, '0')}: ${firstNewOrder.product_name} dari ${firstNewOrder.customer_name}`,
            )
          }
          const firstNewComplaint = complaintResult.complaints.find(
            (complaint) => !knownComplaintIds.current!.has(complaint.id),
          )
          if (firstNewComplaint) {
            notify(`Komplain baru dari ${firstNewComplaint.customer_name}: ${firstNewComplaint.category}`, 'error')
          }
        }
        knownOrderIds.current = new Set(result.orders.map((order) => order.id))
        knownComplaintIds.current = new Set(complaintResult.complaints.map((complaint) => complaint.id))
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat data penjualan.')
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [notify],
  )

  useEffect(() => {
    load()
    const timer = window.setInterval(() => load(true), 20000)
    return () => window.clearInterval(timer)
  }, [load])

  const openComplaint = (complaint: SellerComplaint) => {
    setComplaintTarget(complaint)
    setComplaintStatus(complaint.status ?? 'Baru')
    setComplaintResponse(complaint.response ?? '')
    setComplaintError('')
  }

  const saveComplaint = async () => {
    if (!complaintTarget) return
    setComplaintSaving(true)
    setComplaintError('')
    try {
      await api.updateComplaint(complaintTarget.id, { status: complaintStatus, response: complaintResponse.trim() })
      notify('Status komplain diperbarui.')
      setComplaintTarget(null)
      await load(true)
    } catch (err) {
      setComplaintError(err instanceof Error ? err.message : 'Gagal menyimpan komplain.')
    } finally {
      setComplaintSaving(false)
    }
  }

  const advance = async (order: SellerOrder) => {
    setBusyId(order.id)
    try {
      const result = await api.sellerAdvanceStatus(order.id)
      notify(`Pesanan #${String(order.id).padStart(4, '0')} diperbarui: ${result.order.status}`)
      await load()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memperbarui status.', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const visible = orders.filter((order) => matchFilter(order, filter))
  const ordersById = new Map(orders.map((order) => [order.id, order]))
  const active = orders.filter((order) => !isCanceled(order.status))
  const stats = {
    totalOrders: active.length,
    revenue: active.reduce((sum, order) => sum + order.total_price, 0),
    pending: orders.filter((order) => order.status === 'Menunggu Konfirmasi Penjual').length,
    boxes: active.reduce((sum, order) => sum + order.quantity, 0),
    canceled: orders.length - active.length,
  }

  const summary = [
    { label: 'Total penjualan', value: rupiah(stats.revenue), icon: Banknote, note: `${stats.totalOrders} pesanan aktif` },
    { label: 'Perlu konfirmasi', value: String(stats.pending), icon: ClipboardList, note: 'Menunggu diproses' },
    { label: 'Box terjual', value: String(stats.boxes), icon: ShoppingBag, note: 'Tidak termasuk batal' },
    { label: 'Dibatalkan', value: String(stats.canceled), icon: Package, note: 'Stok sudah kembali' },
  ]

  return (
    <div className="container-page pb-10 pt-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-2xl font-bold tracking-tight text-brown sm:text-3xl">Dashboard penjualan</h1>
        <div className="text-right">
          <button type="button" onClick={() => load()} disabled={loading} className="btn-ghost px-4 text-xs">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Muat ulang
          </button>
          <p className="mt-1 text-[10px] font-semibold text-cocoa/70">Diperbarui otomatis tiap 20 detik</p>
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </p>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summary.map((item) => (
          <div key={item.label} className="card p-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-soft text-amber-dark">
              <item.icon size={17} />
            </span>
            <p className="mt-2.5 text-[11px] font-bold uppercase tracking-wide text-cocoa">{item.label}</p>
            <p className="mt-0.5 font-display text-lg font-bold leading-tight text-brown sm:text-xl">{item.value}</p>
            <p className="mt-0.5 text-[11px] text-cocoa/80">{item.note}</p>
          </div>
        ))}
      </div>

      <section className="mt-6">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-brown">
            <AlertTriangle size={17} className="text-amber-dark" /> Komplain pembeli
          </h2>
          <span className="rounded-full border border-crust bg-white px-3 py-1 text-[11px] font-bold text-cocoa">
            {complaints.length} laporan
          </span>
        </div>

        {complaints.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-crust bg-white/60 px-4 py-3 text-xs text-cocoa">
            Belum ada komplain masuk. Laporan pembeli akan muncul di sini beserta tombol balas chat.
          </p>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {complaints.map((complaint) => {
              const related = ordersById.get(complaint.order_id)
              return (
                <article key={complaint.id} className="card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="pill bg-amber-soft text-amber-dark">{complaint.category}</span>
                      <span className={`pill ${COMPLAINT_STATUS_STYLES[complaint.status ?? 'Baru']}`}>
                        {complaint.status ?? 'Baru'}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-cocoa">
                      {formatOrderDate(complaint.created_at)}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-bold text-brown">
                    {complaint.product_name} • #{String(complaint.order_id).padStart(4, '0')}
                  </p>
                  <p className="text-[11px] text-cocoa">
                    {complaint.customer_name} • {complaint.customer_phone}
                  </p>
                  <p className="mt-1.5 rounded-xl bg-sand/50 px-3 py-2 text-xs leading-relaxed text-brown">
                    {complaint.description}
                  </p>
                  {complaint.response && (
                    <p className="mt-1.5 text-[11px] text-cocoa">
                      <span className="font-bold text-brown">Tanggapan: </span>
                      {complaint.response}
                    </p>
                  )}
                  <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => openComplaint(complaint)}
                      className="btn-dark min-h-[40px] flex-1 text-xs"
                    >
                      Tangani komplain
                    </button>
                    {related && (
                      <button
                        type="button"
                        onClick={() => setChatOrder(related)}
                        className="btn-ghost min-h-[40px] flex-1 text-xs"
                      >
                        <MessageCircle size={14} /> Balas via chat
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <SellerProducts products={products} onChanged={() => load(true)} notify={notify} />

      <div className="no-scrollbar mt-6 -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {FILTER_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`chip shrink-0 ${filter === key ? 'chip-active' : ''}`}
          >
            {FILTERS[key].label}
          </button>
        ))}
      </div>

      {loading && orders.length === 0 ? (
        <div className="flex justify-center py-14">
          <Spinner label="Memuat pesanan masuk..." />
        </div>
      ) : visible.length === 0 ? (
        <div className="card mt-4 p-8 text-center sm:p-12">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sand text-cocoa">
            <Package size={26} />
          </span>
          <h2 className="mt-4 font-display text-lg font-bold text-brown">Belum ada pesanan di filter ini</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-cocoa">
            Pesanan dari pembeli akan otomatis muncul di dashboard ini.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {visible.map((order) => {
            const canceled = isCanceled(order.status)
            const action = nextActionLabel(order)
            return (
              <article key={order.id} className="card p-4">
                <div className="flex gap-3">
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

                {order.items && order.items.length > 1 && (
                  <ul className="mt-2 space-y-1 rounded-2xl bg-sand/50 px-3 py-2">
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

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-2xl bg-sand/60 px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-cocoa">
                      <UserIcon size={11} /> Pembeli
                    </p>
                    <p className="mt-0.5 truncate text-xs font-bold text-brown">{order.customer_name}</p>
                    <p className="truncate text-[11px] text-cocoa">{order.customer_phone}</p>
                    <p className="truncate text-[11px] text-cocoa">{order.customer_email}</p>
                  </div>
                  <div className="rounded-2xl bg-sand/60 px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-cocoa">
                      {order.delivery_method === 'delivery' ? <Truck size={11} /> : <Store size={11} />}
                      {order.delivery_method === 'delivery' ? 'Dikirim kurir' : 'Ambil di tempat'}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-brown">{formatScheduleDate(order.schedule_date)}</p>
                    <p className="text-[11px] text-cocoa">Pukul {order.schedule_time} WIB</p>
                    <p className="text-[11px] text-cocoa">Bayar: {order.payment_method}</p>
                    {order.pickup_code && (
                      <p className="text-[11px] text-cocoa">
                        Kode: <span className="font-bold tracking-widest text-brown">{order.pickup_code}</span>
                      </p>
                    )}
                  </div>
                </div>

                {order.delivery_method === 'delivery' && order.address && (
                  <p className="mt-2 flex items-start gap-1.5 rounded-2xl bg-white px-3 py-2 text-[11px] text-cocoa ring-1 ring-crust/50">
                    <MapPin size={13} className="mt-0.5 shrink-0 text-amber-dark" />
                    <span className="line-clamp-2">{order.address}</span>
                  </p>
                )}

                {canceled && (
                  <p className="mt-2 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">
                    Pesanan dibatalkan{order.cancel_reason ? `: ${order.cancel_reason}` : '.'}
                  </p>
                )}

                {(order.status === 'Siap Diambil' || order.status === 'Dalam Pengiriman') && (
                  <p className="mt-2 rounded-2xl bg-leaf/10 px-3 py-2 text-[11px] font-semibold text-leaf">
                    Menunggu konfirmasi selesai dari pembeli.
                  </p>
                )}

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setChatOrder(order)}
                    className="btn-ghost min-h-[40px] flex-1 text-xs"
                  >
                    <MessageCircle size={14} /> Chat pembeli
                  </button>
                  {action && (
                    <button
                      type="button"
                      onClick={() => advance(order)}
                      disabled={busyId === order.id}
                      className="btn-primary min-h-[40px] flex-1 text-xs"
                    >
                      {busyId === order.id ? <Spinner label="Memproses..." /> : action}
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Modal
        open={Boolean(complaintTarget)}
        onClose={() => setComplaintTarget(null)}
        title="Tangani komplain"
        subtitle={complaintTarget ? `${complaintTarget.product_name} • ${complaintTarget.customer_name}` : undefined}
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-sand/60 px-3 py-2 text-xs leading-relaxed text-brown">
            <span className="font-bold">{complaintTarget?.category}</span> — {complaintTarget?.description}
          </div>

          <div>
            <p className="label">Status penanganan</p>
            <div className="flex flex-wrap gap-2">
              {COMPLAINT_STATUSES.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setComplaintStatus(status)}
                  className={`chip ${complaintStatus === status ? 'chip-active' : ''}`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <Field label="Tanggapan untuk pembeli" hint="Tampil di halaman Pesanan pembeli.">
            <textarea
              className="input min-h-[96px] py-3"
              maxLength={500}
              placeholder="Contoh: Mohon maaf atas kendalanya, kami kirim pengganti besok ya."
              value={complaintResponse}
              onChange={(event) => setComplaintResponse(event.target.value)}
            />
          </Field>

          {complaintError && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{complaintError}</p>
          )}

          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <button type="button" onClick={saveComplaint} disabled={complaintSaving} className="btn-primary flex-1">
              {complaintSaving ? <Spinner label="Menyimpan..." /> : 'Simpan penanganan'}
            </button>
            <button type="button" onClick={() => setComplaintTarget(null)} className="btn-ghost flex-1">
              Batal
            </button>
          </div>
        </div>
      </Modal>

      <ChatSheet
        order={chatOrder}
        open={Boolean(chatOrder)}
        onClose={() => setChatOrder(null)}
        mode="seller"
        customerName={chatOrder?.customer_name}
      />
    </div>
  )
}
