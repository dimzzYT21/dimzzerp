/**
 * DimzzERP Module: Kasir & Penjualan (POS)
 * Folder: modules/pos/
 */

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
    const updatedProducts = [];
    this.cart.forEach(item => {
      const prod = window.DimzzDB.findById('products', item.sku, 'sku');
      if (prod) {
        const newStock = Math.max(0, Number(prod.stock) - item.qty);
        const updated = window.DimzzDB.update('products', prod.sku, {
          stock: newStock,
          updated_at: new Date().toISOString()
        }, 'sku');
        if (updated) updatedProducts.push(updated);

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
    if (window.SheetsSync && window.SheetsSync.isConnected()) {
      window.SheetsSync.saveSale(saleRecord).catch(console.warn);
      updatedProducts.forEach(p => {
        window.SheetsSync.saveProduct(p).catch(console.warn);
      });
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

window.DimzzApp.registerModule('pos', class {
  renderPOS() {
    this.renderPOSProducts('');
    this.renderPOSCart();
    this.populatePOSCustomerDropdown();
  }

  renderPOSProducts(filterQuery = '') {
    const container = document.getElementById('pos-product-grid');
    if (!container) return;

    let products = window.DimzzDB.get('products');
    if (filterQuery) {
      const q = filterQuery.toLowerCase();
      products = products.filter(p => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
    }

    container.innerHTML = products.map(p => {
      const isOut = Number(p.stock) <= 0;
      return `
        <div onclick="${isOut ? '' : `window.DimzzApp.addToPOSCart('${p.sku}')`}" 
             class="p-4 dimzz-card cursor-pointer border border-gray-100 hover:border-blue-300 transition relative flex flex-col justify-between ${isOut ? 'opacity-50 pointer-events-none' : ''}">
          <div>
            <div class="flex justify-between items-start mb-2">
              <span class="text-xs font-mono font-bold text-gray-400">${p.sku}</span>
              <span class="text-xs px-2 py-0.5 rounded-full ${Number(p.stock) <= Number(p.min_stock) ? 'bg-amber-100 text-amber-700 font-bold' : 'bg-gray-100 text-gray-600'}">
                Stok: ${p.stock} ${p.unit}
              </span>
            </div>
            <h4 class="font-bold text-gray-800 dark:text-gray-100 text-sm mb-1">${p.name}</h4>
            <div class="text-xs text-gray-500 mb-3">${p.category}</div>
          </div>
          <div class="flex justify-between items-center pt-2 border-t border-gray-100">
            <span class="text-blue-600 font-black text-sm font-mono">${formatRupiah(p.sell_price)}</span>
            <button class="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white flex items-center justify-center transition">
              <i class="fa-solid fa-plus text-xs"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  addToPOSCart(sku) {
    try {
      window.SalesManager.addToCart(sku, 1);
      this.renderPOSCart();
    } catch (e) {
      alert(e.message);
    }
  }

  renderPOSCart() {
    const container = document.getElementById('pos-cart-items');
    const summary = window.SalesManager.getCartSummary();

    const subtotalEl = document.getElementById('pos-cart-subtotal');
    const grandTotalEl = document.getElementById('pos-cart-grandtotal');

    if (subtotalEl) subtotalEl.textContent = formatRupiah(summary.subtotal);
    if (grandTotalEl) grandTotalEl.textContent = formatRupiah(summary.grandTotal);

    if (!container) return;

    if (window.SalesManager.cart.length === 0) {
      container.innerHTML = `
        <div class="text-center py-12 text-gray-400">
          <i class="fa-solid fa-basket-shopping text-3xl mb-2 text-gray-300"></i>
          <p class="text-xs">Keranjang masih kosong</p>
          <p class="text-[11px] text-gray-400">Pilih produk di sebelah kiri untuk menambah item</p>
        </div>
      `;
      return;
    }

    container.innerHTML = window.SalesManager.cart.map(item => `
      <div class="flex items-center justify-between py-2.5 border-b border-gray-100 dark:border-gray-800">
        <div class="flex-1 pr-2">
          <div class="text-xs font-bold text-gray-800 dark:text-gray-100">${item.name}</div>
          <div class="text-[11px] text-gray-400 font-mono">${formatRupiah(item.price)} x ${item.qty}</div>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="window.DimzzApp.changeCartQty('${item.sku}', ${item.qty - 1})" class="w-6 h-6 rounded bg-gray-100 text-gray-600 hover:bg-gray-200 text-xs">-</button>
          <span class="text-xs font-bold font-mono w-5 text-center">${item.qty}</span>
          <button onclick="window.DimzzApp.changeCartQty('${item.sku}', ${item.qty + 1})" class="w-6 h-6 rounded bg-gray-100 text-gray-600 hover:bg-gray-200 text-xs">+</button>
          <span class="text-xs font-bold text-gray-900 dark:text-white font-mono w-20 text-right">${formatRupiah(item.subtotal)}</span>
          <button onclick="window.SalesManager.removeFromCart('${item.sku}'); window.DimzzApp.renderPOSCart();" class="text-red-400 hover:text-red-600 text-xs ml-1">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </div>
    `).join('');
  }

  changeCartQty(sku, newQty) {
    try {
      window.SalesManager.updateCartQty(sku, newQty);
      this.renderPOSCart();
    } catch (e) {
      alert(e.message);
    }
  }

  populatePOSCustomerDropdown() {
    const select = document.getElementById('pos-customer-select');
    if (!select) return;

    const customers = window.DimzzDB.get('customers');
    select.innerHTML = `
      <option value="CUST-UMUM">Pelanggan Umum (Walk-In)</option>
      ${customers.map(c => `
        <option value="${c.id}">${c.name} (${c.tier} - Telp: ${c.phone})</option>
      `).join('')}
    `;
  }

  openPOSCheckoutModal() {
    const summary = window.SalesManager.getCartSummary();
    if (summary.grandTotal <= 0) {
      alert('Pilih minimal 1 produk terlebih dahulu!');
      return;
    }

    const modal = document.getElementById('modal-pos-checkout');
    const totalEl = document.getElementById('checkout-modal-total');
    const cashInput = document.getElementById('checkout-cash-amount');

    if (totalEl) totalEl.textContent = formatRupiah(summary.grandTotal);
    if (cashInput) cashInput.value = summary.grandTotal;

    this.updatePOSChange();

    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  updatePOSChange() {
    const summary = window.SalesManager.getCartSummary();
    const cashInput = document.getElementById('checkout-cash-amount');
    const changeEl = document.getElementById('checkout-change-amount');
    const methodSelect = document.getElementById('checkout-payment-method');

    if (!cashInput || !changeEl) return;

    const method = methodSelect ? methodSelect.value : 'Tunai';
    if (method === 'Tempo') {
      changeEl.textContent = 'Rp 0 (Status: Piutang)';
      return;
    }

    const paid = Number(cashInput.value) || 0;
    const diff = paid - summary.grandTotal;
    if (diff >= 0) {
      changeEl.textContent = formatRupiah(diff);
      changeEl.className = 'text-base font-bold text-emerald-600 font-mono';
    } else {
      changeEl.textContent = 'Kurang: ' + formatRupiah(Math.abs(diff));
      changeEl.className = 'text-base font-bold text-red-500 font-mono';
    }
  }

  submitPOSPayment() {
    const summary = window.SalesManager.getCartSummary();
    const custSelect = document.getElementById('pos-customer-select');
    const methodSelect = document.getElementById('checkout-payment-method');
    const cashInput = document.getElementById('checkout-cash-amount');
    const notesInput = document.getElementById('checkout-notes');

    const customerId = custSelect ? custSelect.value : 'CUST-UMUM';
    const payMethod = methodSelect ? methodSelect.value : 'Tunai';
    const payAmount = Number(cashInput.value) || summary.grandTotal;
    const notes = notesInput ? notesInput.value : '';

    let customer = { id: 'CUST-UMUM', name: 'Pelanggan Umum', phone: '-' };
    if (customerId !== 'CUST-UMUM') {
      const found = window.DimzzDB.findById('customers', customerId, 'id');
      if (found) customer = found;
    }

    try {
      const sale = window.SalesManager.processSale({
        customer,
        payMethod,
        payAmount,
        notes
      });

      // Close checkout modal
      const modal = document.getElementById('modal-pos-checkout');
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }

      this.renderPOSCart();
      if (window.DimzzPopup) {
        window.DimzzPopup.show({
          type: 'success',
          title: 'Transaksi Berhasil!',
          message: `Faktur: ${sale.invoice_no}\nTotal: ${formatRupiah(sale.total)}`,
          confirmText: '<i class="fa-solid fa-receipt text-[11px]"></i> Lihat Struk / Faktur',
          cancelText: 'Tutup',
          onConfirm: () => window.InvoicePrinter.showInvoiceModal(sale)
        });
      } else {
        window.InvoicePrinter.showInvoiceModal(sale);
      }

    } catch (e) {
      alert(e.message);
    }
  }
});
