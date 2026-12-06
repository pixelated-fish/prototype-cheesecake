import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { db, initializeDatabase, newPickupCode } from './db.js'
import { DELIVERY_FEE, PAYMENT_METHODS, PO_BATCH } from './products.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const PORT = Number(process.env.PORT) || 4000
const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'cheesecake-kita-dev-secret')
if (!JWT_SECRET) throw new Error('JWT_SECRET harus diatur di environment production.')

app.use(cors())
app.use(express.json())
app.use('/api', async (_req, res, next) => {
  try {
    await initializeDatabase()
    next()
  } catch (error) {
    console.error('[database]', error)
    res.status(503).json({ message: 'Database belum siap. Periksa konfigurasi DATABASE_URL.' })
  }
})

/* ---------------- Helpers ---------------- */

const signToken = (user) => jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '7d' })
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role || 'user' })

function parseProduct(row) {
  if (!row) return null
  return {
    ...row,
    bestseller: Boolean(row.bestseller),
    ingredients: JSON.parse(row.ingredients),
    variants: JSON.parse(row.variants),
  }
}

async function auth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ message: 'Silakan masuk terlebih dahulu.' })
  let payload
  try {
    payload = jwt.verify(token, JWT_SECRET)
  } catch {
    return res.status(401).json({ message: 'Sesi telah berakhir, silakan masuk kembali.' })
  }
  const user = await db.one('SELECT * FROM users WHERE id = ?', payload.id)
  if (!user) return res.status(401).json({ message: 'Sesi tidak valid, silakan masuk kembali.' })
  req.user = user
  next()
}

function sellerOnly(req, res, next) {
  if (req.user.role !== 'seller') {
    return res.status(403).json({ message: 'Halaman ini hanya untuk akun penjual.' })
  }
  next()
}

async function findProduct(id) {
  return parseProduct(await db.one('SELECT * FROM products WHERE id = ?', Number(id)))
}

function unitPrice(product, variantName) {
  const variant = product.variants.find((v) => v.name === variantName)
  if (!variant) return null
  return product.promo_price + variant.extra
}

function orderTotal(product, variantName, quantity, deliveryMethod) {
  const unit = unitPrice(product, variantName)
  const subtotal = unit * quantity
  const shipping = deliveryMethod === 'delivery' ? DELIVERY_FEE : 0
  return { unit, subtotal, shipping, total: subtotal + shipping }
}

const STATUS_FLOW = {
  pickup: ['Menunggu Konfirmasi Penjual', 'Sedang Dibuat', 'Pengemasan', 'Siap Diambil', 'Selesai'],
  delivery: ['Menunggu Konfirmasi Penjual', 'Sedang Dibuat', 'Pengemasan', 'Dalam Pengiriman', 'Selesai'],
}

async function getOrderForUser(id, userId) {
  return db.one('SELECT * FROM orders WHERE id = ? AND user_id = ?', Number(id), userId)
}

function nextStatusOf(order) {
  const flow = STATUS_FLOW[order.delivery_method]
  const index = flow.indexOf(order.status)
  return index + 1 < flow.length ? flow[index + 1] : order.status
}

const phoneOk = (phone) => String(phone || '').replace(/[^0-9]/g, '').length >= 8

const slotUsage = async (date, time, excludeOrderId = 0) =>
  Number(
    (
      await db.one(
        `SELECT COALESCE(SUM(quantity), 0) AS boxes FROM orders
         WHERE schedule_date = ? AND schedule_time = ? AND status != 'Dibatalkan' AND id != ?`,
        date,
        time,
        excludeOrderId,
      )
    ).boxes,
  )

/** Alasan jadwal ditolak, atau null bila masih valid. */
async function scheduleProblemFor(date, time, quantity, excludeOrderId = 0) {
  if (Date.now() > new Date(PO_BATCH.closeAt).getTime()) return 'Pre-order batch ini sudah ditutup.'
  if (!PO_BATCH.pickupDates.includes(date)) return 'Tanggal jadwal di luar periode pickup batch ini.'
  if (!PO_BATCH.slots.includes(time)) return 'Slot jam tidak tersedia.'
  if ((await slotUsage(date, time, excludeOrderId)) + quantity > PO_BATCH.slotCapacity) {
    return `Slot ${time} sudah penuh. Pilih jam atau tanggal lain.`
  }
  return null
}

