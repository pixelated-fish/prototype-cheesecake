# Cheesecake Kita UMKM — Aplikasi Pre-Order Cheesecake

Aplikasi web fullstack untuk pre-order cheesecake UMKM. Frontend React (Vite + Tailwind CSS + Lucide), backend
Node.js + Express, database Neon PostgreSQL, autentikasi JWT + bcrypt.

## Cara menjalankan

```bash
npm install
```

Atur `DATABASE_URL` ke connection string Neon sebelum menjalankan aplikasi. Buat juga `JWT_SECRET` acak untuk token login (di development boleh tidak diatur).
Untuk development lokal, salin `.env.example` menjadi `.env` lalu isi nilai koneksi database Neon.

`npm run dev` menjalankan dua proses sekaligus:

- Backend Express di **http://127.0.0.1:4000** (API di `/api`)
- Frontend Vite di **http://127.0.0.1:5173** (proxy `/api` ke backend)

Buka http://127.0.0.1:5173 di browser. Tabel dan produk dibuat otomatis saat backend pertama kali terhubung ke Neon; akun demo hanya dibuat di development.

### Deploy ke Vercel + Neon

1. Buat project PostgreSQL di Neon dan salin connection string pooled dari dashboard Neon.
2. Di **Vercel → Project → Settings → Environment Variables**, tambahkan `DATABASE_URL` (connection string Neon) dan `JWT_SECRET` (secret acak yang panjang) untuk environment Production, Preview, dan Development yang dibutuhkan.
3. Redeploy aplikasi. Endpoint `/api/*` dijalankan sebagai Vercel Function dan skema database dibuat otomatis saat request API pertama.

Jangan gunakan awalan `VITE_` untuk kedua variable ini karena nilainya hanya boleh tersedia di backend. Database SQLite lokal lama tidak diimpor otomatis; data baru akan disimpan di Neon.

### Akun demo (development lokal saja)

| Email                    | Password      | Peran   |
| ------------------------ | ------------- | ------- |
| `demo@cheesecake.id`     | `password123` | Pembeli |
| `seller@cheesecake.id`   | `password123` | Penjual |

Akun pembeli melihat menu & riwayat pembelian. Akun penjual langsung diarahkan ke **Dashboard Penjualan** untuk memantau semua pesanan masuk dan memajukan statusnya. Bisa juga daftar akun pembeli baru lewat halaman **Daftar**.

Untuk production, akun demo tidak dibuat. Daftarkan akun pemilik melalui aplikasi, lalu promosikan email tersebut menjadi penjual melalui Neon SQL Editor:

```sql
UPDATE users SET role = 'seller' WHERE email = 'email-pemilik@example.com';
```

## Perintah lain

```bash
npm run dev:server   # backend saja
npm run dev:web      # frontend saja
npm run build        # typecheck + build frontend ke dist/
npm start            # serve backend + hasil build (setelah npm run build)
```

## Struktur singkat

```
server/
  db.js        # koneksi Neon PostgreSQL, skema tabel, seed produk & akun demo
  products.js  # katalog produk awal, ongkir, metode pembayaran
  index.js     # REST API: auth, produk, pesanan, status, komplain, chat
api/
  [...path].js # adapter endpoint Express untuk Vercel Functions
src/
  App.tsx          # navigasi & state utama
  api.ts           # klien fetch + token JWT
  lib.ts           # format Rupiah/tanggal, tahap status, jadwal
  components/      # Nav, Home, Detail, Checkout, Orders, SellerDashboard, SellerProducts, modal & sheet
public/images/     # foto produk cheesecake
```

## Endpoint utama

| Method | Endpoint                    | Keterangan                                     |
| ------ | --------------------------- | ---------------------------------------------- |
| POST   | `/api/auth/register`        | Daftar akun (nama, email, no HP, password)     |
| POST   | `/api/auth/login`           | Masuk, mengembalikan token JWT                 |
| GET    | `/api/auth/me`              | Profil pengguna dari token                     |
| GET    | `/api/products`             | Daftar produk                                  |
| GET    | `/api/schedule`             | Slot pickup/delivery + sisa kapasitas batch    |
| GET    | `/api/orders`               | Pesanan milik pengguna yang login              |
| POST   | `/api/orders`               | Buat pesanan (satu item atau beberapa item keranjang) |
| PUT    | `/api/orders/:id`           | Koreksi pesanan saat masih menunggu konfirmasi |
| POST   | `/api/orders/:id/cancel`    | Batalkan pesanan + alasan (hanya saat menunggu konfirmasi) |
| POST   | `/api/orders/:id/complete`  | Pembeli menyelesaikan pesanan setelah siap/dikirim |
| POST   | `/api/complaints`           | Ajukan komplain                                |
| GET    | `/api/chats/:orderId`       | Riwayat chat (pemilik pesanan atau penjual)    |
| POST   | `/api/chats`                | Kirim chat; pembeli dapat balasan otomatis, penjual mengirim sebagai penjual |
| GET    | `/api/seller/orders`        | Semua pesanan + statistik (khusus penjual)     |
| PATCH  | `/api/seller/orders/:id/status` | Penjual memajukan status pesanan          |
| GET    | `/api/complaints`           | Komplain milik pembeli + status & tanggapan    |
| GET    | `/api/seller/complaints`    | Komplain pembeli + data pesanan (khusus penjual) |
| PATCH  | `/api/seller/complaints/:id` | Penjual mengubah status & menulis tanggapan   |
| POST   | `/api/seller/products`      | Penjual menambah cheesecake baru               |
| PATCH  | `/api/seller/products/:id`  | Penjual mengatur stok, harga, dan varian       |

## Catatan

- Pembayaran masih simulasi (transfer/QRIS/e-wallet dicatat, tidak ada payment gateway).
- Status pesanan dimajukan oleh akun penjual lewat Dashboard Penjualan sampai tahap **Siap Diambil / Dalam Pengiriman**. Tahap akhir **Selesai** hanya bisa dikonfirmasi oleh pembeli lewat tombol "Pesanan Sudah Diambil / Sudah Diterima" di halaman Pesanan.
- Komplain dan chat pembeli masuk ke Dashboard Penjualan, dan balasan penjual langsung terlihat di halaman Pesanan pembeli.
- Dashboard penjual memuat ulang data otomatis tiap 20 detik dan memberi notifikasi saat ada pesanan atau komplain baru.
- Jadwal pickup dibatasi ke tanggal batch (19–20 Desember 2026) dan setiap slot jam punya kapasitas 10 box. Sisa kapasitas tampil di pemilih jadwal dan divalidasi ulang di server.
- Setiap pesanan mendapat **kode serah-terima** 6 karakter yang tampil di halaman pembeli dan dashboard penjual sebagai verifikasi saat pickup/kirim.
- Pembeli bisa menaruh beberapa cheesecake di **keranjang** (tersimpan di browser) lalu checkout sekali. Pesanan disimpan sebagai satu order dengan rincian `items`, satu kode pickup, dan stok setiap produk dipotong sesuai jumlahnya. Di halaman detail tersedia pilihan **Pesan Sekarang** atau **Masukkan ke Keranjang**.
- Status komplain: **Baru → Diproses → Selesai**, dengan tanggapan penjual yang tampil di halaman Pesanan pembeli.
- Penjual bisa menambah cheesecake baru, menambah stok, serta menambah/menghapus varian dari Dashboard Penjualan (bagian **Katalog & stok**).
- Database production berada di Neon; reset atau hapus data melalui dashboard/SQL Neon.
