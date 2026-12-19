# KedaiOS — Sistem E-Menu & Manajemen Antrean Kedai Makan Qiu-Qiu

**KedaiOS** adalah aplikasi web operasional restoran terpadu untuk **Kedai Makan Qiu-Qiu** yang menghubungkan pemesanan mandiri pelanggan melalui QR meja, tampilan antrean dapur (*Kitchen Display System / KDS*), kasir (*Point of Sale / POS*), serta panel admin katalog stok dan laporan keuangan secara real-time.

## Fitur Utama

- **Pelanggan (E-Menu & Tracking Antrean):** Pindai/pilih meja (`?meja=01`), telusuri katalog berdasarkan kategori, validasi stok real-time (menu habis otomatis dinonaktifkan), kirim pesanan langsung ke dapur, dan pantau progres antrean secara berkala.
- **Dapur (KDS):** Kanban 3 tahap (*Pesanan Masuk → Sedang Dimasak → Siap Disajikan*), filter per stasiun (`Wok & Mie`, `Dimsum & Kukus`, `Minuman`), timer otomatis, dan sinkronisasi polling setiap 5 detik.
- **Kasir (POS & Manajemen Meja):** Pemantauan status meja dan pesanan secara real-time (polling 5 detik), kalkulasi diskon/PB1 (10%), pembayaran Tunai/QRIS/Kartu dengan pencatatan kasir aktif, serta pembuat & pencetak QR meja.
- **Admin (Menu, Stok & Laporan Keuangan):** Pengelolaan katalog menu dan stok harian yang tersinkron dengan pemesanan pelanggan, grafik omzet per jam, komposisi metode pembayaran, rekonsiliasi tutup kasir, dan ekspor laporan transaksi ke file `.csv` (UTF-8 BOM, siap dibuka di Microsoft Excel).

## Tech Stack

- **Framework:** Next.js 16 (App Router, React Compiler) & React 19
- **Bahasa:** TypeScript 5
- **Styling & UI:** Tailwind CSS v4, Radix UI, Shadcn UI, Lucide Icons, Material Symbols
- **Database & ORM:** PostgreSQL & Prisma 6
- **Utilitas:** `qrcode` (pembuatan QR meja), `node:crypto` (`scrypt` password hashing & ID pesanan unik)

## Prasyarat

- Node.js 20+
- PostgreSQL 14+ (lokal atau layanan managed seperti Neon/Supabase)

## Konfigurasi Environment (`.env`)

Buat file `.env` di root proyek (jangan commit `.env` ke repositori) dengan format berikut:

```env
DATABASE_URL="postgresql://postgres:password_anda@localhost:5432/kedaios?schema=public"
```

## Instalasi & Menjalankan Proyek

1. **Install dependensi:**

   ```bash
   npm install
   ```

2. **Sinkronisasi skema Prisma ke PostgreSQL:**

   ```bash
   npm run db:push
   ```

3. **Isi data awal (akun staf, kategori, meja `M01`–`M06`, dan menu khas Qiu-Qiu):**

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
| **Pelanggan** | `/` atau `/pelanggan/menu` | Pemindaian/pemilihan meja & katalog E-Menu pemesanan mandiri |
| **Pelanggan** | `/pelanggan/antrean` | Pelacakan status antrean dapur dan rincian tagihan meja aktif |
| **Dapur** | `/dapur` | Kitchen Display System (KDS) untuk mengelola antrean masak per stasiun |
| **Kasir** | `/kasir` | Point of Sale (POS), pemantauan status meja, QR meja, dan verifikasi pembayaran |
| **Admin** | `/admin/menu` | Manajemen katalog menu, harga, stasiun dapur, dan kontrol stok harian |
| **Admin** | `/admin/laporan` | Ringkasan omzet, riwayat transaksi kasir, tutup kasir, dan ekspor CSV |

> Rute staf (`/dapur`, `/kasir`, `/admin/*`) dilindungi oleh `StaffGuard` dengan isolasi akses berbasis peran (*role-based access*).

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
