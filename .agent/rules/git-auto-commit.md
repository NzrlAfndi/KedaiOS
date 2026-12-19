---
trigger: always_on
description: Aturan wajib atomic commit per file/fitur logis dengan Conventional Commits dan push otomatis setelah verifikasi selesai.
---

# Aturan Git Atomic Commit & Auto Push

Setiap kali pengguna meminta perubahan kode di proyek **KedaiOS**, agen **WAJIB** mengikuti alur Git berikut:

1. **Pecah Menjadi Atomic Commit (Per File atau Per Fitur Logis)**
   - Jangan menumpuk semua perubahan untuk di-commit sekaligus di akhir pekerjaan.
   - Pecah pekerjaan menjadi unit perubahan kecil yang fokus pada satu file atau satu fitur/perbaikan logis.

2. **Stage & Commit Segera Setelah Tiap Bagian Selesai**
   - Segera setelah menyelesaikan tiap bagian, jalankan `git add <file-spesifik>` hanya untuk file yang terkait (jangan gunakan `git add .` agar file sensitif seperti `.env` atau arsip tidak ikut ter-stage).
   - Langsung jalankan `git commit -m "<conventional commit>"` segera setelah tiap bagian selesai tanpa menggabungkan semuanya di akhir:
     ```bash
     git add <file-spesifik>
     git commit -m "<type>: <deskripsi singkat>"
     ```
   - Gunakan tipe Conventional Commits yang sesuai (`feat`, `fix`, `refactor`, `docs`, `chore`, `test`, `style`).

3. **Verifikasi & Push Setelah Selesai**
   - Setelah semua bagian selesai di-commit, lakukan verifikasi yang relevan (`npm run lint`, `npm test`, `npm run build`).
   - Jika ada perbaikan tambahan dari hasil verifikasi, commit perbaikannya secara terpisah (atomik).
   - Setelah verifikasi selesai dan lulus, jalankan `git push` ke branch aktif agar perubahan tersinkronisasi ke remote repository.

4. **Keamanan Repositori**
   - Jangan pernah men-commit file `.env`, secret/kredensial, maupun file arsip (`*.zip`).
