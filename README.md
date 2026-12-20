# KedaiOS — Sistem E-Menu & Manajemen Antrean Kedai Makan Qiu-Qiu

**KedaiOS** adalah aplikasi web operasional restoran terpadu untuk **Kedai Makan Qiu-Qiu** yang menghubungkan pemesanan mandiri pelanggan melalui QR meja, tampilan antrean dapur (*Kitchen Display System / KDS*), kasir (*Point of Sale / POS*), serta panel admin katalog stok dan laporan keuangan secara real-time.

## Fitur Utama

- **Pelanggan (E-Menu & Tracking Antrean):** Wajib memindai **QR fisik meja** (berisi token rahasia unik per meja; tautan `?meja=01` tanpa token tidak dapat dipakai memesan), telusuri katalog berdasarkan kategori, validasi stok real-time (menu habis otomatis dinonaktifkan), kirim pesanan langsung ke dapur, dan pantau progres antrean secara berkala.
- **Dapur (KDS):** Kanban 3 tahap (*Pesanan Masuk → Sedang Dimasak → Siap Disajikan*), filter per stasiun (`Wok & Mie`, `Dimsum & Kukus`, `Minuman`), timer otomatis, dan sinkronisasi polling setiap 5 detik.
- **Kasir (POS & Manajemen Meja):** Pemantauan status meja dan pesanan secara real-time (polling 5 detik), kalkulasi diskon/PB1 (10%), pembayaran Tunai/QRIS/Kartu dengan pencatatan kasir aktif, serta pembuat & pencetak QR meja.
- **Admin (Menu, Stok & Laporan Keuangan):** Pengelolaan katalog menu dan stok harian yang tersinkron dengan pemesanan pelanggan, grafik omzet per jam, komposisi metode pembayaran, rekonsiliasi tutup kasir, dan ekspor laporan transaksi ke file `.csv` (UTF-8 BOM, siap dibuka di Microsoft Excel).

## Tech Stack

- **Framework:** Next.js 16 (App Router, React Compiler) & React 19
- **Bahasa:** TypeScript 5
- **Styling & UI:** Tailwind CSS v4, Radix UI, Shadcn UI, Lucide Icons, Material Symbols
- **Database & ORM:** Supabase PostgreSQL & Prisma 6
- **Utilitas:** `qrcode` (pembuatan QR meja), `node:crypto` (`scrypt` password hashing & ID pesanan unik)

## Prasyarat

- Node.js 20+
- PostgreSQL 14+ (lokal atau layanan managed seperti Neon/Supabase)

## Konfigurasi Environment (`.env`)

Salin `.env.example` menjadi `.env`, lalu isi kredensial **Supabase** Anda:

```env
# Transaction Pooler (port 6543) untuk runtime aplikasi Next.js
DATABASE_URL="postgresql://postgres.<PROJECT_REF>:<PASSWORD_URL_ENCODED>@aws-0-<REGION>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1&sslmode=require"

# Session Pooler (port 5432) untuk prisma db push / migrate / seed
DIRECT_URL="postgresql://postgres.<PROJECT_REF>:<PASSWORD_URL_ENCODED>@aws-0-<REGION>.pooler.supabase.com:5432/postgres?sslmode=require"

# Secret penandatangan cookie sesi staf (minimal 32 karakter acak)
AUTH_SECRET="ganti-dengan-string-acak-panjang-minimal-32-karakter"

# URL publik aplikasi untuk QR meja (tanpa trailing slash)
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

Catatan Supabase:

- Ambil connection string dari **Supabase Dashboard → Project Settings → Database → Connection string**.
- `DATABASE_URL` memakai **Transaction Pooler** (port `6543`) dan wajib `sslmode=require` agar Prisma bisa terhubung.
- `DIRECT_URL` memakai **Session Pooler** (port `5432`) karena Prisma `db push`/migrasi tidak kompatibel dengan transaction pooling.
- Jika password mengandung karakter khusus (`#`, `@`, `:`, `/`, `?`), lakukan URL-encode (contoh `#` → `%23`).
- Ganti `NEXT_PUBLIC_APP_URL` dengan domain produksi saat deploy agar QR meja mengarah ke domain yang benar.

> `.env` tidak di-commit ke repositori (sudah di-ignore). Jangan pernah membagikan password database asli; segera reset password di Supabase bila pernah bocor.

## Instalasi & Menjalankan Proyek

1. **Install dependensi:**

   ```bash
   npm install
   ```

2. **Sinkronisasi skema Prisma ke PostgreSQL:**

   ```bash
   npm run db:push
   ```

3. **Isi data awal (akun staf, kategori, 8 meja `M01`–`M08`, dan menu khas Padang):**

   ```bash
   npm run db:seed
   ```

4. **Jalankan server pengembangan:**

   ```bash
   npm run dev
   ```

   Buka [http://localhost:3000](http://localhost:3000) di browser.

## Daftar Rute per Peran

| Peran | Rute | Deskripsi |
| --- | --- | --- |
| **Pelanggan** | `/` atau `/pelanggan/menu` | Pindai QR fisik meja (token unik diverifikasi server) & katalog E-Menu pemesanan mandiri |
| **Pelanggan** | `/pelanggan/antrean` | Pelacakan status antrean dapur dan rincian tagihan meja aktif |
| **Dapur** | `/dapur` | Kitchen Display System (KDS) untuk mengelola antrean masak per stasiun |
| **Kasir** | `/kasir` | Point of Sale (POS), pemantauan status meja, QR meja, dan verifikasi pembayaran |
| **Admin** | `/admin/menu` | Manajemen katalog menu, harga, stasiun dapur, dan kontrol stok harian |
| **Admin** | `/admin/laporan` | Ringkasan omzet, riwayat transaksi kasir, tutup kasir, dan ekspor CSV |

> Rute staf (`/dapur`, `/kasir`, `/admin/*`) dilindungi oleh `StaffGuard` dan sesi cookie httpOnly; seluruh API juga memverifikasi peran di server.

### Keamanan Pemesanan QR Meja

- Setiap meja memiliki `qrToken` rahasia (32 karakter heksadesimal) yang hanya tertanam di QR fisik meja dan hanya dikirim ke staf kasir/admin melalui API terautentikasi.
- Saat QR dipindai, halaman memanggil `POST /api/tables/session` untuk memverifikasi token lalu menyimpan sesi meja di cookie `httpOnly` (berlaku 4 jam). Token langsung dihapus dari address bar.
- `POST /api/orders` dan `GET /api/orders?table=...` menolak permintaan tanpa sesi meja yang valid, sehingga orang yang hanya tahu link `?meja=01` dari rumah tidak dapat memesan atau melihat pesanan meja tersebut.
- Jika QR/link meja bocor, kasir/admin dapat menekan tombol **Reset QR** di dialog Kelola Meja; token lama langsung tidak berlaku dan QR baru perlu dicetak ulang.

## Akun Login Default (Demo)

Akun berikut otomatis dibuat melalui `npm run db:seed`:

| Peran | Username | Password | Nama Staf | Rute Default |
| --- | --- | --- | --- | --- |
| **Kasir** | `kasir` | `kasir123` | Rina Setyowati | `/kasir` |
| **Dapur** | `dapur` | `dapur123` | Rama Wijaya | `/dapur` |
| **Admin** | `admin` | `admin123` | Dimas Suryo, S.E. | `/admin/menu` |

## Skrip Pengujian & Verifikasi

```bash
npm run lint   # Pemeriksaan ESLint & aturan Next.js/React
npm test       # Pengujian logika perhitungan tagihan & urutan antrean
npm run build  # Kompilasi TypeScript dan production build Next.js
```
