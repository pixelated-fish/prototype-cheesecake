import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'
import bcrypt from 'bcryptjs'
import { SEED_PRODUCTS } from './products.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.join(__dirname, 'data')
fs.mkdirSync(dataDir, { recursive: true })

export const db = new Database(path.join(dataDir, 'cheesecake.db'))
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** Kode serah-terima singkat yang belum dipakai pesanan lain. */
export function newPickupCode() {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = Array.from(
      { length: 6 },
      () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)],
    ).join('')
    if (!db.prepare('SELECT 1 FROM orders WHERE pickup_code = ?').get(code)) return code
  }
  return `CK${Date.now().toString().slice(-4)}`
}

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'seller')),
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  price INTEGER NOT NULL,
  promo_price INTEGER NOT NULL,
  image TEXT NOT NULL,
  rating REAL NOT NULL DEFAULT 0,
  reviews INTEGER NOT NULL DEFAULT 0,
  distance TEXT NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  bestseller INTEGER NOT NULL DEFAULT 0,
  short TEXT NOT NULL,
  description TEXT NOT NULL,
  ingredients TEXT NOT NULL,
  variants TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  product_id INTEGER REFERENCES products(id),
  product_name TEXT NOT NULL,
  product_image TEXT NOT NULL,
  variant TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  total_price INTEGER NOT NULL,
  delivery_method TEXT NOT NULL CHECK (delivery_method IN ('pickup', 'delivery')),
  schedule_date TEXT NOT NULL,
  schedule_time TEXT NOT NULL,
  address TEXT,
  recipient_name TEXT,
  recipient_phone TEXT,
  payment_method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Menunggu Konfirmasi Penjual',
  cancel_reason TEXT,
  pickup_code TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS complaints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Baru',
  response TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS chats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  sender TEXT NOT NULL CHECK (sender IN ('user', 'seller')),
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_chats_order ON chats(order_id);
CREATE INDEX IF NOT EXISTS idx_complaints_order ON complaints(order_id);
`)

/* ---------- Migrasi kolom untuk database lama ---------- */
const columnsOf = (table) => db.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name)

if (!columnsOf('orders').includes('pickup_code')) {
  db.exec('ALTER TABLE orders ADD COLUMN pickup_code TEXT')
}
if (!columnsOf('complaints').includes('status')) {
  db.exec("ALTER TABLE complaints ADD COLUMN status TEXT NOT NULL DEFAULT 'Baru'")
}
if (!columnsOf('complaints').includes('response')) {
  db.exec('ALTER TABLE complaints ADD COLUMN response TEXT')
}

for (const order of db.prepare('SELECT id FROM orders WHERE pickup_code IS NULL').all()) {
  db.prepare('UPDATE orders SET pickup_code = ? WHERE id = ?').run(newPickupCode(), order.id)
}

/* ---------- Seed produk ---------- */
const productCount = db.prepare('SELECT COUNT(*) AS total FROM products').get().total
if (productCount === 0) {
  const insert = db.prepare(`
    INSERT INTO products (slug, name, price, promo_price, image, rating, reviews, distance, stock, bestseller, short, description, ingredients, variants)
    VALUES (@slug, @name, @price, @promo_price, @image, @rating, @reviews, @distance, @stock, @bestseller, @short, @description, @ingredients, @variants)
  `)
  const seedAll = db.transaction((items) => {
    for (const p of items) {
      insert.run({
        ...p,
        ingredients: JSON.stringify(p.ingredients),
        variants: JSON.stringify(p.variants),
      })
    }
  })
  seedAll(SEED_PRODUCTS)
  console.log(`[db] ${SEED_PRODUCTS.length} produk cheesecake di-seed`)
}

/* ---------- Migrasi kolom role untuk database lama ---------- */
const userColumns = db.prepare('PRAGMA table_info(users)').all().map((column) => column.name)
if (!userColumns.includes('role')) {
  db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'")
  console.log('[db] Kolom role ditambahkan ke tabel users')
}

/* ---------- Seed akun demo ---------- */
const demoEmail = 'demo@cheesecake.id'
const demoUser = db.prepare('SELECT id FROM users WHERE email = ?').get(demoEmail)
if (!demoUser) {
  db.prepare('INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?)').run(
    'Demo Cheesecake',
    demoEmail,
    '081234567890',
    bcrypt.hashSync('password123', 10),
  )
  console.log('[db] Akun demo dibuat: demo@cheesecake.id / password123')
}

/* ---------- Seed akun penjual ---------- */
const sellerEmail = 'seller@cheesecake.id'
const sellerUser = db.prepare('SELECT id FROM users WHERE email = ?').get(sellerEmail)
if (!sellerUser) {
  db.prepare('INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)').run(
    'Cheesecake Kita Seller',
    sellerEmail,
    '081200001111',
    bcrypt.hashSync('password123', 10),
    'seller',
  )
  console.log('[db] Akun penjual dibuat: seller@cheesecake.id / password123')
}