const slugify = (value) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'cheesecake'

function parseVariants(input) {
  if (!Array.isArray(input) || input.length === 0 || input.length > 8) return null
  const variants = []
  for (const raw of input) {
    const name = String(raw?.name || '').trim()
    const extra = Number(raw?.extra ?? 0)
    if (name.length < 2 || name.length > 40) return null
    if (!Number.isFinite(extra) || extra < 0 || extra > 200000) return null
    if (variants.some((variant) => variant.name.toLowerCase() === name.toLowerCase())) return null
    variants.push({ name, extra: Math.round(extra) })
  }
  return variants
}

/* ---------------- Auth ---------------- */

app.post('/api/auth/register', async (req, res) => {
  const name = String(req.body.name || '').trim()
  const email = String(req.body.email || '').trim().toLowerCase()
  const phone = String(req.body.phone || '').trim()
  const password = String(req.body.password || '')

  if (name.length < 3) return res.status(400).json({ message: 'Nama lengkap minimal 3 karakter.' })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Format email belum valid.' })
  if (!phoneOk(phone)) return res.status(400).json({ message: 'Nomor HP minimal 8 digit angka.' })
  if (password.length < 6) return res.status(400).json({ message: 'Password minimal 6 karakter.' })

  const exists = await db.one('SELECT id FROM users WHERE email = ?', email)
  if (exists) return res.status(409).json({ message: 'Email sudah terdaftar. Silakan masuk.' })

  const result = await db.execute(
    'INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?) RETURNING id',
    name,
    email,
    phone,
    bcrypt.hashSync(password, 10),
  )
  const user = await db.one('SELECT * FROM users WHERE id = ?', result.rows[0].id)
  res.status(201).json({ token: signToken(user), user: publicUser(user) })
})

app.post('/api/auth/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase()
  const password = String(req.body.password || '')
  if (!email || !password) return res.status(400).json({ message: 'Email dan password wajib diisi.' })

  const user = await db.one('SELECT * FROM users WHERE email = ?', email)
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ message: 'Email atau password salah.' })
  }
  res.json({ token: signToken(user), user: publicUser(user) })
})

app.get('/api/auth/me', auth, (req, res) => {
  res.json({ user: publicUser(req.user) })
})

/* ---------------- Produk ---------------- */

app.get('/api/products', async (_req, res) => {
  const rows = await db.many('SELECT * FROM products ORDER BY bestseller DESC, id ASC')
  res.json({ products: rows.map(parseProduct) })
})

app.get('/api/products/:slug', async (req, res) => {
  const product = parseProduct(await db.one('SELECT * FROM products WHERE slug = ?', req.params.slug))
  if (!product) return res.status(404).json({ message: 'Produk tidak ditemukan.' })
  res.json({ product })
})

app.get('/api/schedule', async (_req, res) => {
  const slots = []
  for (const date of PO_BATCH.pickupDates) {
    for (const time of PO_BATCH.slots) {
      slots.push({ date, time, remaining: Math.max(0, PO_BATCH.slotCapacity - (await slotUsage(date, time))) })
    }
  }
  res.json({ closeAt: PO_BATCH.closeAt, capacity: PO_BATCH.slotCapacity, slots })
})

/* ---------------- Pesanan ---------------- */

app.get('/api/orders', auth, async (req, res) => {
  const orders = await db.many(
    'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC',
    req.user.id,
  )
  res.json({ orders })
})

