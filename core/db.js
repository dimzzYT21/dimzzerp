/**
 * DimzzERP Database Layer
 * LocalStorage Persistent Engine with Google Sheets Synchronization
 */

const DB_KEY = 'DIMZZ_ERP_DATABASE_V1';

const SAMPLE_DATABASE = {
  users: [
    {
      id: 'USR-001',
      name: 'Dimas Prasetyo (Owner)',
      email: 'owner@dimzzerp.com',
      password: 'dimzz123',
      role: 'owner',
      phone: '081234567890',
      status: 'active',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
      created_at: '2026-10-01T08:00:00Z'
    },
    {
      id: 'USR-002',
      name: 'Siti Rahma (Kasir/Staff)',
      email: 'kasir@dimzzerp.com',
      password: 'kasir123',
      role: 'karyawan',
      phone: '089876543210',
      status: 'active',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=250',
      created_at: '2026-10-15T09:30:00Z'
    }
  ],
  products: [
    {
      sku: 'BRG-001',
      name: 'Kopi Arabika Gayo 250g',
      category: 'Kopi & Beans',
      unit: 'Pcs',
      stock: 45,
      min_stock: 10,
      buy_price: 35000,
      hpp: 35000,
      sell_price: 55000,
      barcode: '8991001',
      image_url: 'https://lh3.googleusercontent.com/d/1gayo_arabika_beans_dimzz_001',
      fallback_image: 'https://images.unsplash.com/photo-1587734195503-904fca47e0e9?w=300&auto=format&fit=crop&q=80',
      card_color: 'crypto-card-1',
      tag: 'Bestseller',
      desc: 'Biji kopi pilihan single origin Gayo Aceh dengan notes floral & caramel manis.',
      updated_at: '2026-11-01T10:00:00Z'
    },
    {
      sku: 'BRG-002',
      name: 'Espresso Charcoal Blend 500g',
      category: 'Kopi & Beans',
      unit: 'Pcs',
      stock: 32,
      min_stock: 8,
      buy_price: 55000,
      hpp: 55000,
      sell_price: 85000,
      barcode: '8991002',
      image_url: 'https://lh3.googleusercontent.com/d/1espresso_dark_roast_dimzz_002',
      fallback_image: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=300&auto=format&fit=crop&q=80',
      card_color: 'crypto-card-2',
      tag: 'Signature',
      desc: 'Blend dark roast bold & pekat, crema tebal sempurna untuk base kopi susu.',
      updated_at: '2026-11-01T10:00:00Z'
    },
    {
      sku: 'BRG-003',
      name: 'Matcha Latte Uji Premium',
      category: 'Minuman Olahan',
      unit: 'Cup',
      stock: 25,
      min_stock: 5,
      buy_price: 15000,
      hpp: 15000,
      sell_price: 28000,
      barcode: '8991003',
      image_url: 'https://lh3.googleusercontent.com/d/1matcha_latte_green_dimzz_003',
      fallback_image: 'https://images.unsplash.com/photo-1536256263959-770b48d82b0a?w=300&auto=format&fit=crop&q=80',
      card_color: 'crypto-card-3',
      tag: 'Favorit',
      desc: 'Bubuk matcha impor Kyoto dipadukan susu fresh milk creamy lembut.',
      updated_at: '2026-11-01T10:00:00Z'
    },
    {
      sku: 'BRG-004',
      name: 'Iced Caramel Macchiato',
      category: 'Kopi & Minuman',
      unit: 'Cup',
      stock: 30,
      min_stock: 6,
      buy_price: 17000,
      hpp: 17000,
      sell_price: 32000,
      barcode: '8991004',
      image_url: 'https://lh3.googleusercontent.com/d/1caramel_macchiato_ice_dimzz_004',
      fallback_image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=300&auto=format&fit=crop&q=80',
      card_color: 'crypto-card-4',
      tag: 'Populer',
      desc: 'Layer espresso, sirup vanilla premium, dan saus karamel lezat di atas susu dingin.',
      updated_at: '2026-11-01T10:00:00Z'
    },
    {
      sku: 'BRG-005',
      name: 'Cold Brew Black Reserve',
      category: 'Kopi & Minuman',
      unit: 'Botol',
      stock: 18,
      min_stock: 5,
      buy_price: 14000,
      hpp: 14000,
      sell_price: 26000,
      barcode: '8991005',
      image_url: 'https://lh3.googleusercontent.com/d/1cold_brew_black_dimzz_005',
      fallback_image: 'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?w=300&auto=format&fit=crop&q=80',
      card_color: 'crypto-card-5',
      tag: 'Dingin',
      desc: 'Ekstraksi dingin 18 jam tanpa ampas, asam rendah, rasa bersih menyegarkan.',
      updated_at: '2026-11-01T10:00:00Z'
    },
    {
      sku: 'BRG-006',
      name: 'Blue Ocean Mint Mocktail',
      category: 'Minuman Olahan',
      unit: 'Cup',
      stock: 22,
      min_stock: 5,
      buy_price: 13000,
      hpp: 13000,
      sell_price: 25000,
      barcode: '8991006',
      image_url: 'https://lh3.googleusercontent.com/d/1blue_ocean_mocktail_dimzz_006',
      fallback_image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=300&auto=format&fit=crop&q=80',
      card_color: 'crypto-card-6',
      tag: 'Fresh',
      desc: 'Kombinasi sparkling soda, sirup curacao biru, perasan jeruk nipis & daun mint segar.',
      updated_at: '2026-11-01T10:00:00Z'
    },
    {
      sku: 'BRG-007',
      name: 'Dark Chocolate Lava Cake',
      category: 'Makanan & Pastry',
      unit: 'Pcs',
      stock: 15,
      min_stock: 4,
      buy_price: 18000,
      hpp: 18000,
      sell_price: 35000,
      barcode: '8991007',
      image_url: 'https://lh3.googleusercontent.com/d/1dark_choco_cake_dimzz_007',
      fallback_image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=300&auto=format&fit=crop&q=80',
      card_color: 'crypto-card-7',
      tag: 'Manis',
      desc: 'Kue cokelat Belgia lumer meleleh hangat di tengah dengan bubuk kakao murni.',
      updated_at: '2026-11-01T10:00:00Z'
    },
    {
      sku: 'BRG-008',
      name: 'Artisan Butter Croissant',
      category: 'Makanan & Pastry',
      unit: 'Pcs',
      stock: 28,
      min_stock: 6,
      buy_price: 11000,
      hpp: 11000,
      sell_price: 22000,
      barcode: '8991008',
      image_url: 'https://lh3.googleusercontent.com/d/1french_croissant_butter_dimzz_008',
      fallback_image: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=300&auto=format&fit=crop&q=80',
      card_color: 'crypto-card-8',
      tag: 'Renyah',
      desc: 'Pastry Prancis berlayer flaky renyah di luar, lembut berserat dengan aroma butter Prancis.',
      updated_at: '2026-11-01T10:00:00Z'
    },
    {
      sku: 'BRG-009',
      name: 'Avocado Coffee Supreme',
      category: 'Kopi & Minuman',
      unit: 'Cup',
      stock: 20,
      min_stock: 5,
      buy_price: 18000,
      hpp: 18000,
      sell_price: 34000,
      barcode: '8991009',
      image_url: 'https://lh3.googleusercontent.com/d/1avocado_coffee_float_dimzz_009',
      fallback_image: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=300&auto=format&fit=crop&q=80',
      card_color: 'crypto-card-9',
      tag: 'Spesial',
      desc: 'Jus alpukat mentega kental disiram espresso double shot dan topping es krim vanila.',
      updated_at: '2026-11-01T10:00:00Z'
    },
    {
      sku: 'BRG-010',
      name: 'Crispy Matcha Croffle',
      category: 'Makanan & Pastry',
      unit: 'Pcs',
      stock: 16,
      min_stock: 4,
      buy_price: 14000,
      hpp: 14000,
      sell_price: 27000,
      barcode: '8991010',
      image_url: 'https://lh3.googleusercontent.com/d/1matcha_croffle_waffle_dimzz_010',
      fallback_image: 'https://images.unsplash.com/photo-1562376552-0d160a2f238d?w=300&auto=format&fit=crop&q=80',
      card_color: 'crypto-card-10',
      tag: 'Camilan',
      desc: 'Croissant panggang wafel renyah dengan lelehan glaze matcha & taburan almond gurih.',
      updated_at: '2026-11-01T10:00:00Z'
    },
    {
      sku: 'BRG-011',
      name: 'Pistachio Cream Frappe',
      category: 'Minuman Olahan',
      unit: 'Cup',
      stock: 19,
      min_stock: 5,
      buy_price: 16000,
      hpp: 16000,
      sell_price: 30000,
      barcode: '8991011',
      image_url: 'https://lh3.googleusercontent.com/d/1pistachio_cream_frappe_dimzz_011',
      fallback_image: 'https://images.unsplash.com/photo-1579954115545-a95591f28bfc?w=300&auto=format&fit=crop&q=80',
      card_color: 'crypto-card-11',
      tag: 'Nutty',
      desc: 'Frappe kacang pistachio panggang dengan whipped cream gurih legit dan saus white choco.',
      updated_at: '2026-11-01T10:00:00Z'
    },
    {
      sku: 'BRG-012',
      name: 'Lotus Biscoff Frappuccino',
      category: 'Kopi & Minuman',
      unit: 'Cup',
      stock: 24,
      min_stock: 5,
      buy_price: 17000,
      hpp: 17000,
      sell_price: 33000,
      barcode: '8991012',
      image_url: 'https://lh3.googleusercontent.com/d/1lotus_biscoff_frappe_dimzz_012',
      fallback_image: 'https://images.unsplash.com/photo-1577805947697-89e18249d767?w=300&auto=format&fit=crop&q=80',
      card_color: 'crypto-card-12',
      tag: 'Best Pick',
      desc: 'Kopi frappe biskuit caramel Lotus Biscoff dengan remahan biskuit renyah beraroma kayu manis.',
      updated_at: '2026-11-01T10:00:00Z'
    }
  ],
  purchases: [
    {
      id: 'PO-20261101-001',
      date: '2026-11-01',
      supplier: 'PT Sumber Kopi Nusantara',
      invoice_no: 'SUP-INV-8821',
      items: [
        { sku: 'BRG-001', name: 'Kopi Arabika Gayo 250g', qty: 20, price: 35000, subtotal: 700000 },
        { sku: 'BRG-005', name: 'Biji Kopi Robusta Temanggung 1kg', qty: 10, price: 80000, subtotal: 800000 }
      ],
      total: 1500000,
      payment_status: 'Lunas',
      notes: 'Restock biji kopi awal bulan',
      created_by: 'Dimas Prasetyo',
      created_at: '2026-11-01T09:00:00Z'
    },
    {
      id: 'PO-20261102-002',
      date: '2026-11-02',
      supplier: 'CV Indo Kemasan Sejahtera',
      invoice_no: 'IK-5542',
      items: [
        { sku: 'BRG-002', name: 'Susu UHT Full Cream 1L', qty: 15, price: 18000, subtotal: 270000 },
        { sku: 'BRG-003', name: 'Sirup Vanilla Premium 750ml', qty: 5, price: 65000, subtotal: 325000 }
      ],
      total: 595000,
      payment_status: 'Lunas',
      notes: 'Restock susu dan syrup',
      created_by: 'Siti Rahma',
      created_at: '2026-11-02T11:30:00Z'
    }
  ],
  sales: [
    {
      id: 'SLS-20261102-001',
      invoice_no: 'INV/20261102/0001',
      date: '2026-11-02',
      customer_id: 'CUST-001',
      customer_name: 'Budi Santoso',
      items: [
        { sku: 'BRG-001', name: 'Kopi Arabika Gayo 250g', qty: 2, price: 55000, hpp: 35000, subtotal: 110000 },
        { sku: 'BRG-002', name: 'Susu UHT Full Cream 1L', qty: 1, price: 26000, hpp: 18000, subtotal: 26000 }
      ],
      subtotal: 136000,
      discount: 6000,
      tax: 0,
      total: 130000,
      pay_amount: 150000,
      change: 20000,
      pay_method: 'Tunai',
      payment_status: 'Lunas',
      notes: 'Member Gold - diskon Rp 6.000',
      cashier: 'Siti Rahma',
      created_at: '2026-11-02T13:40:00Z'
    },
    {
      id: 'SLS-20261103-002',
      invoice_no: 'INV/20261103/0002',
      date: '2026-11-03',
      customer_id: 'CUST-002',
      customer_name: 'Kedai Kopi Senja (B2B)',
      items: [
        { sku: 'BRG-005', name: 'Biji Kopi Robusta Temanggung 1kg', qty: 5, price: 120000, hpp: 80000, subtotal: 600000 },
        { sku: 'BRG-003', name: 'Sirup Vanilla Premium 750ml', qty: 2, price: 95000, hpp: 65000, subtotal: 190000 }
      ],
      subtotal: 790000,
      discount: 40000,
      tax: 0,
      total: 750000,
      pay_amount: 250000,
      change: 0,
      pay_method: 'Tempo',
      payment_status: 'Tempo',
      notes: 'DP Rp 250.000, Sisa Piutang Rp 500.000 tempo 7 hari',
      cashier: 'Dimas Prasetyo',
      created_at: '2026-11-03T10:15:00Z'
    },
    {
      id: 'SLS-20261103-003',
      invoice_no: 'INV/20261103/0003',
      date: '2026-11-03',
      customer_id: 'CUST-003',
      customer_name: 'Anita Wijaya',
      items: [
        { sku: 'BRG-001', name: 'Kopi Arabika Gayo 250g', qty: 1, price: 55000, hpp: 35000, subtotal: 55000 },
        { sku: 'BRG-004', name: 'Paper Cup 12oz + Tutup', qty: 1, price: 32000, hpp: 22000, subtotal: 32000 }
      ],
      subtotal: 87000,
      discount: 0,
      tax: 0,
      total: 87000,
      pay_amount: 87000,
      change: 0,
      pay_method: 'QRIS',
      payment_status: 'Lunas',
      notes: 'Pembayaran via QRIS BCA',
      cashier: 'Siti Rahma',
      created_at: '2026-11-03T11:45:00Z'
    }
  ],
  stock_opname: [
    {
      id: 'SOP-20261031-001',
      date: '2026-10-31',
      sku: 'BRG-004',
      product_name: 'Paper Cup 12oz + Tutup',
      system_stock: 6,
      physical_stock: 4,
      diff: -2,
      diff_value: 44000,
      reason: 'Barang Rusak / Basah',
      notes: 'Kena tumpahan air saat hujan',
      user: 'Dimas Prasetyo',
      created_at: '2026-10-31T17:00:00Z'
    }
  ],
  stock_movements: [
    {
      id: 'MOV-001',
      date: '2026-11-01',
      sku: 'BRG-001',
      type: 'IN',
      qty: 20,
      ref_no: 'PO-20261101-001',
      notes: 'Pembelian Masuk',
      balance_after: 47
    },
    {
      id: 'MOV-002',
      date: '2026-11-02',
      sku: 'BRG-001',
      type: 'OUT',
      qty: 2,
      ref_no: 'INV/20261102/0001',
      notes: 'Penjualan ke Budi Santoso',
      balance_after: 45
    }
  ],
  expenses: [
    {
      id: 'EXP-20261101-001',
      date: '2026-11-01',
      category: 'Listrik & Air',
      description: 'Beli token listrik toko PLN 2200W',
      amount: 250000,
      user: 'Dimas Prasetyo',
      created_at: '2026-11-01T08:30:00Z'
    },
    {
      id: 'EXP-20261102-002',
      date: '2026-11-02',
      category: 'Operasional Toko',
      description: 'Isi ulang galon & perlengkapan bersih toko',
      amount: 85000,
      user: 'Siti Rahma',
      created_at: '2026-11-02T14:00:00Z'
    },
    {
      id: 'EXP-20261102-003',
      date: '2026-11-02',
      category: 'Gaji Karyawan',
      description: 'Uang makan & transport mingguan kasir',
      amount: 300000,
      user: 'Dimas Prasetyo',
      created_at: '2026-11-02T17:00:00Z'
    }
  ],
  customers: [
    {
      id: 'CUST-001',
      name: 'Budi Santoso',
      phone: '081298765432',
      email: 'budi.santoso@gmail.com',
      address: 'Jl. Merdeka No. 45, Kebayoran Baru, Jakarta Selatan',
      tier: 'Gold',
      total_spent: 1850000,
      total_orders: 8,
      outstanding_balance: 0,
      notes: 'Pecinta Kopi Arabika Gayo, rutin beli tiap awal minggu',
      created_at: '2026-10-05T10:00:00Z'
    },
    {
      id: 'CUST-002',
      name: 'Kedai Kopi Senja (B2B)',
      phone: '082155443322',
      email: 'kopisenja.bdg@gmail.com',
      address: 'Ruko Sunset Blok B3, Dago, Bandung',
      tier: 'VIP',
      total_spent: 7450000,
      total_orders: 14,
      outstanding_balance: 500000,
      notes: 'Customer grosir beans & sirup. Tempo 7 hari via invoice.',
      created_at: '2026-09-15T11:20:00Z'
    },
    {
      id: 'CUST-003',
      name: 'Anita Wijaya',
      phone: '087711223344',
      email: 'anita.wijaya@outlook.com',
      address: 'Jl. Dahlia Indah No. 12, Surabaya',
      tier: 'Silver',
      total_spent: 650000,
      total_orders: 4,
      outstanding_balance: 0,
      notes: 'Favorit: Sirup Vanilla & Paper Cup',
      created_at: '2026-10-18T14:15:00Z'
    },
    {
      id: 'CUST-004',
      name: 'Hendra Pratama',
      phone: '085233445566',
      email: 'hendra.p@yahoo.com',
      address: 'Jl. Pemuda No. 7, Semarang',
      tier: 'Regular',
      total_spent: 220000,
      total_orders: 2,
      outstanding_balance: 0,
      notes: 'Pelanggan baru retail',
      created_at: '2026-10-29T16:00:00Z'
    }
  ],
  accounts: [
    { code: '1001', name: 'Kas Tunai Toko', category: 'Aset Lancar', balance: 4250000 },
    { code: '1002', name: 'Bank BCA Operasional', category: 'Aset Lancar', balance: 28500000 },
    { code: '1003', name: 'Bank Mandiri Usaha', category: 'Aset Lancar', balance: 15200000 },
    { code: '1004', name: 'Piutang Usaha Pelanggan', category: 'Aset Lancar', balance: 500000 },
    { code: '1005', name: 'Peralatan & Mesin Kopi', category: 'Aset Tetap', balance: 24000000 },
    { code: '2001', name: 'Hutang Usaha Supplier', category: 'Kewajiban', balance: 0 },
    { code: '3001', name: 'Modal Awal Pemilik', category: 'Ekuitas', balance: 65000000 }
  ],
  settings: {
    company_name: 'Dimzz Coffee & Roastery',
    company_address: 'Jl. Gatot Subroto No. 88, Kav. 4, Jakarta Selatan',
    company_phone: '0812-3456-7890',
    company_email: 'halo@dimzzerp.com',
    invoice_footer: 'Terima kasih atas kunjungan & bisnis Anda bersama DimzzERP! Barang yang dibeli tidak dapat ditukar kecuali perjanjian khusus.',
    currency: 'IDR',
    tax_rate: 0,
    google_sheets_url: '',
    google_sheets_connected: false,
    last_sync: null
  }
};

