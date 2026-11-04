# 📋 Panduan Integrasi Google Sheets & Google Apps Script untuk DimzzERP

DimzzERP dapat digunakan secara **Offline / Standalone** menggunakan database lokal browser, maupun **Terhubung Langsung (Cloud Database)** dengan **Google Sheets** secara gratis tanpa biaya server!

---

## 📸 Fitur Upload Foto Produk & Google CDN (`lh3`)

DimzzERP mendukung upload foto langsung dari perangkat Anda:
- Foto produk yang diunggah otomatis disimpan ke folder Google Drive **`DimzzERP_ProductImages`**.
- Google Apps Script membuat link CDN publik **`https://lh3.googleusercontent.com/d/{id}`**.
- Link `lh3` dan nama produk otomatis tercatat ke baris sheet **`Products`** di Google Sheets.
- Upload foto bersifat **opsional** (dapat dikosongkan jika produk belum memiliki foto).

---

## 🚀 Langkah 1: Buat Google Spreadsheet Baru

1. Buka [Google Sheets](https://sheets.new) di browser Anda.
2. Beri nama spreadsheet Anda, misalnya: **`Database DimzzERP`**.

---

## 📸 Fitur Upload Foto Produk & Google CDN (`lh3`)

DimzzERP mendukung upload foto langsung dari perangkat Anda:
- Foto produk yang diunggah otomatis disimpan ke folder Google Drive **`DimzzERP_ProductImages`**.
- Google Apps Script membuat link CDN publik **`https://lh3.googleusercontent.com/d/{id}`**.
- Link `lh3` dan nama produk otomatis tercatat ke baris sheet **`Products`** di Google Sheets.
- Upload foto bersifat **opsional** (dapat dikosongkan jika produk belum memiliki foto).

---

## ⚡ Langkah 2: Buka Google Apps Script Editor

1. Di menu atas Google Spreadsheet, klik:
   **Ekstensi (Extensions)** ➔ **Apps Script**.
2. Akan terbuka tab baru **Google Apps Script**.
3. Beri nama proyek di kiri atas: **`DimzzERP Backend API`**.
4. Hapus semua teks yang ada di file `Code.gs`.
5. Buka file [`google-apps-script/Code.gs`](file:///e:/antigraf/google-apps-script/Code.gs) di project DimzzERP ini, **Copy seluruh kodenya** dan **Paste** ke editor Apps Script.
6. Klik ikon **Simpan (Floppy Disk / Ctrl+S)**.

---

## 📸 Fitur Upload Foto Produk & Google CDN (`lh3`)

DimzzERP mendukung upload foto langsung dari perangkat Anda:
- Foto produk yang diunggah otomatis disimpan ke folder Google Drive **`DimzzERP_ProductImages`**.
- Google Apps Script membuat link CDN publik **`https://lh3.googleusercontent.com/d/{id}`**.
- Link `lh3` dan nama produk otomatis tercatat ke baris sheet **`Products`** di Google Sheets.
- Upload foto bersifat **opsional** (dapat dikosongkan jika produk belum memiliki foto).

---

## 🛠️ Langkah 3: Jalankan Setup Database Otomatis (1 Klik)

1. Di bilah menu atas editor Apps Script, cari dropdown fungsi (biasanya tertulis `myFunction` atau `doGet`).
2. Pilih fungsi: **`setupDatabase`**.
3. Klik tombol **Run (Jalankan / ▶)**.
4. Jika muncul jendela *"Otorisasi Diperlukan (Authorization Required)"*:
   - Klik **Tinjau Izin (Review Permissions)**.
   - Pilih akun Google Anda.
   - Klik **Lanjutan (Advanced)** di pojok kiri bawah.
   - Klik **Buka DimzzERP Backend API (tidak aman) / Go to ... (unsafe)**.
   - Klik **Izinkan (Allow)**.
5. Tunggu 5-10 detik sampai status *"Eksekusi selesai (Execution completed)"*.
6. Coba tengok kembali tab Google Spreadsheet Anda:
   🎉 **Semua sheet (Users, Products, Purchases, Sales, StockOpname, Expenses, Customers, Accounts, Settings) sudah otomatis dibuat dengan warna header dan data awal!**

---

## 📸 Fitur Upload Foto Produk & Google CDN (`lh3`)

DimzzERP mendukung upload foto langsung dari perangkat Anda:
- Foto produk yang diunggah otomatis disimpan ke folder Google Drive **`DimzzERP_ProductImages`**.
- Google Apps Script membuat link CDN publik **`https://lh3.googleusercontent.com/d/{id}`**.
- Link `lh3` dan nama produk otomatis tercatat ke baris sheet **`Products`** di Google Sheets.
- Upload foto bersifat **opsional** (dapat dikosongkan jika produk belum memiliki foto).

---

## 🌐 Langkah 4: Deploy sebagai Web App (Dapatkan URL API)

1. Di pojok kanan atas Apps Script, klik tombol biru **Terapkan (Deploy)** ➔ **Penerapan Baru (New deployment)**.
2. Klik ikon gerigi ⚙️ di sebelah kiri *Pilih jenis (Select type)* ➔ pilih **Aplikasi Web (Web app)**.
3. Isi form sebagai berikut:
   - **Deskripsi:** `DimzzERP Production API v1`
   - **Jalankan sebagai (Execute as):** **Saya (email@gmail.com)** *(PENTING!)*
   - **Yang memiliki akses (Who has access):** **Siapa saja (Anyone)** *(PENTING agar aplikasi web DimzzERP bisa membaca & menulis database)*
4. Klik **Terapkan (Deploy)**.
5. Google akan menampilkan **URL Aplikasi Web (Web App URL)**, contoh:
   `https://script.google.com/macros/s/AKfycbx.../exec`
6. **Salin (Copy)** URL tersebut!

---

## 📸 Fitur Upload Foto Produk & Google CDN (`lh3`)

DimzzERP mendukung upload foto langsung dari perangkat Anda:
- Foto produk yang diunggah otomatis disimpan ke folder Google Drive **`DimzzERP_ProductImages`**.
- Google Apps Script membuat link CDN publik **`https://lh3.googleusercontent.com/d/{id}`**.
- Link `lh3` dan nama produk otomatis tercatat ke baris sheet **`Products`** di Google Sheets.
- Upload foto bersifat **opsional** (dapat dikosongkan jika produk belum memiliki foto).

---

## 🔗 Langkah 5: Sambungkan ke DimzzERP

1. Buka web app **DimzzERP** di browser Anda.
2. Login sebagai **Owner** (`owner@dimzzerp.com` / `dimzz123`).
3. Di menu sidebar atau header, klik icon **Pengaturan / Database (Google Sheets)**.
4. Tempel (Paste) URL Web App yang tadi disalin ke kolom **"URL Web App Google Apps Script"**.
5. Klik **"Test & Sambungkan"**.
6. Status akan berubah menjadi **🟢 Terhubung dengan Google Sheets**!
7. Anda dapat menekan tombol:
   - **"Sinkronkan ke Google Sheets (Push)"**: Mengunggah semua data lokal ke Google Sheets.
   - **"Tarik dari Google Sheets (Pull)"**: Mengambil data terbaru dari Google Sheets ke web app.

---

## 📸 Fitur Upload Foto Produk & Google CDN (`lh3`)

DimzzERP mendukung upload foto langsung dari perangkat Anda:
- Foto produk yang diunggah otomatis disimpan ke folder Google Drive **`DimzzERP_ProductImages`**.
- Google Apps Script membuat link CDN publik **`https://lh3.googleusercontent.com/d/{id}`**.
- Link `lh3` dan nama produk otomatis tercatat ke baris sheet **`Products`** di Google Sheets.
- Upload foto bersifat **opsional** (dapat dikosongkan jika produk belum memiliki foto).

---

## 🔒 Keamanan & Role Pengguna

Data login disimpan di sheet `Users`:
- **Owner**: `owner@dimzzerp.com` | Password: `dimzz123` (Hak akses penuh: Laba Rugi, Neraca, HPP, User Management, Koneksi Google Sheets).
- **Karyawan / Kasir**: `kasir@dimzzerp.com` | Password: `kasir123` (Hak akses operasional: Kasir Penjualan, Input Pembelian, Cek Stok, Stok Opname, CRM Pelanggan, Cetak Invoice).
