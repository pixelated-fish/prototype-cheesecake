import { useEffect, useRef, useState } from 'react'
import { CakeSlice, Send, Sparkles } from 'lucide-react'
import { api } from '../api'
import type { ChatMessage, Order } from '../types'
import { Modal, Spinner } from './ui'

type Mode = 'buyer' | 'seller'

const CONFIG: Record<
  Mode,
  {
    title: string
    counterpart: string
    hint: string
    empty: string
    placeholder: string
    otherLabel: string
    mine: ChatMessage['sender']
    replies: string[]
  }
> = {
  buyer: {
    title: 'Chat penjual',
    counterpart: 'Cheesecake Kita',
    hint: 'Biasanya membalas dalam 5 menit',
    empty: 'Tanya apa saja soal pesananmu. Balasan penjual akan muncul di sini.',
    placeholder: 'Tulis pesan untuk penjual...',
    otherLabel: 'Penjual',
    mine: 'user',
    replies: [
      'Kapan pesanan saya siap?',
      'Bisa ubah jadwal ambil?',
      'Apakah bisa dikirim hari ini?',
      'Pembayaran lewat apa ya?',
    ],
  },
  seller: {
    title: 'Chat pembeli',
    counterpart: 'Pembeli',
    hint: 'Balas pertanyaan pembeli di sini',
    empty: 'Belum ada pesan dari pembeli untuk pesanan ini. Sapa pembeli lebih dulu lewat kolom di bawah.',
    placeholder: 'Tulis balasan untuk pembeli...',
    otherLabel: 'Pembeli',
    mine: 'seller',
    replies: [
      'Pesanan sedang kami siapkan ya Kak.',
      'Pesanan siap diambil sesuai jadwal.',
      'Baik, kami cek dulu ya Kak.',
      'Terima kasih sudah pre-order 🍰',
    ],
  },
}

const timeOf = (value: string) => {
  const date = new Date(value.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}

export default function ChatSheet({
  order,
  open,
  onClose,
  mode = 'buyer',
  customerName,
}: {
  order: Order | null
  open: boolean
  onClose: () => void
  mode?: Mode
  customerName?: string
}) {
  const view = CONFIG[mode]
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open || !order) return
    let active = true
    setLoading(true)
    setError('')
    setText('')
    api
      .chats(order.id)
      .then((result) => {
        if (active) setMessages(result.messages)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Gagal memuat chat.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [open, order])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, open])

  if (!order) return null

  const send = async (value: string) => {
    const message = value.trim()
    if (!message || sending) return
    setSending(true)
    setError('')
    try {
      const result = await api.sendChat(order.id, message)
      setMessages(result.messages)
      setText('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pesan gagal dikirim.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={view.title}
      subtitle={`${order.product_name} • Pesanan #${String(order.id).padStart(4, '0')}`}
    >
      <div className="flex items-center gap-2.5 rounded-2xl bg-white p-3 ring-1 ring-crust/60">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber text-brown">
          <CakeSlice size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-brown">{customerName || view.counterpart}</p>
          <p className="flex items-center gap-1 text-[11px] font-semibold text-leaf">
            <span className="h-1.5 w-1.5 rounded-full bg-leaf" /> {view.hint}
          </p>
        </div>
      </div>

      <div className="mt-3 h-[300px] space-y-3 overflow-y-auto rounded-2xl bg-sand/40 p-3">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <Spinner label="Memuat percakapan..." />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
            <Sparkles size={20} className="text-amber-dark" />
            <p className="text-sm font-bold text-brown">Belum ada percakapan</p>
            <p className="max-w-[240px] text-xs text-cocoa">{view.empty}</p>
          </div>
        ) : (
          messages.map((message) => {
            const mine = message.sender === view.mine
            return (
              <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[82%] rounded-2xl px-3 py-2 text-sm leading-relaxed shadow-sm ${
                    mine
                      ? 'rounded-br-md bg-amber text-brown'
                      : 'rounded-bl-md bg-white text-brown ring-1 ring-crust/50'
                  }`}
                >
                  {!mine && (
                    <p className="mb-0.5 text-[10px] font-bold uppercase tracking-wide text-cocoa">
                      {view.otherLabel}
                    </p>
                  )}
                  <p>{message.message}</p>
                  <p className={`mt-1 text-[10px] ${mine ? 'text-brown/60' : 'text-cocoa/70'}`}>
                    {timeOf(message.created_at)}
                  </p>
                </div>
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
        {view.replies.map((reply) => (
          <button
            key={reply}
            type="button"
            onClick={() => send(reply)}
            disabled={sending}
            className="shrink-0 rounded-full border border-crust bg-white px-3 py-1.5 text-[11px] font-semibold text-cocoa transition hover:border-amber hover:text-brown disabled:opacity-50"
          >
            {reply}
          </button>
        ))}
      </div>

      {error && <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}

      <form
        className="mt-2 flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          send(text)
        }}
      >
        <textarea
          className="input min-h-[46px] flex-1 resize-none py-3"
          rows={1}
          maxLength={500}
          placeholder={view.placeholder}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              send(text)
            }
          }}
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          aria-label="Kirim pesan"
          className="btn-primary h-[46px] w-[46px] shrink-0 rounded-full p-0"
        >
          {sending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-brown/40 border-t-brown" /> : <Send size={17} />}
        </button>
      </form>
    </Modal>
  )
}
