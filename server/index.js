import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { db, newPickupCode } from './db.js'
import { DELIVERY_FEE, PAYMENT_METHODS, PO_BATCH } from './products.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const PORT = Number(process.env.PORT) || 4000
const JWT_SECRET = process.env.JWT_SECRET || 'cheesecake-kita-dev-secret'

app.use(cors())
app.use(express.json())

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

function auth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ message: 'Silakan masuk terlebih dahulu.' })
  try {
    const payload = jwt.verify(token, JWT_SECRET)
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id)
    if (!user) return res.status(401).json({ message: 'Sesi tidak valid, silakan masuk kembali.' })
    req.user = user
    next()
  } catch {
    return res.status(401).json({ message: 'Sesi telah berakhir, silakan masuk kembali.' })
  }
}

function sellerOnly(req, res, next) {
  if (req.user.role !== 'seller') {
    return res.status(403).json({ message: 'Halaman ini hanya untuk akun penjual.' })
  }
  next()
}

function findProduct(id) {
  return parseProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(Number(id)))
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

function getOrderForUser(id, userId) {
  return db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(Number(id), userId)
}

function nextStatusOf(order) {
  const flow = STATUS_FLOW[order.delivery_method]
  const index = flow.indexOf(order.status)
  return index + 1 < flow.length ? flow[index + 1] : order.status
}

const phoneOk = (phone) => String(phone || '').replace(/[^0-9]/g, '').length >= 8

const slotUsage = (date, time, excludeOrderId = 0) =>
  db
    .prepare(
      `SELECT COALESCE(SUM(quantity), 0) AS boxes FROM orders
       WHERE schedule_date = ? AND schedule_time = ? AND status != 'Dibatalkan' AND id != ?`,
    )
    .get(date, time, excludeOrderId).boxes

/** Alasan jadwal ditolak, atau null bila masih valid. */
function scheduleProblemFor(date, time, quantity, excludeOrderId = 0) {
  if (Date.now() > new Date(PO_BATCH.closeAt).getTime()) return 'Pre-order batch ini sudah ditutup.'
  if (!PO_BATCH.pickupDates.includes(date)) return 'Tanggal jadwal di luar periode pickup batch ini.'
  if (!PO_BATCH.slots.includes(time)) return 'Slot jam tidak tersedia.'
  if (slotUsage(date, time, excludeOrderId) + quantity > PO_BATCH.slotCapacity) {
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

app.post('/api/auth/register', (req, res) => {
  const name = String(req.body.name || '').trim()
  const email = String(req.body.email || '').trim().toLowerCase()
  const phone = String(req.body.phone || '').trim()
  const password = String(req.body.password || '')

  if (name.length < 3) return res.status(400).json({ message: 'Nama lengkap minimal 3 karakter.' })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Format email belum valid.' })
  if (!phoneOk(phone)) return res.status(400).json({ message: 'Nomor HP minimal 8 digit angka.' })
  if (password.length < 6) return res.status(400).json({ message: 'Password minimal 6 karakter.' })

  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email)
  if (exists) return res.status(409).json({ message: 'Email sudah terdaftar. Silakan masuk.' })

  const info = db
    .prepare('INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?)')
    .run(name, email, phone, bcrypt.hashSync(password, 10))
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid)
  res.status(201).json({ token: signToken(user), user: publicUser(user) })
})

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase()
  const password = String(req.body.password || '')
  if (!email || !password) return res.status(400).json({ message: 'Email dan password wajib diisi.' })

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email)
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ message: 'Email atau password salah.' })
  }
  res.json({ token: signToken(user), user: publicUser(user) })
})

app.get('/api/auth/me', auth, (req, res) => {
  res.json({ user: publicUser(req.user) })
})

/* ---------------- Produk ---------------- */

app.get('/api/products', (_req, res) => {
  const rows = db.prepare('SELECT * FROM products ORDER BY bestseller DESC, id ASC').all()
  res.json({ products: rows.map(parseProduct) })
})

