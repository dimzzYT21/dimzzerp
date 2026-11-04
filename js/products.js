/**
 * DimzzERP - Products, Stock & Stock Opname Management
 */

function formatRupiah(amount) {
  const num = Number(amount) || 0;
  return 'Rp ' + num.toLocaleString('id-ID');
}

class ProductManager {
  constructor() {
    this.searchQuery = '';
    this.selectedCategory = 'ALL';
    this.lowStockOnly = false;
  }

  getProducts() {
    let list = window.DimzzDB.get('products');
    if (this.selectedCategory !== 'ALL') {
      list = list.filter(p => p.category === this.selectedCategory);
    }
    if (this.lowStockOnly) {
      list = list.filter(p => Number(p.stock) <= Number(p.min_stock));
    }
    if (this.searchQuery) {
      const q = this.searchQuery.toLowerCase();
      list = list.filter(p => 
        p.name.toLowerCase().includes(q) || 
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
      );
    }
    return list;
  }

  getCategories() {
    const prods = window.DimzzDB.get('products');
    const set = new Set();
    prods.forEach(p => { if (p.category) set.add(p.category); });
    return Array.from(set);
  }

  getLowStockCount() {
    const prods = window.DimzzDB.get('products');
    return prods.filter(p => Number(p.stock) <= Number(p.min_stock)).length;
  }

  saveProduct(prodData) {
    const isEdit = !!prodData.isEdit;
    const cleanSku = String(prodData.sku).trim().toUpperCase();
    const cleanData = {
      sku: cleanSku,
      name: String(prodData.name).trim(),
      category: prodData.category || 'Umum',
      unit: prodData.unit || 'Pcs',
      stock: Number(prodData.stock) || 0,
      min_stock: Number(prodData.min_stock) || 0,
      buy_price: Number(prodData.buy_price) || 0,
      hpp: Number(prodData.hpp) || Number(prodData.buy_price) || 0,
      sell_price: Number(prodData.sell_price) || 0,
      barcode: prodData.barcode || '',
      image_url: prodData.image_url || `https://lh3.googleusercontent.com/d/product_${cleanSku.toLowerCase()}`,
      fallback_image: prodData.fallback_image || 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=300&auto=format&fit=crop&q=80',
      card_color: prodData.card_color || 'crypto-card-1',
      tag: prodData.tag || 'Menu Pilihan',
      desc: prodData.desc || '',
      updated_at: new Date().toISOString()
    };

    if (isEdit) {
      window.DimzzDB.update('products', cleanData.sku, cleanData, 'sku');
    } else {
      const existing = window.DimzzDB.findById('products', cleanData.sku, 'sku');
      if (existing) {
        throw new Error(`SKU ${cleanData.sku} sudah ada di database!`);
      }
      window.DimzzDB.insert('products', cleanData);
      window.DimzzDB.recordStockMovement(cleanData.sku, 'IN', cleanData.stock, 'INIT', 'Stok Awal Produk');
    }

    // Try cloud sync in background if connected
    if (window.SheetsSync && window.DimzzDB.getSettings().google_sheets_connected) {
      window.SheetsSync.saveProduct(cleanData).catch(console.warn);
    }

    return cleanData;
  }

  deleteProduct(sku) {
    if (!window.DimzzAuth.isOwner()) {
      throw new Error('Hanya Owner yang memiliki hak menghapus data barang!');
    }
    return window.DimzzDB.delete('products', sku, 'sku');
  }

  // --- STOK OPNAME ---
  submitStockOpname(sku, physicalCount, reason, notes) {
    const product = window.DimzzDB.findById('products', sku, 'sku');
    if (!product) throw new Error('Produk tidak ditemukan!');

    const systemStock = Number(product.stock);
    const physicalStock = Number(physicalCount);
    const diff = physicalStock - systemStock;
    const diffValue = Math.abs(diff) * (Number(product.hpp) || Number(product.buy_price));
    const currentUser = window.DimzzAuth.getUser();
    const userName = currentUser ? currentUser.name : 'Petugas Toko';

    const opnameRecord = {
      id: 'SOP-' + new Date().toISOString().replace(/\D/g, '').slice(0, 14),
      date: new Date().toISOString().split('T')[0],
      sku: product.sku,
      product_name: product.name,
      system_stock: systemStock,
      physical_stock: physicalStock,
      diff: diff,
      diff_value: diffValue,
      reason: reason || 'Koreksi Stok Fisik',
      notes: notes || '',
      user: userName,
      created_at: new Date().toISOString()
    };

    // 1. Simpan history opname
    window.DimzzDB.insert('stock_opname', opnameRecord);

    // 2. Update stok barang
    window.DimzzDB.update('products', product.sku, {
      stock: physicalStock,
      updated_at: new Date().toISOString()
    }, 'sku');

    // 3. Catat di Kartu Stok
    window.DimzzDB.recordStockMovement(
      product.sku,
      'ADJUST',
      diff,
      opnameRecord.id,
      `Stok Opname: ${reason} (Selisih: ${diff})`
    );

    // 4. Jika stok fisik minus (hilang/rusak), catat ke Laporan Laba Rugi sebagai Beban Penyesuaian Persediaan
    if (diff < 0) {
      const expenseItem = {
        id: 'EXP-ADJ-' + Date.now(),
        date: opnameRecord.date,
        category: 'Selisih Stok Opname',
        description: `Kerugian Stok ${product.name} (${Math.abs(diff)} ${product.unit}) - ${reason}`,
        amount: diffValue,
        user: userName,
        created_at: new Date().toISOString()
      };
      window.DimzzDB.insert('expenses', expenseItem);
    }

    // Cloud sync in background
    if (window.SheetsSync && window.DimzzDB.getSettings().google_sheets_connected) {
      window.SheetsSync.saveStockOpname(opnameRecord).catch(console.warn);
      window.SheetsSync.saveProduct(product).catch(console.warn);
    }

    return opnameRecord;
  }
}

window.ProductManager = new ProductManager();