app.post('/api/orders', auth, async (req, res) => {
  // Keranjang mengirim beberapa item sekaligus; klien lama hanya mengirim satu.
  const rawItems =
    Array.isArray(req.body.items) && req.body.items.length > 0
      ? req.body.items
      : [{ productId: req.body.productId, variant: req.body.variant, quantity: req.body.quantity }]
  if (rawItems.length > 10) {
    return res.status(400).json({ message: 'Maksimal 10 jenis cheesecake per pesanan.' })
  }

  const deliveryMethod = req.body.deliveryMethod === 'delivery' ? 'delivery' : 'pickup'
  const scheduleDate = String(req.body.scheduleDate || '')
  const scheduleTime = String(req.body.scheduleTime || '')
  const address = String(req.body.address || '').trim()
  const recipientName = String(req.body.recipientName || '').trim()
  const recipientPhone = String(req.body.recipientPhone || '').trim()
  const paymentMethod = String(req.body.paymentMethod || '')

  const lines = []
  for (const raw of rawItems) {
    const product = await findProduct(raw?.productId)
    if (!product) return res.status(404).json({ message: 'Produk tidak ditemukan.' })
    const variant = String(raw?.variant || '')
    const quantity = Number(raw?.quantity)
    if (!product.variants.some((v) => v.name === variant)) {
      return res.status(400).json({ message: `Varian rasa ${product.name} wajib dipilih.` })
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({ message: 'Jumlah pesanan minimal 1.' })
    }
    // Gabungkan baris dengan produk & varian yang sama.
    const existing = lines.find((line) => line.product.id === product.id && line.variant === variant)
    if (existing) existing.quantity += quantity
    else lines.push({ product, variant, quantity })
  }

  const quantityByProduct = new Map()
  for (const line of lines) {
    quantityByProduct.set(line.product.id, (quantityByProduct.get(line.product.id) ?? 0) + line.quantity)
  }
  for (const [productId, boxes] of quantityByProduct) {
    const line = lines.find((item) => item.product.id === productId)
    if (boxes > line.product.stock) {
      return res.status(400).json({ message: `Stok ${line.product.name} tersisa ${line.product.stock} box.` })
    }
  }

  const totalBoxes = lines.reduce((sum, line) => sum + line.quantity, 0)
  const scheduleProblem = await scheduleProblemFor(scheduleDate, scheduleTime, totalBoxes)
  if (scheduleProblem) return res.status(400).json({ message: scheduleProblem })
  if (deliveryMethod === 'delivery') {
    if (address.length < 10) return res.status(400).json({ message: 'Alamat pengiriman minimal 10 karakter.' })
    if (recipientName.length < 3) return res.status(400).json({ message: 'Nama penerima wajib diisi.' })
    if (!phoneOk(recipientPhone)) return res.status(400).json({ message: 'Nomor HP penerima minimal 8 digit.' })
  }
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    return res.status(400).json({ message: 'Metode pembayaran wajib dipilih.' })
  }

  const subtotal = lines.reduce((sum, line) => sum + unitPrice(line.product, line.variant) * line.quantity, 0)
  const shipping = deliveryMethod === 'delivery' ? DELIVERY_FEE : 0
  const total = subtotal + shipping
  const pickupCode = await newPickupCode()
  const multi = lines.length > 1
  const first = lines[0]
  const itemsPayload = multi
    ? lines.map((line) => ({
        product_id: line.product.id,
        name: line.product.name,
        image: line.product.image,
        variant: line.variant,
        quantity: line.quantity,
        unit_price: unitPrice(line.product, line.variant),
        subtotal: unitPrice(line.product, line.variant) * line.quantity,
      }))
    : null

  let stockProblem = false
  const order = await db
    .transaction(async (transaction) => {
      for (const [productId, boxes] of quantityByProduct) {
        const stockUpdate = await transaction.execute(
          'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?',
          boxes,
          productId,
          boxes,
        )
        if (stockUpdate.rowCount === 0) {
          stockProblem = true
          throw new Error('STOCK_CHANGED')
        }
      }
      const inserted = await transaction.execute(
        `INSERT INTO orders
         (user_id, product_id, product_name, product_image, variant, quantity, total_price,
          delivery_method, schedule_date, schedule_time, address, recipient_name, recipient_phone,
          payment_method, status, pickup_code, items)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu Konfirmasi Penjual', ?, ?)
         RETURNING *`,
        req.user.id,
        first.product.id,
        multi ? `${first.product.name} + ${lines.length - 1} lainnya` : first.product.name,
        first.product.image,
        multi ? `${lines.length} varian` : first.variant,
        totalBoxes,
        total,
        deliveryMethod,
        scheduleDate,
        scheduleTime,
        deliveryMethod === 'delivery' ? address : null,
        recipientName || req.user.name,
        recipientPhone || req.user.phone,
        paymentMethod,
        pickupCode,
        itemsPayload ? JSON.stringify(itemsPayload) : null,
      )
      return inserted.rows[0]
    })
    .catch((error) => {
      if (error.message === 'STOCK_CHANGED') return null
      throw error
    })
  if (!order) {
    return res.status(400).json({ message: 'Stok produk baru saja berubah. Muat ulang halaman dan coba lagi.' })
  }
  res.status(201).json({ order })
})