app.get('/api/products/:slug', (req, res) => {
  const product = parseProduct(db.prepare('SELECT * FROM products WHERE slug = ?').get(req.params.slug))
  if (!product) return res.status(404).json({ message: 'Produk tidak ditemukan.' })
  res.json({ product })
})

app.get('/api/schedule', (_req, res) => {
  const slots = []
  for (const date of PO_BATCH.pickupDates) {
    for (const time of PO_BATCH.slots) {
      slots.push({ date, time, remaining: Math.max(0, PO_BATCH.slotCapacity - slotUsage(date, time)) })
    }
  }
  res.json({ closeAt: PO_BATCH.closeAt, capacity: PO_BATCH.slotCapacity, slots })
})

/* ---------------- Pesanan ---------------- */

app.get('/api/orders', auth, (req, res) => {
  const orders = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY datetime(created_at) DESC, id DESC')
    .all(req.user.id)
  res.json({ orders })
})

app.post('/api/orders', auth, (req, res) => {
  const product = findProduct(req.body.productId)
  if (!product) return res.status(404).json({ message: 'Produk tidak ditemukan.' })

  const variant = String(req.body.variant || '')
  const quantity = Number(req.body.quantity)
  const deliveryMethod = req.body.deliveryMethod === 'delivery' ? 'delivery' : 'pickup'
  const scheduleDate = String(req.body.scheduleDate || '')
  const scheduleTime = String(req.body.scheduleTime || '')
  const address = String(req.body.address || '').trim()
  const recipientName = String(req.body.recipientName || '').trim()
  const recipientPhone = String(req.body.recipientPhone || '').trim()
  const paymentMethod = String(req.body.paymentMethod || '')

  if (!product.variants.some((v) => v.name === variant)) {
    return res.status(400).json({ message: 'Varian rasa wajib dipilih.' })
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    return res.status(400).json({ message: 'Jumlah pesanan minimal 1.' })
  }
  if (quantity > product.stock) {
    return res.status(400).json({ message: `Stok tersisa ${product.stock}. Kurangi jumlah pesanan.` })
  }
  const scheduleProblem = scheduleProblemFor(scheduleDate, scheduleTime, quantity)
  if (scheduleProblem) return res.status(400).json({ message: scheduleProblem })
  if (deliveryMethod === 'delivery') {
    if (address.length < 10) return res.status(400).json({ message: 'Alamat pengiriman minimal 10 karakter.' })
    if (recipientName.length < 3) return res.status(400).json({ message: 'Nama penerima wajib diisi.' })
    if (!phoneOk(recipientPhone)) return res.status(400).json({ message: 'Nomor HP penerima minimal 8 digit.' })
  }
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    return res.status(400).json({ message: 'Metode pembayaran wajib dipilih.' })
  }

  const money = orderTotal(product, variant, quantity, deliveryMethod)

  const insertOrder = db.prepare(
    `INSERT INTO orders
              (user_id, product_id, product_name, product_image, variant, quantity, total_price,
         delivery_method, schedule_date, schedule_time, address, recipient_name, recipient_phone,
         payment_method, status, pickup_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu Konfirmasi Penjual', ?)`,
  )

  // Kurangi stok produk setiap pesanan masuk, dalam satu transaksi dengan insert.
  const createOrder = db.transaction(() => {
    db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(quantity, product.id)
    return insertOrder.run(
      req.user.id,
      product.id,
      product.name,
      product.image,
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
      newPickupCode(),
    )
  })

  const info = createOrder()
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(info.lastInsertRowid)
  res.status(201).json({ order })
})

