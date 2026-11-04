/**
 * DimzzERP - Purchases (Pembelian & Restock) Management
 * Otomatis menghitung ulang HPP dengan Weighted Average & menambah stok
 */

class PurchaseManager {
  constructor() {
    this.cart = [];
  }

  getPurchases() {
    return window.DimzzDB.get('purchases');
  }

  generatePOId() {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `PO-${today}-${rand}`;
  }

  createPurchase(data) {
    if (!data.items || data.items.length === 0) {
      throw new Error('Daftar barang pembelian tidak boleh kosong!');
    }

    const currentUser = window.DimzzAuth.getUser();
    const poId = data.id || this.generatePOId();
    const date = data.date || new Date().toISOString().split('T')[0];

    let grandTotal = 0;
    const processedItems = data.items.map(item => {
      const qty = Number(item.qty) || 1;
      const price = Number(item.price) || 0;
      const subtotal = qty * price;
      grandTotal += subtotal;
      return {
        sku: item.sku,
        name: item.name,
        qty: qty,
        price: price,
        subtotal: subtotal
      };
    });

    const purchaseRecord = {
      id: poId,
      date: date,
      supplier: String(data.supplier).trim() || 'Supplier Umum',
      invoice_no: String(data.invoice_no).trim() || ('SUP-' + Date.now().toString().slice(-6)),
      items: processedItems,
      total: grandTotal,
      payment_status: data.payment_status || 'Lunas', // 'Lunas' | 'Tempo'
      notes: data.notes || '',
      created_by: currentUser ? currentUser.name : 'Staff DimzzERP',
      created_at: new Date().toISOString()
    };

    // 1. Simpan Pembelian ke DB
    window.DimzzDB.insert('purchases', purchaseRecord);

    // 2. Loop setiap item: Update Stok, Hitung HPP Baru, Catat Mutasi
    processedItems.forEach(item => {
      const prod = window.DimzzDB.findById('products', item.sku, 'sku');
      if (prod) {
        const oldStock = Number(prod.stock) || 0;
        const oldHPP = Number(prod.hpp) || Number(prod.buy_price) || 0;
        const newStock = oldStock + item.qty;

        // Hitung Weighted Average HPP
        const newHPP = window.DimzzDB.calculateWeightedHPP(oldStock, oldHPP, item.qty, item.price);

        // Update produk
        window.DimzzDB.update('products', prod.sku, {
          stock: newStock,
          buy_price: item.price,
          hpp: newHPP,
          updated_at: new Date().toISOString()
        }, 'sku');

        // Catat mutasi stok masuk
        window.DimzzDB.recordStockMovement(
          prod.sku,
          'IN',
          item.qty,
          poId,
          `Pembelian dari ${purchaseRecord.supplier} (${formatRupiah(item.price)})`
        );
      }
    });

    // 3. Akuntansi Keuangan: Update Kas / Hutang
    if (purchaseRecord.payment_status === 'Tempo') {
      // Tambah Hutang Supplier
      const hutangAcc = window.DimzzDB.findById('accounts', '2001', 'code');
      if (hutangAcc) {
        window.DimzzDB.update('accounts', '2001', {
          balance: (Number(hutangAcc.balance) || 0) + grandTotal,
          updated_at: new Date().toISOString()
        }, 'code');
      }
    } else {
      // Kurangi Kas/Bank Toko
      const kasAcc = window.DimzzDB.findById('accounts', '1001', 'code');
      if (kasAcc) {
        window.DimzzDB.update('accounts', '1001', {
          balance: Math.max(0, (Number(kasAcc.balance) || 0) - grandTotal),
          updated_at: new Date().toISOString()
        }, 'code');
      }
    }

    // Background sync Google Sheets
    if (window.SheetsSync && window.DimzzDB.getSettings().google_sheets_connected) {
      window.SheetsSync.savePurchase(purchaseRecord).catch(console.warn);
    }

    return purchaseRecord;
  }
}

window.PurchaseManager = new PurchaseManager();
