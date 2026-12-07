/**
 * DimzzERP Module: Landing Page & Katalog Konsumen
 * Folder: modules/landing/
 */

window.DimzzApp.registerModule('landing', class {
  renderLanding() {
    const container = document.getElementById('landing-cards-grid');
    if (!container) return;

    let products = window.DimzzDB.get('products');

    // Filter kategori pilihan
    if (this.landingCategoryFilter && this.landingCategoryFilter !== 'ALL') {
      products = products.filter(p => p.category === this.landingCategoryFilter);
    }

    // Filter pencarian
    if (this.landingSearchQuery) {
      const q = this.landingSearchQuery.toLowerCase();
      products = products.filter(p => 
        p.name.toLowerCase().includes(q) || 
        (p.category && p.category.toLowerCase().includes(q)) ||
        (p.desc && p.desc.toLowerCase().includes(q))
      );
    }

    if (products.length === 0) {
      container.innerHTML = `
        <div class="col-span-full py-16 text-center text-gray-400">
          <i class="fa-solid fa-mug-hot text-4xl mb-3 text-gray-300"></i>
          <p class="text-sm font-semibold">Tidak ada menu yang sesuai dengan filter.</p>
          <button onclick="window.DimzzApp.filterLandingCategory('ALL')" class="mt-3 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold shadow">
            Tampilkan Semua Menu
          </button>
        </div>
      `;
      return;
    }

    // Jagged Mountain Silhouette Wavechart SVG Path persis seperti di gambar dashboard crypto Qkit/Qash
    const mountainWaveSvg = `
      <svg class="crypto-wave-silhouette" viewBox="0 0 500 120" preserveAspectRatio="none">
        <path d="M0,120 L0,75 C25,72 50,85 75,68 C100,50 125,78 150,60 C175,42 200,65 225,48 C250,30 275,55 300,38 C325,20 350,45 375,25 C400,12 425,32 450,18 C475,5 500,22 500,120 Z" fill="rgba(255,255,255,0.18)"></path>
        <path d="M0,120 L0,90 C30,86 60,98 90,82 C120,65 150,92 180,75 C210,58 240,80 270,62 C300,45 330,68 360,50 C390,32 420,52 450,38 C475,28 500,42 500,120 Z" fill="rgba(255,255,255,0.24)"></path>
      </svg>
    `;

    container.innerHTML = products.map((p, index) => {
      const cardColorClass = p.card_color || `crypto-card-${(index % 12) + 1}`;
      // Penggunaan URL foto Google CDN lh3 sesuai permintaan user
      const imgUrl = p.image_url || `https://lh3.googleusercontent.com/d/product_${p.sku}`;
      const fallbackImg = p.fallback_image || 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=300&auto=format&fit=crop&q=80';
      const inCart = this.consumerCart.find(item => item.sku === p.sku);
      const cartQtyBadge = inCart ? `<span class="px-2 py-0.5 rounded-full bg-white text-blue-800 text-[10px] font-black shadow">${inCart.qty} di keranjang</span>` : '';

      return `
        <div onclick="window.DimzzApp.addToConsumerCart('${p.sku}')" class="crypto-card-base ${cardColorClass} group">
          
          <!-- Content Layer -->
          <div class="crypto-content-layer">
            
            <!-- Top Product Info -->
            <div>
              <div class="flex items-center gap-3 sm:gap-3.5">
                <!-- Thumbnail foto produk lh3 dengan ukuran responsif otomatis (HP/Tablet/Desktop) -->
                <div class="product-thumb-box w-11 h-11 sm:w-12 sm:h-12 md:w-14 md:h-14 rounded-xl md:rounded-2xl bg-white/20 p-1 backdrop-blur-md border border-white/30 flex items-center justify-center shrink-0 shadow-md overflow-hidden group-hover:scale-105 transition-transform duration-300">
                  <img src="${imgUrl}" 
                       onerror="this.onerror=null; this.src='${fallbackImg}';" 
                       alt="${p.name}" 
                       class="w-full h-full object-cover rounded-lg md:rounded-xl">
                </div>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/25 text-white backdrop-blur-sm shadow-sm">${p.tag || p.category}</span>
                    ${cartQtyBadge}
                  </div>
                  <h3 class="text-sm sm:text-base md:text-lg font-black text-white truncate mt-1 leading-snug drop-shadow-sm" title="${p.name}">
                    ${p.name}
                  </h3>
                </div>
              </div>

              <!-- Price & Description -->
              <div class="mt-2.5 sm:mt-3">
                <div class="text-xl sm:text-2xl font-black font-mono tracking-tight text-white drop-shadow">
                  ${formatRupiah(p.sell_price)}
                </div>
                <p class="text-[11px] sm:text-xs text-white/85 line-clamp-2 mt-1 leading-relaxed font-medium">
                  ${p.desc || p.category}
                </p>
              </div>
            </div>

            <!-- Bottom Action Row -->
            <div class="mt-3 sm:mt-4 pt-2 sm:pt-2.5 border-t border-white/20 flex items-center justify-between z-10">
              <span class="text-[11px] text-white/90 font-bold flex items-center gap-1.5">
                <i class="fa-solid fa-circle-check text-white/80 text-[10px]"></i> Stok: ${p.stock} ${p.unit}
              </span>
              <button onclick="event.stopPropagation(); window.DimzzApp.addToConsumerCart('${p.sku}')" class="btn-card-order" title="Pesan menu ini">
                <i class="fa-solid fa-plus text-xs"></i> Pesan
              </button>
            </div>

          </div>

          <!-- Mountain Waveform Silhouette Background Graphic -->
          ${mountainWaveSvg}

        </div>
      `;
    }).join('');

    this.updateConsumerCartUI();
  }

  filterLandingCategory(cat) {
    this.landingCategoryFilter = cat;
    document.querySelectorAll('.category-filter-btn').forEach(btn => {
      if (btn.getAttribute('data-cat') === cat) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
    this.renderLanding();
  }

  // --- CONSUMER ORDER CART & CHECKOUT ---
  addToConsumerCart(sku) {
    const product = window.DimzzDB.findById('products', sku, 'sku');
    if (!product) return;

    if (Number(product.stock) <= 0) {
      alert('Maaf, stok menu ini sedang habis!');
      return;
    }

    const existing = this.consumerCart.find(i => i.sku === sku);
    if (existing) {
      if (existing.qty >= product.stock) {
        alert(`Batas stok tercapai. Maksimal pesanan: ${product.stock} ${product.unit}`);
        return;
      }
      existing.qty += 1;
    } else {
      this.consumerCart.push({
        sku: product.sku,
        name: product.name,
        price: Number(product.sell_price),
        qty: 1,
        stock: product.stock,
        unit: product.unit,
        image_url: product.image_url,
        fallback_image: product.fallback_image
      });
    }

    this.updateConsumerCartUI();
    this.renderLanding();
  }

  updateConsumerCartUI() {
    const totalItems = this.consumerCart.reduce((acc, i) => acc + i.qty, 0);
    const totalAmount = this.consumerCart.reduce((acc, i) => acc + (i.price * i.qty), 0);

    const pill = document.getElementById('consumer-cart-pill');
    const countEl = document.getElementById('cart-item-count');
    const totalEl = document.getElementById('cart-total-amount');
    const badgeEl = document.getElementById('topbar-cart-badge');

    if (badgeEl) badgeEl.textContent = totalItems;

    if (pill) {
      if (totalItems > 0 && this.currentView === 'landing') {
        pill.classList.remove('hidden');
        pill.classList.add('flex');
        if (countEl) countEl.textContent = totalItems;
        if (totalEl) totalEl.textContent = formatRupiah(totalAmount);
      } else {
        pill.classList.add('hidden');
        pill.classList.remove('flex');
      }
    }
  }

  changeConsumerCartQty(sku, delta) {
    const item = this.consumerCart.find(i => i.sku === sku);
    if (!item) return;

    item.qty += delta;
    if (item.qty <= 0) {
      this.consumerCart = this.consumerCart.filter(i => i.sku !== sku);
    } else if (item.qty > item.stock) {
      item.qty = item.stock;
      alert(`Maksimal pesanan sesuai stok tersedia: ${item.stock}`);
    }

    this.renderConsumerCheckoutItems();
    this.updateConsumerCartUI();
    this.renderLanding();
  }

  removeFromConsumerCart(sku) {
    this.consumerCart = this.consumerCart.filter(i => i.sku !== sku);
    this.renderConsumerCheckoutItems();
    this.updateConsumerCartUI();
    this.renderLanding();
  }

  openConsumerCheckoutModal() {
    if (this.consumerCart.length === 0) {
      alert('Keranjang pesanan Anda masih kosong. Silakan klik "+ Pesan" pada menu favorit Anda!');
      return;
    }
    this.renderConsumerCheckoutItems();
    const modal = document.getElementById('modal-consumer-checkout');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  renderConsumerCheckoutItems() {
    const container = document.getElementById('consumer-cart-items-list');
    const totalEl = document.getElementById('consumer-checkout-total');
    if (!container) return;

    if (this.consumerCart.length === 0) {
      container.innerHTML = `<div class="p-6 text-center text-gray-400 text-xs">Keranjang kosong.</div>`;
      if (totalEl) totalEl.textContent = 'Rp 0';
      this.closeModal('modal-consumer-checkout');
      return;
    }

    const total = this.consumerCart.reduce((acc, i) => acc + (i.price * i.qty), 0);
    if (totalEl) totalEl.textContent = formatRupiah(total);

    container.innerHTML = this.consumerCart.map(item => {
      const safeFallback = item.fallback_image || 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=300&auto=format&fit=crop&q=80';
      return `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 sm:p-3 bg-gray-50 dark:bg-gray-800/80 rounded-xl border border-gray-100 dark:border-gray-700/60">
        <div class="flex items-center gap-2.5 min-w-0 flex-1">
          <div class="w-10 h-10 rounded-lg overflow-hidden bg-white shrink-0 border border-gray-200 dark:border-gray-700">
            <img src="${item.image_url || safeFallback}" onerror="this.onerror=null; this.src='${safeFallback}';" class="w-full h-full object-cover">
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-xs font-bold text-gray-900 dark:text-white truncate">${item.name}</div>
            <div class="text-[11px] font-mono text-gray-500 dark:text-gray-400">${formatRupiah(item.price)} / ${item.unit}</div>
          </div>
          <button type="button" onclick="window.DimzzApp.removeFromConsumerCart('${item.sku}')" class="sm:hidden text-gray-400 hover:text-red-500 text-xs p-1.5 shrink-0" title="Hapus item">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>

        <div class="flex items-center justify-between sm:justify-end gap-2 shrink-0 pl-12 sm:pl-0">
          <div class="flex items-center bg-white dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600">
            <button type="button" onclick="window.DimzzApp.changeConsumerCartQty('${item.sku}', -1)" class="w-7 h-7 flex items-center justify-center text-gray-600 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-l-lg font-bold text-sm">-</button>
            <span class="w-8 text-center text-xs font-bold font-mono">${item.qty}</span>
            <button type="button" onclick="window.DimzzApp.changeConsumerCartQty('${item.sku}', 1)" class="w-7 h-7 flex items-center justify-center text-gray-600 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-r-lg font-bold text-sm">+</button>
          </div>
          <div class="text-right min-w-[76px]">
            <div class="text-xs font-bold font-mono text-blue-600 dark:text-blue-400">${formatRupiah(item.price * item.qty)}</div>
          </div>
          <button type="button" onclick="window.DimzzApp.removeFromConsumerCart('${item.sku}')" class="hidden sm:inline-flex text-gray-400 hover:text-red-500 text-xs p-1" title="Hapus item">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </div>
    `;
    }).join('');
  }

  toggleTableNumberInput() {
    const type = document.getElementById('cust-order-type').value;
    const wrapper = document.getElementById('wrapper-table-no');
    if (wrapper) {
      if (type === 'Dine In') {
        wrapper.classList.remove('hidden');
      } else {
        wrapper.classList.add('hidden');
      }
    }
  }

  submitConsumerOrderWhatsApp() {
    if (this.consumerCart.length === 0) return;

    const name = document.getElementById('cust-order-name').value.trim();
    const phone = document.getElementById('cust-order-phone').value.trim();
    const orderType = document.getElementById('cust-order-type').value;
    const tableNo = document.getElementById('cust-order-table').value.trim();
    const paymentMethod = document.getElementById('cust-order-payment').value;
    const notes = document.getElementById('cust-order-notes').value.trim();

    if (!name || !phone) {
      alert('Silakan lengkapi Nama Pemesan dan Nomor WhatsApp!');
      return;
    }

    const settings = window.DimzzDB.getSettings();
    const shopPhone = settings.company_phone || '081234567890';
    const totalAmount = this.consumerCart.reduce((acc, i) => acc + (i.price * i.qty), 0);
    const invoiceNo = 'ORD-' + Date.now().toString().slice(-6);

    // Format Pesan WhatsApp yang rapi
    let text = `*PESANAN BARU - DIMZZ CAFE & ROASTERY*\n`;
    text += `No. Pesanan: #${invoiceNo}\n`;
    text += `==============================\n`;
    text += `*Pemesan:* ${name}\n`;
    text += `*No. WA:* ${phone}\n`;
    text += `*Layanan:* ${orderType}${orderType === 'Dine In' && tableNo ? ` (${tableNo})` : ''}\n`;
    text += `*Pembayaran:* ${paymentMethod}\n`;
    text += `==============================\n`;
    text += `*Daftar Menu Pesanan:*\n`;

    this.consumerCart.forEach(item => {
      text += `• ${item.name} x${item.qty} = ${formatRupiah(item.price * item.qty)}\n`;
    });

    text += `==============================\n`;
    text += `*TOTAL TAGIHAN: ${formatRupiah(totalAmount)}*\n`;
    if (notes) {
      text += `*Catatan Khusus:* ${notes}\n`;
    }
    text += `\nMohon segera diproses. Terima kasih! 🙏`;

    // Simpan otomatis ke database penjualan DimzzERP (Kasir langsung bisa lihat)
    const saleRecord = {
      id: 'SLS-' + Date.now(),
      invoice_no: 'INV/' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '/' + invoiceNo.slice(-4),
      date: new Date().toISOString().split('T')[0],
      customer_id: 'CUST-ONLINE',
      customer_name: `${name} (${orderType}${orderType === 'Dine In' && tableNo ? ` ${tableNo}` : ''})`,
      customer_phone: phone,
      items: this.consumerCart.map(i => ({
        sku: i.sku,
        name: i.name,
        qty: i.qty,
        price: i.price,
        hpp: (window.DimzzDB.findById('products', i.sku, 'sku') || {}).hpp || i.price,
        subtotal: i.price * i.qty
      })),
      subtotal: totalAmount,
      discount: 0,
      tax: 0,
      total: totalAmount,
      pay_amount: totalAmount,
      change_amount: 0,
      pay_method: paymentMethod,
      payment_status: paymentMethod === 'Tunai' ? 'Tempo' : 'Lunas',
      notes: `Order Online Konsumen. ${notes}`,
      created_by: 'Online Consumer Menu',
      created_at: new Date().toISOString()
    };

    window.DimzzDB.insert('sales', saleRecord);

    // Potong stok produk
    const updatedProducts = [];
    this.consumerCart.forEach(item => {
      const prod = window.DimzzDB.findById('products', item.sku, 'sku');
      if (prod) {
        const newStock = Math.max(0, Number(prod.stock) - item.qty);
        const updated = window.DimzzDB.update('products', item.sku, { stock: newStock }, 'sku');
        if (updated) updatedProducts.push(updated);
        window.DimzzDB.recordStockMovement(item.sku, 'OUT', item.qty, saleRecord.invoice_no, `Penjualan Online: ${name}`);
      }
    });

    // Sinkronisasi transaksi & update stok ke Google Sheets secara realtime
    if (window.SheetsSync && window.SheetsSync.isConnected()) {
      window.SheetsSync.saveSale(saleRecord).catch(console.warn);
      updatedProducts.forEach(p => {
        window.SheetsSync.saveProduct(p).catch(console.warn);
      });
    }

    // Format nomor WhatsApp toko
    let cleanPhone = shopPhone.replace(/\D/g, '');
    if (cleanPhone.startsWith('0')) cleanPhone = '62' + cleanPhone.slice(1);

    // Buka WhatsApp
    const waUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');

    // Kosongkan keranjang & tutup modal
    this.consumerCart = [];
    this.closeModal('modal-consumer-checkout');
    this.updateConsumerCartUI();
    this.renderLanding();

    alert(`Pesanan #${invoiceNo} berhasil dibuat! WhatsApp telah dibuka untuk konfirmasi ke Toko.`);
  }
});