app.put('/api/orders/:id', auth, async (req, res) => {
  const order = await getOrderForUser(req.params.id, req.user.id)
  if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' })
  if (order.status !== 'Menunggu Konfirmasi Penjual') {
    return res.status(400).json({ message: 'Pesanan sudah diproses penjual dan tidak bisa diubah.' })
  }
  if (Array.isArray(order.items) && order.items.length > 1) {
    return res
      .status(400)
      .json({ message: 'Pesanan berisi beberapa cheesecake. Batalkan pesanan ini lalu buat pesanan baru.' })
  }

  const product =
    (await findProduct(order.product_id)) ||
    parseProduct(await db.one('SELECT * FROM products WHERE name = ?', order.product_name))
  if (!product) return res.status(404).json({ message: 'Produk tidak ditemukan.' })

  const variant = String(req.body.variant ?? order.variant)
  const quantity = Number(req.body.quantity ?? order.quantity)
  const deliveryMethod = (req.body.deliveryMethod ?? order.delivery_method) === 'delivery' ? 'delivery' : 'pickup'
  const scheduleDate = String(req.body.scheduleDate ?? order.schedule_date)
  const scheduleTime = String(req.body.scheduleTime ?? order.schedule_time)
  const address = String(req.body.address ?? order.address ?? '').trim()
  const recipientName = String(req.body.recipientName ?? order.recipient_name ?? '').trim()
  const recipientPhone = String(req.body.recipientPhone ?? order.recipient_phone ?? '').trim()
  const paymentMethod = String(req.body.paymentMethod ?? order.payment_method)

  if (!product.variants.some((v) => v.name === variant)) {
    return res.status(400).json({ message: 'Varian rasa tidak valid.' })
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    return res.status(400).json({ message: 'Jumlah pesanan minimal 1.' })
  }
  // Stok saat ini sudah dikurangi pesanan ini, jadi yang dicek hanya tambahan jumlahnya.
  const stockDelta = quantity - order.quantity
  if (stockDelta > product.stock) {
    return res.status(400).json({
      message: `Stok tersisa ${product.stock + order.quantity} box untuk produk ini. Kurangi jumlah pesanan.`,
    })
  }
  const scheduleProblem = await scheduleProblemFor(scheduleDate, scheduleTime, quantity, order.id)
  if (scheduleProblem) return res.status(400).json({ message: scheduleProblem })
  if (deliveryMethod === 'delivery') {
    if (address.length < 10) return res.status(400).json({ message: 'Alamat pengiriman minimal 10 karakter.' })
    if (recipientName.length < 3) return res.status(400).json({ message: 'Nama penerima wajib diisi.' })
    if (!phoneOk(recipientPhone)) return res.status(400).json({ message: 'Nomor HP penerima minimal 8 digit.' })
  }
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    return res.status(400).json({ message: 'Metode pembayaran tidak valid.' })
  }

  const money = orderTotal(product, variant, quantity, deliveryMethod)

  const updatedOrder = await db.transaction(async (transaction) => {
    const stockUpdate = await transaction.execute(
      'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?',
      stockDelta,
      product.id,
      Math.max(0, stockDelta),
    )
    if (stockUpdate.rowCount === 0) return null
    const updated = await transaction.execute(
      `UPDATE orders SET variant = ?, quantity = ?, total_price = ?, delivery_method = ?,
       schedule_date = ?, schedule_time = ?, address = ?, recipient_name = ?, recipient_phone = ?, payment_method = ?
       WHERE id = ? RETURNING *`,
      variant,
      quantity,
      money.total,
      deliveryMethod,
      scheduleDate,
      scheduleTime,
      deliveryMethod === 'delivery' ? address : null,
      recipientName || req.user.name,
      recipientPhone || req.user.phone,
      paymentMethod,
      order.id,
    )
    return updated.rows[0]
  })
  if (!updatedOrder) return res.status(400).json({ message: 'Stok produk baru saja berubah. Muat ulang halaman dan coba lagi.' })
  res.json({ order: updatedOrder })
})