class DimzzDatabase {
  constructor() {
    this.listeners = [];
    this.data = this.load();
  }

  load() {
    try {
      const stored = localStorage.getItem(DB_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Otomatis upgrade katalog ke 12 produk bergaya crypto card jika masih versi lama & belum terhubung Google Sheets
        const isSheetsConnected = !!(parsed.settings && parsed.settings.google_sheets_connected);
        if (!isSheetsConnected && (!parsed.products || parsed.products.length < 12 || !parsed.products[0].card_color)) {
          parsed.products = JSON.parse(JSON.stringify(SAMPLE_DATABASE.products));
          this.save(parsed);
        }
        return parsed;
      }
    } catch (e) {
      console.warn('Gagal membaca localStorage, menginisialisasi sample DB', e);
    }
    this.save(SAMPLE_DATABASE);
    return JSON.parse(JSON.stringify(SAMPLE_DATABASE));
  }

  save(dataToSave = this.data) {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(dataToSave));
      this.data = dataToSave;
      this.notify();
    } catch (e) {
      console.error('Gagal menyimpan ke localStorage', e);
    }
  }

  notify() {
    this.listeners.forEach(cb => {
      try { cb(this.data); } catch (e) { console.error('DB listener error', e); }
    });
  }

  subscribe(cb) {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter(l => l !== cb);
    };
  }

  resetToSample() {
    // Pertahankan konfigurasi koneksi Google Sheets agar tidak ikut terputus saat reset data sample
    const prevSettings = this.getSettings();
    const freshData = JSON.parse(JSON.stringify(SAMPLE_DATABASE));
    if (prevSettings && prevSettings.google_sheets_url) {
      freshData.settings.google_sheets_url = prevSettings.google_sheets_url;
      freshData.settings.google_sheets_connected = !!prevSettings.google_sheets_connected;
      freshData.settings.last_sync = prevSettings.last_sync || null;
    }
    this.data = freshData;
    this.save();
    return this.data;
  }

  get(collection) {
    return this.data[collection] || [];
  }

  getSettings() {
    return this.data.settings || SAMPLE_DATABASE.settings;
  }

  updateSettings(newSettings) {
    this.data.settings = { ...this.data.settings, ...newSettings };
    this.save();
    return this.data.settings;
  }

  findById(collection, id, key = 'id') {
    const list = this.get(collection);
    return list.find(item => item[key] === id);
  }

  insert(collection, item) {
    if (!this.data[collection]) this.data[collection] = [];
    this.data[collection].unshift(item);
    this.save();
    return item;
  }

  update(collection, id, updates, key = 'id') {
    if (!this.data[collection]) return null;
    const index = this.data[collection].findIndex(item => item[key] === id);
    if (index !== -1) {
      this.data[collection][index] = { ...this.data[collection][index], ...updates };
      this.save();
      return this.data[collection][index];
    }
    return null;
  }

  delete(collection, id, key = 'id') {
    if (!this.data[collection]) return false;
    this.data[collection] = this.data[collection].filter(item => item[key] !== id);
    this.save();
    return true;
  }

  // --- HPP & METODE RATA-RATA TERTIMBANG (WEIGHTED AVERAGE) ---
  calculateWeightedHPP(currentStock, currentHPP, incomingQty, incomingPrice) {
    currentStock = Number(currentStock) || 0;
    currentHPP = Number(currentHPP) || 0;
    incomingQty = Number(incomingQty) || 0;
    incomingPrice = Number(incomingPrice) || 0;

    const totalQty = currentStock + incomingQty;
    if (totalQty <= 0) return incomingPrice;

    const totalValue = (currentStock * currentHPP) + (incomingQty * incomingPrice);
    return Math.round(totalValue / totalQty);
  }

  // --- MUTASI STOK / KARTU STOK ---
  recordStockMovement(sku, type, qty, refNo, notes) {
    const product = this.findById('products', sku, 'sku');
    const balanceAfter = product ? product.stock : 0;
    const movement = {
      id: 'MOV-' + Date.now(),
      date: new Date().toISOString().split('T')[0],
      sku,
      type, // 'IN' | 'OUT' | 'ADJUST'
      qty: Number(qty),
      ref_no: refNo,
      notes,
      balance_after: balanceAfter,
      created_at: new Date().toISOString()
    };
    if (!this.data.stock_movements) this.data.stock_movements = [];
    this.data.stock_movements.unshift(movement);
    this.save();
    return movement;
  }

  // Export JSON Backup
  exportJSON() {
    return JSON.stringify(this.data, null, 2);
  }

  // Import JSON Backup
  importJSON(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed.products && parsed.users) {
        // Pertahankan koneksi permanen Google Sheets saat ini jika sudah aktif
        const prevSettings = this.getSettings();
        if (!parsed.settings) parsed.settings = JSON.parse(JSON.stringify(SAMPLE_DATABASE.settings));
        if (prevSettings && prevSettings.google_sheets_connected && prevSettings.google_sheets_url) {
          parsed.settings.google_sheets_url = prevSettings.google_sheets_url;
          parsed.settings.google_sheets_connected = true;
          parsed.settings.last_sync = prevSettings.last_sync || parsed.settings.last_sync || null;
        }
        this.data = parsed;
        this.save();
        return { success: true };
      }
      return { success: false, message: 'Format data JSON tidak valid untuk DimzzERP' };
    } catch (e) {
      return { success: false, message: 'Gagal parse JSON: ' + e.message };
    }
  }
}

// Global instance
window.DimzzDB = new DimzzDatabase();
