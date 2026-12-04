import { useEffect, useState } from 'react'
import { Plus, Save, Trash2 } from 'lucide-react'
import { api } from '../api'
import { rupiah } from '../lib'
import type { Product, Variant } from '../types'
import { Field, Modal, Spinner } from './ui'

const IMAGE_OPTIONS = [
  '/images/basque.jpg',
  '/images/strawberry.jpg',
  '/images/chocolate.jpg',
  '/images/matcha.jpg',
  '/images/biscoff.jpg',
  '/images/blueberry.jpg',
]

type FormState = {
  name: string
  price: string
  promoPrice: string
  stock: string
  image: string
  short: string
  description: string
  variants: { name: string; extra: string }[]
}

const emptyForm = (): FormState => ({
  name: '',
  price: '',
  promoPrice: '',
  stock: '0',
  image: IMAGE_OPTIONS[0],
  short: '',
  description: '',
  variants: [{ name: 'Original', extra: '0' }],
})

const formFrom = (product: Product): FormState => ({
  name: product.name,
  price: String(product.price),
  promoPrice: String(product.promo_price),
  stock: String(product.stock),
  image: product.image,
  short: product.short,
  description: product.description,
  variants: product.variants.map((variant) => ({ name: variant.name, extra: String(variant.extra) })),
})

const toVariants = (form: FormState): Variant[] =>
  form.variants.map((variant) => ({ name: variant.name.trim(), extra: Number(variant.extra) || 0 }))