app.post('/api/orders/:id/cancel', auth, async (req, res) => {
  const order = await getOrderForUser(req.params.id, req.user.id)
  if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' })
  if (order.status === 'Dibatalkan') return res.status(400).json({ message: 'Pesanan sudah dibatalkan.' })
  if (order.status === 'Selesai') return res.status(400).json({ message: 'Pesanan selesai tidak dapat dibatalkan.' })
  // Setelah penjual mulai membuat pesanan, pembatalan hanya bisa lewat penjual.
  if (order.status !== 'Menunggu Konfirmasi Penjual') {
    return res
      .status(400)
      .json({ message: 'Pesanan sudah mulai dibuat sehingga tidak bisa dibatalkan sendiri. Hubungi penjual lewat chat.' })
  }
  const reason = String(req.body.reason || '').trim()
  if (reason.length < 5) return res.status(400).json({ message: 'Alasan pembatalan minimal 5 karakter.' })
  // Stok dikembalikan karena pesanan dibatalkan (satu atau beberapa cheesecake).
  const restore = []
  if (Array.isArray(order.items) && order.items.length > 0) {
    const byProduct = new Map()
    for (const item of order.items) {
      if (!item.product_id) continue
      byProduct.set(item.product_id, (byProduct.get(item.product_id) ?? 0) + Number(item.quantity ?? 0))
    }
    for (const [productId, boxes] of byProduct) restore.push([productId, boxes])
  } else if (order.product_id) {
    restore.push([order.product_id, order.quantity])
  }

  const canceledOrder = await db.transaction(async (transaction) => {
    const updated = await transaction.execute(
      "UPDATE orders SET status = 'Dibatalkan', cancel_reason = ? WHERE id = ? RETURNING *",
      reason,
      order.id,
    )
    for (const [productId, boxes] of restore) {
      await transaction.execute('UPDATE products SET stock = stock + ? WHERE id = ?', boxes, productId)
    }
    return updated.rows[0]
  })

  res.json({ order: canceledOrder })
})

// Penyelesaian pesanan hanya bisa dikonfirmasi oleh pembeli pemilik pesanan.
app.post('/api/orders/:id/complete', auth, async (req, res) => {
  const order = await getOrderForUser(req.params.id, req.user.id)
  if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' })
  if (order.status !== 'Siap Diambil' && order.status !== 'Dalam Pengiriman') {
    return res.status(400).json({ message: 'Pesanan belum siap diselesaikan.' })
  }
  const updated = await db.one("UPDATE orders SET status = 'Selesai' WHERE id = ? RETURNING *", order.id)
  res.json({ order: updated })
})

/* ---------------- Penjual ---------------- */

app.get('/api/seller/orders', auth, sellerOnly, async (_req, res) => {
  const orders = await db.many(
    `SELECT o.*, u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone
     FROM orders o JOIN users u ON u.id = o.user_id
     ORDER BY o.created_at DESC, o.id DESC`,
  )
  res.json({ orders })
})

app.get('/api/seller/complaints', auth, sellerOnly, async (_req, res) => {
  const complaints = await db.many(
    `SELECT c.*, o.product_name, o.status AS order_status,
            u.name AS customer_name, u.phone AS customer_phone
     FROM complaints c
     JOIN orders o ON o.id = c.order_id
     JOIN users u ON u.id = c.user_id
     ORDER BY c.created_at DESC, c.id DESC`,
  )
  res.json({ complaints })
})

