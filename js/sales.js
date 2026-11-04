/**
 * DimzzERP - Sales, POS & Invoicing Management
 */

class SalesManager {
  constructor() {
    this.cart = [];
    this.selectedCustomer = null;
    this.discount = 0;
    this.taxPercent = 0;
  }

  getSales() {
    return window.DimzzDB.get('sales');
  }

  generateInvoiceNumber() {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const salesToday = this.getSales().filter(s => s.invoice_no && s.invoice_no.includes(today));
    const nextSeq = String(salesToday.length + 1).padStart(4, '0');
    return `INV/${today}/${nextSeq}`;
  }

  // --- CART MANAGEMENT ---
  addToCart(sku, qty = 1) {
    const product = window.DimzzDB.findById('products', sku, 'sku');
    if (!product) throw new Error('Produk tidak ditemukan!');

    const existingIndex = this.cart.findIndex(i => i.sku === sku);
    const currentQtyInCart = existingIndex !== -1 ? this.cart[existingIndex].qty : 0;
    const requestedQty = currentQtyInCart + Number(qty);

    if (requestedQty > Number(product.stock)) {
      throw new Error(`Stok tidak mencukupi! Sisa stok ${product.name} hanya ${product.stock} ${product.unit}.`);
    }

    if (existingIndex !== -1) {
      this.cart[existingIndex].qty = requestedQty;
      this.cart[existingIndex].subtotal = this.cart[existingIndex].qty * this.cart[existingIndex].price;
    } else {
      this.cart.push({
        sku: product.sku,
        name: product.name,
        unit: product.unit,
        price: Number(product.sell_price),
        hpp: Number(product.hpp) || Number(product.buy_price) || 0,
        qty: Number(qty),
        subtotal: Number(qty) * Number(product.sell_price)
      });
    }

    return this.cart;
  }

  updateCartQty(sku, newQty) {
    newQty = Number(newQty);
    if (newQty <= 0) {
      this.removeFromCart(sku);
      return this.cart;
    }

    const product = window.DimzzDB.findById('products', sku, 'sku');
    if (product && newQty > Number(product.stock)) {
      throw new Error(`Stok ${product.name} hanya tersisa ${product.stock} ${product.unit}!`);
    }

    const item = this.cart.find(i => i.sku === sku);
    if (item) {
      item.qty = newQty;
      item.subtotal = item.qty * item.price;
    }
    return this.cart;
  }

  removeFromCart(sku) {
    this.cart = this.cart.filter(i => i.sku !== sku);
    return this.cart;
  }

  clearCart() {
    this.cart = [];
    this.discount = 0;
    this.taxPercent = 0;
    this.selectedCustomer = null;
  }

  getCartSummary() {
    const subtotal = this.cart.reduce((acc, i) => acc + i.subtotal, 0);
    const discountVal = Number(this.discount) || 0;
    const afterDiscount = Math.max(0, subtotal - discountVal);
    const taxVal = Math.round(afterDiscount * (Number(this.taxPercent) / 100));
    const grandTotal = afterDiscount + taxVal;

    return {
      subtotal,
      discount: discountVal,
      tax: taxVal,
      taxPercent: this.taxPercent,
      grandTotal,
      itemCount: this.cart.reduce((acc, i) => acc + i.qty, 0)
    };
  }

