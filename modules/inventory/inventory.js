/**
 * DimzzERP Module: Stok Barang, Produk & Stok Opname
 * Folder: modules/inventory/
 */

/**
 * DimzzERP - Products, Stock & Stock Opname Management
 */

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

window.DimzzApp.registerModule('inventory', class {
  renderInventory() {
    const container = document.getElementById('inventory-table-tbody');
    if (!container) return;

    const products = window.ProductManager.getProducts();
    if (products.length === 0) {
      container.innerHTML = `<tr><td colspan="8" class="text-center py-8 text-gray-400">Tidak ada produk ditemukan.</td></tr>`;
      return;
    }

    container.innerHTML = products.map(p => {
      const isLow = Number(p.stock) <= Number(p.min_stock);
      const margin = p.sell_price > 0 ? Math.round(((p.sell_price - p.hpp) / p.sell_price) * 100) : 0;

      return `
        <tr>
          <td class="font-mono font-bold text-blue-600">${p.sku}</td>
          <td>
            <div class="font-bold text-gray-900 dark:text-white">${p.name}</div>
            <div class="text-xs text-gray-400">${p.barcode ? 'Barcode: ' + p.barcode : ''}</div>
          </td>
          <td><span class="badge badge-info">${p.category}</span></td>
          <td class="text-center">
            <span class="font-extrabold ${isLow ? 'text-red-600 font-mono' : 'text-gray-800 dark:text-gray-200'}">${p.stock}</span> 
            <span class="text-xs text-gray-400">${p.unit}</span>
            ${isLow ? `<span class="badge badge-danger text-[10px] ml-1">Menipis!</span>` : ''}
          </td>
          <td class="text-right font-mono text-gray-600 dark:text-gray-400">${formatRupiah(p.hpp)}</td>
          <td class="text-right font-mono font-bold text-gray-900 dark:text-white">${formatRupiah(p.sell_price)}</td>
          <td class="text-center font-bold text-emerald-600 text-xs">${margin}%</td>
          <td class="text-center">
            <div class="flex items-center justify-center gap-1.5">
              <button onclick="window.DimzzApp.openStockOpnameModal('${p.sku}')" title="Stok Opname" class="p-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-lg text-xs">
                <i class="fa-solid fa-clipboard-check"></i> Opname
              </button>
              <button onclick="window.DimzzApp.openProductModal('${p.sku}')" title="Edit Barang" class="p-1.5 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg text-xs">
                <i class="fa-solid fa-pen"></i>
              </button>
              ${window.DimzzAuth.isOwner() ? `
                <button onclick="window.DimzzApp.deleteProduct('${p.sku}')" title="Hapus Barang" class="p-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs">
                  <i class="fa-solid fa-trash"></i>
                </button>
              ` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  openProductModal(sku = null) {
    const modal = document.getElementById('modal-product');
    const form = document.getElementById('form-product');
    const title = document.getElementById('product-modal-title');

    if (!modal || !form) return;

    form.reset();

    if (sku) {
      const prod = window.DimzzDB.findById('products', sku, 'sku');
      if (prod) {
        title.textContent = 'Edit Data Barang';
        document.getElementById('prod-sku').value = prod.sku;
        document.getElementById('prod-sku').readOnly = true;
        document.getElementById('prod-name').value = prod.name;
        document.getElementById('prod-category').value = prod.category;
        document.getElementById('prod-unit').value = prod.unit;
        document.getElementById('prod-stock').value = prod.stock;
        document.getElementById('prod-min-stock').value = prod.min_stock;
        document.getElementById('prod-buy-price').value = prod.buy_price;
        document.getElementById('prod-hpp').value = prod.hpp;
        document.getElementById('prod-sell-price').value = prod.sell_price;
        document.getElementById('prod-barcode').value = prod.barcode || '';
        if (document.getElementById('prod-card-color')) document.getElementById('prod-card-color').value = prod.card_color || 'crypto-card-1';
        if (document.getElementById('prod-tag')) document.getElementById('prod-tag').value = prod.tag || '';
        if (document.getElementById('prod-desc')) document.getElementById('prod-desc').value = prod.desc || '';
        document.getElementById('prod-is-edit').value = 'true';

        // Tampilkan foto produk yang sudah ada (jika ada)
        if (prod.image_url) {
          this.setProductImagePreview(prod.image_url, prod.fallback_image);
        } else {
          this.clearProductImageUpload();
        }
      }
    } else {
      title.textContent = 'Tambah Barang Baru';
      const nextSku = 'BRG-' + String(window.DimzzDB.get('products').length + 1).padStart(3, '0');
      document.getElementById('prod-sku').value = nextSku;
      document.getElementById('prod-sku').readOnly = false;
      document.getElementById('prod-category').value = '';
      if (document.getElementById('prod-card-color')) document.getElementById('prod-card-color').value = 'crypto-card-1';
      if (document.getElementById('prod-tag')) document.getElementById('prod-tag').value = 'Menu Rekomendasi';
      if (document.getElementById('prod-desc')) document.getElementById('prod-desc').value = '';
      document.getElementById('prod-is-edit').value = 'false';

      // Reset upload foto ke kosong (karena opsional)
      this.clearProductImageUpload();
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  // --- HANDLER UPLOAD FOTO PRODUK KE LINK LH3 & GOOGLE SHEETS ---
  async handleProductImageUpload(input) {
    const file = input.files && input.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('File yang dipilih harus berupa gambar (JPG, PNG, WEBP, dll.)!');
      input.value = '';
      return;
    }

    // Maksimal 5MB
    if (file.size > 5 * 1024 * 1024) {
      alert('Ukuran foto terlalu besar. Maksimal 5MB!');
      input.value = '';
      return;
    }

    const badge = document.getElementById('prod-upload-status-badge');
    if (badge) badge.textContent = 'Memproses foto...';

    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64Data = e.target.result;
      const sku = document.getElementById('prod-sku').value || 'temp';

      // Tampilkan pratinjau langsung di UI
      const previewImg = document.getElementById('prod-image-preview-img');
      const previewUrl = document.getElementById('prod-image-preview-url');
      const emptyView = document.getElementById('prod-image-empty-view');
      const previewView = document.getElementById('prod-image-preview-view');
      const base64Input = document.getElementById('prod-image-base64');
      const urlInput = document.getElementById('prod-image-url');

      if (previewImg) previewImg.src = base64Data;
      if (base64Input) base64Input.value = base64Data;
      if (emptyView) emptyView.classList.add('hidden');
      if (previewView) {
        previewView.classList.remove('hidden');
        previewView.classList.add('flex');
      }

      // Generate Link lh3 & Sync ke Google Drive/Sheets jika terhubung
      try {
        if (badge) badge.textContent = 'Mengunggah & generate link lh3...';
        const uploadRes = await window.SheetsSync.uploadProductImage(base64Data, file.name, file.type, sku);
        
        const finalLh3Url = uploadRes.lh3Url;
        if (urlInput) urlInput.value = finalLh3Url;
        if (previewUrl) previewUrl.textContent = finalLh3Url;
        if (badge) badge.textContent = '✓ Link lh3 siap';
      } catch (err) {
        console.warn('Fallback link lh3 lokal:', err);
        const fallbackUrl = `https://lh3.googleusercontent.com/d/prod_${sku.toLowerCase()}_${Date.now()}`;
        if (urlInput) urlInput.value = fallbackUrl;
        if (previewUrl) previewUrl.textContent = fallbackUrl;
        if (badge) badge.textContent = '✓ Link lh3 lokal siap';
      }
    };
    reader.readAsDataURL(file);
  }

  clearProductImageUpload() {
    const fileInput = document.getElementById('prod-image-file');
    const urlInput = document.getElementById('prod-image-url');
    const base64Input = document.getElementById('prod-image-base64');
    const emptyView = document.getElementById('prod-image-empty-view');
    const previewView = document.getElementById('prod-image-preview-view');
    const badge = document.getElementById('prod-upload-status-badge');

    if (fileInput) fileInput.value = '';
    if (urlInput) urlInput.value = '';
    if (base64Input) base64Input.value = '';

    if (emptyView) emptyView.classList.remove('hidden');
    if (previewView) {
      previewView.classList.add('hidden');
      previewView.classList.remove('flex');
    }
    if (badge) badge.textContent = 'Opsional (tanpa foto)';
  }

  setProductImagePreview(url, fallback = '') {
    const emptyView = document.getElementById('prod-image-empty-view');
    const previewView = document.getElementById('prod-image-preview-view');
    const previewImg = document.getElementById('prod-image-preview-img');
    const previewUrl = document.getElementById('prod-image-preview-url');
    const urlInput = document.getElementById('prod-image-url');
    const badge = document.getElementById('prod-upload-status-badge');

    if (urlInput) urlInput.value = url;
    if (previewUrl) previewUrl.textContent = url;
    if (previewImg) {
      previewImg.src = url;
      previewImg.onerror = function() {
        if (fallback) previewImg.src = fallback;
      };
    }

    if (emptyView) emptyView.classList.add('hidden');
    if (previewView) {
      previewView.classList.remove('hidden');
      previewView.classList.add('flex');
    }
    if (badge) badge.textContent = '✓ Foto aktif';
  }

  saveProductFromForm() {
    const isEdit = document.getElementById('prod-is-edit').value === 'true';
    const sku = document.getElementById('prod-sku').value;
    const uploadedUrl = document.getElementById('prod-image-url') ? document.getElementById('prod-image-url').value.trim() : '';
    const uploadedBase64 = document.getElementById('prod-image-base64') ? document.getElementById('prod-image-base64').value : '';

    // Cek jika produk yang diedit sudah punya foto sebelumnya
    let finalImageUrl = uploadedUrl;
    let fallbackImage = uploadedBase64 || '';
    if (isEdit) {
      const existing = window.DimzzDB.findById('products', sku, 'sku');
      if (existing) {
        if (!finalImageUrl && !uploadedBase64) {
          // Jika tidak ada foto baru diupload dan field dibiarkan kosong, tetap gunakan foto lama atau kosongkan
          finalImageUrl = existing.image_url || '';
          fallbackImage = existing.fallback_image || '';
        }
      }
    }

    // Jika user memilih tidak upload foto (opsional), beri placeholder elegan
    if (!finalImageUrl) {
      finalImageUrl = `https://lh3.googleusercontent.com/d/product_${sku.toLowerCase()}`;
      if (!fallbackImage) {
        fallbackImage = 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=300&auto=format&fit=crop&q=80';
      }
    }

    const prodData = {
      isEdit,
      sku: sku,
      name: document.getElementById('prod-name').value.trim(),
      category: (document.getElementById('prod-category').value || 'Bahan Baku').trim(),
      unit: document.getElementById('prod-unit').value.trim() || 'Pcs',
      stock: Number(document.getElementById('prod-stock').value) || 0,
      min_stock: Number(document.getElementById('prod-min-stock').value) || 0,
      buy_price: Number(document.getElementById('prod-buy-price').value) || 0,
      hpp: Number(document.getElementById('prod-hpp').value) || Number(document.getElementById('prod-buy-price').value) || 0,
      sell_price: Number(document.getElementById('prod-sell-price').value) || 0,
      barcode: document.getElementById('prod-barcode').value.trim(),
      image_url: finalImageUrl,
      fallback_image: fallbackImage,
      card_color: document.getElementById('prod-card-color') ? document.getElementById('prod-card-color').value : 'crypto-card-1',
      tag: document.getElementById('prod-tag') ? document.getElementById('prod-tag').value.trim() : 'Menu Pilihan',
      desc: document.getElementById('prod-desc') ? document.getElementById('prod-desc').value.trim() : ''
    };

    try {
      window.ProductManager.saveProduct(prodData);
      alert('Data produk & foto berhasil disimpan!');
      this.closeModal('modal-product');
      this.render();
    } catch (e) {
      alert(e.message);
    }
  }

  deleteProduct(sku) {
    if (confirm(`Yakin ingin menghapus produk SKU: ${sku}?`)) {
      try {
        window.ProductManager.deleteProduct(sku);
        alert('Produk berhasil dihapus.');
        this.render();
      } catch (e) {
        alert(e.message);
      }
    }
  }

  // --- STOK OPNAME MODAL ---
  openStockOpnameModal(sku) {
    const prod = window.DimzzDB.findById('products', sku, 'sku');
    if (!prod) return;

    const modal = document.getElementById('modal-stock-opname');
    document.getElementById('opname-sku').value = prod.sku;
    document.getElementById('opname-name').textContent = prod.name;
    document.getElementById('opname-system-stock').textContent = `${prod.stock} ${prod.unit}`;
    document.getElementById('opname-physical-count').value = prod.stock;
    document.getElementById('opname-reason').value = 'Koreksi Stok Fisik Rutin';
    document.getElementById('opname-notes').value = '';

    this.calcOpnameDiff(prod.stock, prod.stock, prod.hpp);

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  calcOpnameDiff(systemStock, physicalCount, hpp) {
    const diff = Number(physicalCount) - Number(systemStock);
    const diffEl = document.getElementById('opname-diff-display');
    const valEl = document.getElementById('opname-diff-value');

    if (!diffEl || !valEl) return;

    if (diff === 0) {
      diffEl.textContent = '0 (Cocok / Sesuai)';
      diffEl.className = 'font-bold text-emerald-600 font-mono';
      valEl.textContent = 'Rp 0';
    } else if (diff > 0) {
      diffEl.textContent = `+${diff} (Lebih Fisik)`;
      diffEl.className = 'font-bold text-blue-600 font-mono';
      valEl.textContent = formatRupiah(diff * hpp);
    } else {
      diffEl.textContent = `${diff} (Hilang / Rusak)`;
      diffEl.className = 'font-bold text-red-600 font-mono';
      valEl.textContent = `-${formatRupiah(Math.abs(diff) * hpp)} (Dicatat sbg Kerugian)`;
    }
  }

  submitStockOpnameFromForm() {
    const sku = document.getElementById('opname-sku').value;
    const physical = document.getElementById('opname-physical-count').value;
    const reason = document.getElementById('opname-reason').value;
    const notes = document.getElementById('opname-notes').value;

    try {
      window.ProductManager.submitStockOpname(sku, physical, reason, notes);
      alert('Stok Opname berhasil dicatat dan stok gudang telah diperbarui!');
      this.closeModal('modal-stock-opname');
      this.render();
    } catch (e) {
      alert(e.message);
    }
  }
});