export default function SellerProducts({
  products,
  onChanged,
  notify,
}: {
  products: Product[]
  onChanged: () => void
  notify: (message: string, tone?: 'success' | 'error') => void
}) {
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!editing) return
    setForm(editing === 'new' ? emptyForm() : formFrom(editing))
    setError('')
    setSaving(false)
  }, [editing])

  const update = (partial: Partial<FormState>) => setForm((prev) => ({ ...prev, ...partial }))
  const updateVariant = (index: number, partial: Partial<FormState['variants'][number]>) =>
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((variant, i) => (i === index ? { ...variant, ...partial } : variant)),
    }))

  const save = async () => {
    const name = form.name.trim()
    const price = Number(form.price)
    const promoPrice = Number(form.promoPrice)
    const stock = Number(form.stock)
    const variants = toVariants(form)

    if (editing === 'new' && name.length < 3) return setError('Nama cheesecake minimal 3 karakter.')
    if (!Number.isFinite(price) || price < 1000) return setError('Harga normal minimal Rp1.000.')
    if (!Number.isFinite(promoPrice) || promoPrice < 1000 || promoPrice > price) {
      return setError('Harga promo harus di antara Rp1.000 dan harga normal.')
    }
    if (!Number.isInteger(stock) || stock < 0 || stock > 999) return setError('Stok harus 0–999 box.')
    if (form.short.trim().length < 10) return setError('Deskripsi singkat minimal 10 karakter.')
    if (form.description.trim().length < 20) return setError('Deskripsi lengkap minimal 20 karakter.')
    if (variants.length === 0) return setError('Tambahkan minimal 1 varian.')
    if (variants.some((variant) => variant.name.length < 2)) {
      return setError('Nama varian minimal 2 karakter.')
    }
    if (variants.some((variant) => !Number.isFinite(variant.extra) || variant.extra < 0)) {
      return setError('Tambahan harga varian tidak boleh negatif.')
    }

    setSaving(true)
    setError('')
    try {
      const payload = {
        price,
        promo_price: promoPrice,
        stock,
        image: form.image,
        short: form.short.trim(),
        description: form.description.trim(),
        variants,
      }
      if (editing === 'new') {
        await api.createProduct({ ...payload, name })
        notify(`Cheesecake baru "${name}" ditambahkan.`)
      } else if (editing) {
        await api.updateProduct(editing.id, payload)
        notify(`Produk "${editing.name}" diperbarui.`)
      }
      setEditing(null)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan produk.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="mt-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-brown">Katalog & stok</h2>
        <button type="button" onClick={() => setEditing('new')} className="btn-primary min-h-[40px] px-3 text-xs">
          <Plus size={14} /> Tambah cheesecake
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
          <article key={product.id} className="card flex gap-3 p-3">
            <img src={product.image} alt={product.name} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-xs font-bold text-brown">{product.name}</h3>
              <p className="mt-0.5 text-[11px] text-cocoa">
                {rupiah(product.promo_price)} • {product.variants.length} varian
              </p>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={`pill ${product.stock <= 2 ? 'bg-amber-soft text-amber-dark' : 'bg-leaf/15 text-leaf'}`}
                >
                  Sisa {product.stock}
                </span>
                <button
                  type="button"
                  onClick={() => setEditing(product)}
                  className="text-[11px] font-bold text-amber-dark underline-offset-2 hover:underline"
                >
                  Atur stok & varian
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Tambah cheesecake' : 'Atur stok & varian'}
        subtitle={editing === 'new' ? 'Menu baru langsung tampil di beranda pembeli.' : editing?.name}
        wide
      >
        <div className="space-y-4">
          {editing === 'new' && (
            <Field label="Nama cheesecake">
              <input
                className="input"
                placeholder="Contoh: Tiramisu Cheesecake"
                value={form.name}
                onChange={(event) => update({ name: event.target.value })}
              />
            </Field>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Harga normal (Rp)">
              <input
                className="input"
                inputMode="numeric"
                value={form.price}
                onChange={(event) => update({ price: event.target.value.replace(/[^0-9]/g, '') })}
              />
            </Field>
            <Field label="Harga promo (Rp)">
              <input
                className="input"
                inputMode="numeric"
                value={form.promoPrice}
                onChange={(event) => update({ promoPrice: event.target.value.replace(/[^0-9]/g, '') })}
              />
            </Field>
            <Field label="Stok (box)">
              <input
                className="input"
                inputMode="numeric"
                value={form.stock}
                onChange={(event) => update({ stock: event.target.value.replace(/[^0-9]/g, '') })}
              />
            </Field>
          </div>

          <Field label="Foto produk">
            <select className="input" value={form.image} onChange={(event) => update({ image: event.target.value })}>
              {IMAGE_OPTIONS.map((image) => (
                <option key={image} value={image}>
                  {image.replace('/images/', '').replace('.jpg', '')}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Deskripsi singkat" hint="Maksimal 160 karakter, tampil di kartu menu.">
            <input
              className="input"
              maxLength={160}
              value={form.short}
              onChange={(event) => update({ short: event.target.value })}
            />
          </Field>

          <Field label="Deskripsi lengkap">
            <textarea
              className="input min-h-[96px] py-3"
              value={form.description}
              onChange={(event) => update({ description: event.target.value })}
            />
          </Field>

          <div>
            <p className="label">Varian & tambahan harga</p>
            <div className="space-y-2">
              {form.variants.map((variant, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    className="input"
                    placeholder="Nama varian"
                    value={variant.name}
                    onChange={(event) => updateVariant(index, { name: event.target.value })}
                  />
                  <input
                    className="input w-28 shrink-0"
                    inputMode="numeric"
                    placeholder="+Rp"
                    value={variant.extra}
                    onChange={(event) =>
                      updateVariant(index, { extra: event.target.value.replace(/[^0-9]/g, '') })
                    }
                  />
                  <button
                    type="button"
                    aria-label="Hapus varian"
                    disabled={form.variants.length <= 1}
                    onClick={() =>
                      setForm((prev) => ({ ...prev, variants: prev.variants.filter((_, i) => i !== index) }))
                    }
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-crust text-red-600 transition hover:bg-red-50 disabled:opacity-40"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({ ...prev, variants: [...prev.variants, { name: '', extra: '0' }] }))
              }
              disabled={form.variants.length >= 8}
              className="btn-ghost mt-2 min-h-[40px] px-3 text-xs"
            >
              <Plus size={14} /> Tambah varian
            </button>
          </div>

          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}

          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <button type="button" onClick={save} disabled={saving} className="btn-primary flex-1">
              {saving ? <Spinner label="Menyimpan..." /> : <><Save size={16} /> Simpan produk</>}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="btn-ghost flex-1">
              Batal
            </button>
          </div>
        </div>
      </Modal>
    </section>
  )
}