  // --- CHECKOUT / PROCESS SALE ---
  processSale(paymentData) {
    if (this.cart.length === 0) {
      throw new Error('Keranjang belanja kosong!');
    }

    const summary = this.getCartSummary();
    const payAmount = Number(paymentData.payAmount) || summary.grandTotal;
    const payMethod = paymentData.payMethod || 'Tunai';
    const isTempo = payMethod === 'Tempo';

    if (!isTempo && payAmount < summary.grandTotal) {
      throw new Error(`Uang dibayarkan (${formatRupiah(payAmount)}) kurang dari total belanja (${formatRupiah(summary.grandTotal)})!`);
    }

    const change = isTempo ? 0 : Math.max(0, payAmount - summary.grandTotal);
    const invoiceNo = this.generateInvoiceNumber();
    const currentUser = window.DimzzAuth.getUser();
    const cashierName = currentUser ? currentUser.name : 'Kasir DimzzERP';

    const customer = paymentData.customer || this.selectedCustomer || {
      id: 'CUST-UMUM',
      name: 'Pelanggan Umum',
      phone: '-'
    };

    const saleRecord = {
      id: 'SLS-' + Date.now(),
      invoice_no: invoiceNo,
      date: new Date().toISOString().split('T')[0],
      customer_id: customer.id || 'CUST-UMUM',
      customer_name: customer.name || 'Pelanggan Umum',
      customer_phone: customer.phone || '',
      items: JSON.parse(JSON.stringify(this.cart)),
      subtotal: summary.subtotal,
      discount: summary.discount,
      tax: summary.tax,
      total: summary.grandTotal,
      pay_amount: payAmount,
      change: change,
      pay_method: payMethod,
      payment_status: isTempo ? 'Tempo' : 'Lunas',
      notes: paymentData.notes || '',
      cashier: cashierName,
      created_at: new Date().toISOString()
    };

    // 1. Simpan Transaksi Penjualan
    window.DimzzDB.insert('sales', saleRecord);

    // 2. Potong Stok Barang & Catat Mutasi
    this.cart.forEach(item => {
      const prod = window.DimzzDB.findById('products', item.sku, 'sku');
      if (prod) {
        const newStock = Math.max(0, Number(prod.stock) - item.qty);
        window.DimzzDB.update('products', prod.sku, {
          stock: newStock,
          updated_at: new Date().toISOString()
        }, 'sku');

        window.DimzzDB.recordStockMovement(
          prod.sku,
          'OUT',
          item.qty,
          invoiceNo,
          `Penjualan ke ${saleRecord.customer_name}`
        );
      }
    });

    // 3. Update Data Pelanggan CRM (Total Spent, Total Orders, Piutang)
    if (customer.id && customer.id !== 'CUST-UMUM') {
      const custObj = window.DimzzDB.findById('customers', customer.id, 'id');
      if (custObj) {
        const newSpent = (Number(custObj.total_spent) || 0) + summary.grandTotal;
        const newOrders = (Number(custObj.total_orders) || 0) + 1;
        let newOutstanding = Number(custObj.outstanding_balance) || 0;
        if (isTempo) {
          newOutstanding += summary.grandTotal;
        }

        // Auto-upgrade Tier
        let tier = custObj.tier;
        if (newSpent >= 5000000) tier = 'VIP';
        else if (newSpent >= 2000000) tier = 'Gold';
        else if (newSpent >= 500000) tier = 'Silver';

        window.DimzzDB.update('customers', customer.id, {
          total_spent: newSpent,
          total_orders: newOrders,
          outstanding_balance: newOutstanding,
          tier: tier
        }, 'id');
      }
    }

    // 4. Update Akun Keuangan (Kas / Bank / Piutang)
    if (isTempo) {
      const piutangAcc = window.DimzzDB.findById('accounts', '1004', 'code');
      if (piutangAcc) {
        window.DimzzDB.update('accounts', '1004', {
          balance: (Number(piutangAcc.balance) || 0) + summary.grandTotal,
          updated_at: new Date().toISOString()
        }, 'code');
      }
    } else {
      let accCode = '1001'; // Default Kas Tunai
      if (payMethod.includes('BCA')) accCode = '1002';
      else if (payMethod.includes('Mandiri')) accCode = '1003';
      else if (payMethod === 'QRIS') accCode = '1002';

      const cashAcc = window.DimzzDB.findById('accounts', accCode, 'code') || window.DimzzDB.findById('accounts', '1001', 'code');
      if (cashAcc) {
        window.DimzzDB.update('accounts', cashAcc.code, {
          balance: (Number(cashAcc.balance) || 0) + summary.grandTotal,
          updated_at: new Date().toISOString()
        }, 'code');
      }
    }

    // 5. Cloud Sync in Background
    if (window.SheetsSync && window.DimzzDB.getSettings().google_sheets_connected) {
      window.SheetsSync.saveSale(saleRecord).catch(console.warn);
    }

    // Reset Cart
    this.clearCart();

    return saleRecord;
  }

  // Quick Sale (dari Dashboard widget Quick Trade)
  quickSale(sku, qty, payMethod = 'Tunai') {
    const prod = window.DimzzDB.findById('products', sku, 'sku');
    if (!prod) throw new Error('Produk tidak ditemukan!');
    
    this.clearCart();
    this.addToCart(sku, qty);
    const summary = this.getCartSummary();
    
    return this.processSale({
      payAmount: summary.grandTotal,
      payMethod: payMethod,
      customer: { id: 'CUST-UMUM', name: 'Pelanggan Walk-In', phone: '-' },
      notes: 'Transaksi Cepat Dashboard'
    });
  }
}

window.SalesManager = new SalesManager();
