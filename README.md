# 🚀 DimzzERP - Mini ERP & Point of Sale (POS) Web Application

Aplikasi web modern untuk pencatatan bisnis terpadu: dari stok barang, kasir penjualan, pembelian supplier, stok opname, HPP (Harga Pokok Penjualan), cetak faktur invoice PDF, laporan keuangan Laba Rugi & Neraca sesuai standar akuntansi, CRM pelanggan, hingga sinkronisasi gratis dengan Google Sheets via Google Apps Script.

Desain antarmuka (UI/UX) dirancang **mobile-friendly & desktop-friendly** dengan layout profesional yang terinspirasi dari dashboard modern (Sidebar Navy Blue, Top Bar, Hero Metric Cards dengan Wave Silhouette, Blue Welcome Card, Quick POS Trade, dan Donut Balance Breakdown).

---

## 🌟 Fitur Utama

1. **Autentikasi Multi-Role (Owner & Karyawan)**:
   - Login aman dengan ID & Password yang tersimpan di database.
   - **Role Owner**: Hak akses penuh (Laporan Laba Rugi & Neraca, HPP, Manajemen User, Pengaturan Google Sheets, Hapus Data).
   - **Role Karyawan / Kasir**: Hak akses operasional (Kasir POS, Input Pembelian, Cek Stok, Stok Opname, CRM Pelanggan, Cetak Faktur).
   - Dilengkapi tombol demo 1-klik untuk pengujian instan.

2. **Pencatatan Penjualan & Kasir POS Cepat**:
   - Pencarian barang instan, pemilihan pelanggan, perhitungan diskon & pajak (PPN).
   - Multi metode pembayaran: **Tunai (Cash)** dengan kalkulator kembalian, **Transfer BCA**, **Transfer Mandiri**, **QRIS**, dan **Tempo (Piutang)**.
   - Otomatis memotong stok dan mencatat mutasi stok keluar.

3. **Cetak Invoice Format PDF & Thermal**:
   - Format faktur resmi dengan logo DimzzERP, rincian barang, terbilang rupiah, metode bayar, rekening bank, status lunas/tempo, dan tanda tangan kasir.
   - Tombol **Unduh PDF** (`html2pdf.js`), **Cetak / Print** (dukungan printer thermal 80mm/58mm dan A4), serta **Kirim WhatsApp** langsung ke nomor pelanggan!

4. **Pencatatan Pembelian Supplier & Kalkulasi HPP**:
   - Catat PO pembelian barang masuk dari supplier.
   - Otomatis menambah stok barang dan menghitung ulang HPP menggunakan metode **Rata-Rata Tertimbang (Weighted Average)**:
     $$\text{HPP Baru} = \frac{(\text{Stok Lama} \times \text{HPP Lama}) + (\text{Qty Masuk} \times \text{Harga Beli Baru})}{\text{Stok Lama} + \text{Qty Masuk}}$$

5. **Katalog Stok & Stok Opname**:
   - Master data barang lengkap dengan SKU, Kategori, Satuan, Stok Fisik, Batas Minimum Stok, Harga Beli, HPP, Harga Jual, dan Margin %.
   - Form **Stok Opname**: Bandingkan stok fisik nyata vs stok sistem, hitung selisih, alasan penyesuaian (rusak, hilang, expired), dan otomatis mencatat kerugian ke Laporan Laba Rugi sebagai Beban Penyesuaian Persediaan.

6. **Laporan Keuangan Standar Akuntansi**:
   - Pilihan periode: **Hari Ini, Minggu Ini, Bulan Ini, Tahun Ini**.
   - **Laporan Laba Rugi (Income Statement)**:
     * Pendapatan Kotor - Diskon = Pendapatan Bersih
     * Dikurangi HPP = **Laba Kotor (Gross Profit)**
     * Dikurangi Beban Operasional (Gaji, Listrik, Sewa, Operasional, Kerugian Selisih Stok Opname)
     * = **Laba Bersih Operasional (Net Profit)**
   - **Laporan Neraca (Balance Sheet)**:
     * **Aset (Aktiva)**: Kas & Bank, Piutang Usaha, Persediaan Barang Dagang (Stok x HPP), Aset Tetap.
     * **Kewajiban & Ekuitas (Pasiva)**: Hutang Usaha Supplier, Modal Awal Pemilik, Laba Bersih Berjalan.
     * Indikator validasi: `✓ NERACA SEIMBANG (BALANCED)`.

7. **Dashboard Profesional (Sesuai Desain Mockup)**:
   - Sidebar kiri Navy Blue dengan icon active rounded pill.
   - 2 Banner Tips Bisnis & Status Cloud Sync di baris atas.
   - 3 Hero Metric Cards dengan grafik siluet wave:
     * **Orange**: Total Penjualan (Omset)
     * **Dark Charcoal**: Laba Kotor & Net Profit
     * **Emerald Green**: Kas & Saldo Bank
   - 3 Bottom Widgets:
     * **Blue Welcome Card**: Sambutan user, checklist verifikasi akun, peringatan stok menipis, dan piutang.
     * **Quick POS Widget**: Kasir cepat 1-klik bayar langsung cetak faktur.
     * **Donut Chart & Kategori**: Grafik donat interaktif komposisi penjualan beserta nominal rupiah per kategori.
   - Grafik tren penjualan 7 hari terakhir (Chart.js) dan tabel transaksi terbaru.

8. **Manajemen Hubungan Pelanggan (CRM)**:
   - Database pelanggan dengan kategori tiering loyalitas (**Regular, Silver, Gold, VIP**).
   - Riwayat transaksi belanja (Customer Lifetime Value / LTV).
   - Pemantauan saldo piutang dan tombol penagihan otomatis ke WhatsApp (`wa.me/?text=...`).
   - Fitur catat pelunasan piutang langsung ke kas toko.

9. **Backend Google Apps Script & Database Google Sheets**:
   - File [`google-apps-script/Code.gs`](file:///e:/antigraf/google-apps-script/Code.gs) siap pakai dengan fungsi setup otomatis 1 klik (`setupDatabase()`).
   - Dapat berjalan secara **Offline (Local Database)** maupun **Online (Tersambung Google Sheets)**.
   - Panduan langkah-demi-langkah di [`google-apps-script/PANDUAN_GOOGLE_SHEETS.md`](file:///e:/antigraf/google-apps-script/PANDUAN_GOOGLE_SHEETS.md).

---

## 💻 Cara Menjalankan DimzzERP

### Opsi 1: Menjalankan Server Lokal (Disarankan)
Buka terminal / PowerShell di folder project:
```bash
node server.js
```
Buka browser di: **`http://localhost:3000`**

### Opsi 2: Buka Langsung Tanpa Server
Buka file `index.html` langsung di browser Chrome, Edge, Safari, atau Firefox.

---

## 🔑 Akun Login Bawaan (Demo)

| Role | Email / ID | Password | Hak Akses |
| :--- | :--- | :--- | :--- |
| **Owner** | `owner@dimzzerp.com` | `dimzz123` | Akses Penuh: Laba Rugi, Neraca, HPP, Manajemen User, Google Sheets Sync |
| **Karyawan / Kasir** | `kasir@dimzzerp.com` | `kasir123` | Kasir POS, Pembelian, Stok, Stok Opname, CRM Pelanggan, Cetak Invoice |

*(Pada halaman login sudah tersedia tombol **"Login Owner"** dan **"Login Kasir"** untuk pengujian langsung tanpa perlu mengetik)*.