app.put('/api/orders/:id', auth, (req, res) => {
  const order = getOrderForUser(req.params.id, req.user.id)
  if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' })
  if (order.status !== 'Menunggu Konfirmasi Penjual') {
    return res.status(400).json({ message: 'Pesanan sudah diproses penjual dan tidak bisa diubah.' })
  }

  const product = findProduct(order.product_id) || parseProduct(db.prepare('SELECT * FROM products WHERE name = ?').get(order.product_name))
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
  const scheduleProblem = scheduleProblemFor(scheduleDate, scheduleTime, quantity, order.id)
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

  const updateOrder = db.prepare(
    `UPDATE orders SET variant = ?, quantity = ?, total_price = ?, delivery_method = ?,
       schedule_date = ?, schedule_time = ?, address = ?, recipient_name = ?, recipient_phone = ?, payment_method = ?
     WHERE id = ?`,
  )

  // Sesuaikan stok dengan selisih jumlah pesanan lama dan baru.
  const applyUpdate = db.transaction(() => {
    db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(stockDelta, product.id)
    return updateOrder.run(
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
  })

  applyUpdate()
  res.json({ order: db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id) })
})

app.post('/api/orders/:id/cancel', auth, (req, res) => {
  const order = getOrderForUser(req.params.id, req.user.id)
  if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' })
  if (order.status === 'Dibatalkan') return res.status(400).json({ message: 'Pesanan sudah dibatalkan.' })
  if (order.status === 'Selesai') return res.status(400).json({ message: 'Pesanan selesai tidak dapat dibatalkan.' })
  const reason = String(req.body.reason || '').trim()
  if (reason.length < 5) return res.status(400).json({ message: 'Alasan pembatalan minimal 5 karakter.' })
  // Stok dikembalikan karena pesanan dibatalkan.
  const cancelOrder = db.transaction(() => {
    db.prepare("UPDATE orders SET status = 'Dibatalkan', cancel_reason = ? WHERE id = ?").run(reason, order.id)
    if (order.product_id) {
      db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(order.quantity, order.product_id)
    }
  })

  cancelOrder()
  res.json({ order: db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id) })
})

// Penyelesaian pesanan hanya bisa dikonfirmasi oleh pembeli pemilik pesanan.
app.post('/api/orders/:id/complete', auth, (req, res) => {
  const order = getOrderForUser(req.params.id, req.user.id)
  if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' })
  if (order.status !== 'Siap Diambil' && order.status !== 'Dalam Pengiriman') {
    return res.status(400).json({ message: 'Pesanan belum siap diselesaikan.' })
  }
  db.prepare("UPDATE orders SET status = 'Selesai' WHERE id = ?").run(order.id)
  res.json({ order: db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id) })
})

/* ---------------- Penjual ---------------- */