app.patch('/api/seller/complaints/:id', auth, sellerOnly, async (req, res) => {
  const complaint = await db.one('SELECT * FROM complaints WHERE id = ?', Number(req.params.id))
  if (!complaint) return res.status(404).json({ message: 'Komplain tidak ditemukan.' })

  const status = String(req.body.status ?? complaint.status)
  if (!['Baru', 'Diproses', 'Selesai'].includes(status)) {
    return res.status(400).json({ message: 'Status komplain tidak valid.' })
  }
  const response =
    req.body.response === undefined ? complaint.response : String(req.body.response || '').trim() || null
  if (response && response.length > 500) {
    return res.status(400).json({ message: 'Tanggapan maksimal 500 karakter.' })
  }

  const updated = await db.one(
    'UPDATE complaints SET status = ?, response = ? WHERE id = ? RETURNING *',
    status,
    response,
    complaint.id,
  )
  res.json({ complaint: updated })
})

app.post('/api/seller/products', auth, sellerOnly, async (req, res) => {
  const name = String(req.body.name || '').trim()
  const price = Number(req.body.price)
  const promoPrice = Number(req.body.promo_price)
  const stock = Number(req.body.stock)
  const image = String(req.body.image || '/images/basque.jpg').trim()
  const short = String(req.body.short || '').trim()
  const description = String(req.body.description || '').trim()
  const variants = parseVariants(req.body.variants)

  if (name.length < 3 || name.length > 60) {
    return res.status(400).json({ message: 'Nama cheesecake 3–60 karakter.' })
  }
  if (!Number.isFinite(price) || price < 1000) {
    return res.status(400).json({ message: 'Harga minimal Rp1.000.' })
  }
  if (!Number.isFinite(promoPrice) || promoPrice < 1000 || promoPrice > price) {
    return res.status(400).json({ message: 'Harga promo harus di antara Rp1.000 dan harga normal.' })
  }
  if (!Number.isInteger(stock) || stock < 0 || stock > 999) {
    return res.status(400).json({ message: 'Stok harus bilangan bulat 0–999.' })
  }
  if (!(image.startsWith('/') || /^https?:\/\//.test(image))) {
    return res.status(400).json({ message: 'Path foto tidak valid.' })
  }
  if (short.length < 10 || short.length > 160) {
    return res.status(400).json({ message: 'Deskripsi singkat 10–160 karakter.' })
  }
  if (description.length < 20 || description.length > 1200) {
    return res.status(400).json({ message: 'Deskripsi lengkap 20–1200 karakter.' })
  }
  if (!variants) {
    return res.status(400).json({ message: 'Tambahkan minimal 1 varian dengan nama 2–40 karakter.' })
  }

  const baseSlug = slugify(name)
  let slug = baseSlug
  let counter = 2
  while (await db.one('SELECT 1 FROM products WHERE slug = ?', slug)) {
    slug = `${baseSlug}-${counter}`
    counter += 1
  }

  const inserted = await db.one(
    `INSERT INTO products (slug, name, price, promo_price, image, rating, reviews, distance, stock, bestseller, short, description, ingredients, variants)
     VALUES (?, ?, ?, ?, ?, 0, 0, '2.0 km', ?, FALSE, ?, ?, '[]', ?) RETURNING id`,
    slug,
    name,
    Math.round(price),
    Math.round(promoPrice),
    image,
    stock,
    short,
    description,
    JSON.stringify(variants),
  )

  res.status(201).json({ product: await findProduct(inserted.id) })
})

app.patch('/api/seller/products/:id', auth, sellerOnly, async (req, res) => {
  const product = await findProduct(req.params.id)
  if (!product) return res.status(404).json({ message: 'Produk tidak ditemukan.' })

  const price = req.body.price === undefined ? product.price : Number(req.body.price)
  const promoPrice = req.body.promo_price === undefined ? product.promo_price : Number(req.body.promo_price)
  const stock = req.body.stock === undefined ? product.stock : Number(req.body.stock)
  const image = req.body.image === undefined ? product.image : String(req.body.image).trim()
  const short = req.body.short === undefined ? product.short : String(req.body.short).trim()
  const description =
    req.body.description === undefined ? product.description : String(req.body.description).trim()
  const variants = req.body.variants === undefined ? product.variants : parseVariants(req.body.variants)

  if (!Number.isFinite(price) || price < 1000) {
    return res.status(400).json({ message: 'Harga minimal Rp1.000.' })
  }
  if (!Number.isFinite(promoPrice) || promoPrice < 1000 || promoPrice > price) {
    return res.status(400).json({ message: 'Harga promo harus di antara Rp1.000 dan harga normal.' })
  }
  if (!Number.isInteger(stock) || stock < 0 || stock > 999) {
    return res.status(400).json({ message: 'Stok harus bilangan bulat 0–999.' })
  }
  if (!(image.startsWith('/') || /^https?:\/\//.test(image))) {
    return res.status(400).json({ message: 'Path foto tidak valid.' })
  }
  if (short.length < 10 || short.length > 160) {
    return res.status(400).json({ message: 'Deskripsi singkat 10–160 karakter.' })
  }
  if (description.length < 20 || description.length > 1200) {
    return res.status(400).json({ message: 'Deskripsi lengkap 20–1200 karakter.' })
  }
  if (!variants) {
    return res.status(400).json({ message: 'Tambahkan minimal 1 varian dengan nama 2–40 karakter.' })
  }

  await db.execute(
    `UPDATE products SET price = ?, promo_price = ?, stock = ?, image = ?, short = ?, description = ?, variants = ?, bestseller = ?
     WHERE id = ?`,
    Math.round(price),
    Math.round(promoPrice),
    stock,
    image,
    short,
    description,
    JSON.stringify(variants),
    req.body.bestseller === undefined ? product.bestseller : Boolean(req.body.bestseller),
    product.id,
  )

  res.json({ product: await findProduct(product.id) })
})

app.patch('/api/seller/orders/:id/status', auth, sellerOnly, async (req, res) => {
  const order = await db.one('SELECT * FROM orders WHERE id = ?', Number(req.params.id))
  if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' })
  if (order.status === 'Dibatalkan' || order.status === 'Selesai') {
    return res.status(400).json({ message: 'Status pesanan ini sudah final.' })
  }
  if (order.status === 'Siap Diambil' || order.status === 'Dalam Pengiriman') {
    return res.status(400).json({ message: 'Penyelesaian pesanan dikonfirmasi oleh pembeli.' })
  }
  const next = nextStatusOf(order)
  const updated = await db.one('UPDATE orders SET status = ? WHERE id = ? RETURNING *', next, order.id)
  res.json({ order: updated })
})

/* ---------------- Komplain ---------------- */

app.get('/api/complaints', auth, async (req, res) => {
  const rows = await db.many(
    'SELECT * FROM complaints WHERE user_id = ? ORDER BY created_at DESC, id DESC',
    req.user.id,
  )
  res.json({ complaints: rows })
})

app.post('/api/complaints', auth, async (req, res) => {
  const order = await getOrderForUser(req.body.orderId, req.user.id)
  if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' })
  const category = String(req.body.category || '').trim()
  const description = String(req.body.description || '').trim()
  if (!category) return res.status(400).json({ message: 'Kategori kendala wajib dipilih.' })
  if (description.length < 10) return res.status(400).json({ message: 'Deskripsi kendala minimal 10 karakter.' })
  const complaint = await db.one(
    'INSERT INTO complaints (order_id, user_id, category, description) VALUES (?, ?, ?, ?) RETURNING *',
    order.id,
    req.user.id,
    category,
    description,
  )
  res.status(201).json({ complaint })
})

/* ---------------- Chat ---------------- */

const chatMessages = (orderId) =>
  db.many('SELECT * FROM chats WHERE order_id = ? ORDER BY created_at ASC, id ASC', orderId)

const insertChat = (order, sender, message) =>
  db.execute(
    'INSERT INTO chats (order_id, user_id, sender, message) VALUES (?, ?, ?, ?)',
    order.id,
    order.user_id,
    sender,
    message,
  )

/** Pesanan boleh diakses pemiliknya atau penjual. */
async function chatOrderFor(req, res) {
  const orderId = Number(req.params.orderId ?? req.body.orderId)
  const order = await db.one('SELECT * FROM orders WHERE id = ?', orderId)
  if (!order || (req.user.role !== 'seller' && order.user_id !== req.user.id)) {
    res.status(404).json({ message: 'Pesanan tidak ditemukan.' })
    return null
  }
  return order
}

function readMessage(req, res) {
  const message = String(req.body.message || '').trim()
  if (!message) {
    res.status(400).json({ message: 'Pesan tidak boleh kosong.' })
    return null
  }
  if (message.length > 500) {
    res.status(400).json({ message: 'Pesan maksimal 500 karakter.' })
    return null
  }
  return message
}

app.get('/api/chats/:orderId', auth, async (req, res) => {
  const order = await chatOrderFor(req, res)
  if (!order) return
  res.json({ messages: await chatMessages(order.id) })
})

function autoReply(text, order, userName) {
  const t = text.toLowerCase()
  const firstName = userName.split(' ')[0]
  if (/ambil|pickup|datang/.test(t)) {
    return `Halo Kak ${firstName}, pesanan ${order.product_name} bisa diambil sesuai jadwal ${order.schedule_date} pukul ${order.schedule_time}. Kami kabari lagi kalau sudah siap ya.`
  }
  if (/kirim|kurir|alamat|ongkir/.test(t)) {
    return `Baik Kak ${firstName}, pesanan akan dikirim ke alamat yang tertera. Kurir kami menghubungi nomor ${order.recipient_phone || 'yang terdaftar'} sebelum berangkat.`
  }
  if (/siap|kapan|estimasi|selesai/.test(t)) {
    return `Pesanan ${order.product_name} dijadwalkan ${order.schedule_date} pukul ${order.schedule_time}. Status saat ini: ${order.status}. Kami kabari lagi kalau ada perubahan ya, Kak ${firstName}.`
  }
  if (/bayar|transfer|qris|rekening/.test(t)) {
    return `Pembayaran bisa lewat ${order.payment_method}. Instruksi lengkap dikirim setelah pesanan dikonfirmasi penjual ya, Kak.`
  }
  if (/stok|tersedia|ready/.test(t)) {
    return `Stok batch #12 masih tersedia Kak ${firstName}. Kalau mau, pesanan bisa langsung dikonfirmasi supaya masuk antrean produksi.`
  }
  if (/makasih|terima kasih|thanks/.test(t)) {
    return `Sama-sama Kak ${firstName}! Terima kasih sudah pre-order di Cheesecake Kita. 🍰`
  }
  if (/halo|hai|hi|pagi|siang|sore|malam/.test(t)) {
    return `Halo Kak ${firstName}! Ini tim Cheesecake Kita. Ada yang bisa kami bantu untuk pesanan ${order.product_name}?`
  }
  return `Terima kasih infonya, Kak ${firstName}. Pesanan ${order.product_name} (${order.variant}) sudah kami catat, nanti kami kabari lagi ya. 🍰`
}

app.post('/api/chats', auth, async (req, res) => {
  const order = await chatOrderFor(req, res)
  if (!order) return
  const message = readMessage(req, res)
  if (!message) return

  const sender = req.user.role === 'seller' ? 'seller' : 'user'
  await insertChat(order, sender, message)
  // Balasan otomatis hanya untuk pesan pembeli, bukan balasan penjual.
  if (sender === 'user') await insertChat(order, 'seller', autoReply(message, order, req.user.name))

  res.status(201).json({ messages: await chatMessages(order.id) })
})

/* ---------------- Static & error ---------------- */

app.get('/api/health', (_req, res) => res.json({ ok: true }))

const distDir = path.join(__dirname, '..', 'dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next()
    res.sendFile(path.join(distDir, 'index.html'))
  })
}

app.use((err, _req, res, _next) => {
  console.error('[api]', err)
  res.status(500).json({ message: 'Terjadi kesalahan pada server.' })
})

if (process.env.VERCEL !== '1') {
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`[api] Cheesecake Kita berjalan di http://127.0.0.1:${PORT}`)
  })
}

export default app