app.get('/api/seller/orders', auth, sellerOnly, (_req, res) => {
  const orders = db
    .prepare(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone
       FROM orders o JOIN users u ON u.id = o.user_id
       ORDER BY datetime(o.created_at) DESC, o.id DESC`,
    )
    .all()
  res.json({ orders })
})

app.get('/api/seller/complaints', auth, sellerOnly, (_req, res) => {
  const complaints = db
    .prepare(
      `SELECT c.*, o.product_name, o.status AS order_status,
              u.name AS customer_name, u.phone AS customer_phone
       FROM complaints c
       JOIN orders o ON o.id = c.order_id
       JOIN users u ON u.id = c.user_id
       ORDER BY datetime(c.created_at) DESC, c.id DESC`,
    )
    .all()
  res.json({ complaints })
})

app.patch('/api/seller/complaints/:id', auth, sellerOnly, (req, res) => {
  const complaint = db.prepare('SELECT * FROM complaints WHERE id = ?').get(Number(req.params.id))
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

  db.prepare('UPDATE complaints SET status = ?, response = ? WHERE id = ?').run(status, response, complaint.id)
  res.json({ complaint: db.prepare('SELECT * FROM complaints WHERE id = ?').get(complaint.id) })
})

app.post('/api/seller/products', auth, sellerOnly, (req, res) => {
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
  while (db.prepare('SELECT 1 FROM products WHERE slug = ?').get(slug)) {
    slug = `${baseSlug}-${counter}`
    counter += 1
  }

  const info = db
    .prepare(
      `INSERT INTO products (slug, name, price, promo_price, image, rating, reviews, distance, stock, bestseller, short, description, ingredients, variants)
       VALUES (?, ?, ?, ?, ?, 0, 0, '2.0 km', ?, 0, ?, ?, '[]', ?)`,
    )
    .run(slug, name, Math.round(price), Math.round(promoPrice), image, stock, short, description, JSON.stringify(variants))

  res.status(201).json({ product: findProduct(info.lastInsertRowid) })
})

app.patch('/api/seller/products/:id', auth, sellerOnly, (req, res) => {
  const product = findProduct(req.params.id)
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

  db.prepare(
    `UPDATE products SET price = ?, promo_price = ?, stock = ?, image = ?, short = ?, description = ?, variants = ?, bestseller = ?
     WHERE id = ?`,
  ).run(
    Math.round(price),
    Math.round(promoPrice),
    stock,
    image,
    short,
    description,
    JSON.stringify(variants),
    req.body.bestseller === undefined ? (product.bestseller ? 1 : 0) : req.body.bestseller ? 1 : 0,
    product.id,
  )

  res.json({ product: findProduct(product.id) })
})

app.patch('/api/seller/orders/:id/status', auth, sellerOnly, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(req.params.id))
  if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' })
  if (order.status === 'Dibatalkan' || order.status === 'Selesai') {
    return res.status(400).json({ message: 'Status pesanan ini sudah final.' })
  }
  if (order.status === 'Siap Diambil' || order.status === 'Dalam Pengiriman') {
    return res.status(400).json({ message: 'Penyelesaian pesanan dikonfirmasi oleh pembeli.' })
  }
  const next = nextStatusOf(order)
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(next, order.id)
  res.json({ order: db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id) })
})

/* ---------------- Komplain ---------------- */

app.get('/api/complaints', auth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM complaints WHERE user_id = ? ORDER BY datetime(created_at) DESC, id DESC')
    .all(req.user.id)
  res.json({ complaints: rows })
})

app.post('/api/complaints', auth, (req, res) => {
  const order = getOrderForUser(req.body.orderId, req.user.id)
  if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' })
  const category = String(req.body.category || '').trim()
  const description = String(req.body.description || '').trim()
  if (!category) return res.status(400).json({ message: 'Kategori kendala wajib dipilih.' })
  if (description.length < 10) return res.status(400).json({ message: 'Deskripsi kendala minimal 10 karakter.' })
  const info = db
    .prepare('INSERT INTO complaints (order_id, user_id, category, description) VALUES (?, ?, ?, ?)')
    .run(order.id, req.user.id, category, description)
  const complaint = db.prepare('SELECT * FROM complaints WHERE id = ?').get(info.lastInsertRowid)
  res.status(201).json({ complaint })
})

/* ---------------- Chat ---------------- */

const chatMessages = (orderId) =>
  db.prepare('SELECT * FROM chats WHERE order_id = ? ORDER BY datetime(created_at) ASC, id ASC').all(orderId)

const insertChat = (order, sender, message) =>
  db
    .prepare('INSERT INTO chats (order_id, user_id, sender, message) VALUES (?, ?, ?, ?)')
    .run(order.id, order.user_id, sender, message)

/** Pesanan boleh diakses pemiliknya atau penjual. */
function chatOrderFor(req, res) {
  const order = db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .get(Number(req.params.orderId ?? req.body.orderId))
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

app.get('/api/chats/:orderId', auth, (req, res) => {
  const order = chatOrderFor(req, res)
  if (!order) return
  res.json({ messages: chatMessages(order.id) })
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

app.post('/api/chats', auth, (req, res) => {
  const order = chatOrderFor(req, res)
  if (!order) return
  const message = readMessage(req, res)
  if (!message) return

  const sender = req.user.role === 'seller' ? 'seller' : 'user'
  insertChat(order, sender, message)
  // Balasan otomatis hanya untuk pesan pembeli, bukan balasan penjual.
  if (sender === 'user') insertChat(order, 'seller', autoReply(message, order, req.user.name))

  res.status(201).json({ messages: chatMessages(order.id) })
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

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[api] Cheesecake Kita berjalan di http://127.0.0.1:${PORT}`)
})
