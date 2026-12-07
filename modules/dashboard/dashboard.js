/**
 * DimzzERP Module: Dashboard Ringkasan & Grafik
 * Folder: modules/dashboard/
 */

window.DimzzApp.registerModule('dashboard', class {
  renderDashboard() {
    const sales = window.DimzzDB.get('sales');
    const products = window.DimzzDB.get('products');
    const income = window.ReportManager.calculateIncomeStatement();
    const balance = window.ReportManager.calculateBalanceSheet();
    const user = window.DimzzAuth.getUser();

    // 1. Hero Metric Card 1: Total Penjualan (Orange)
    const elGrossSales = document.getElementById('dash-gross-sales');
    if (elGrossSales) elGrossSales.textContent = formatRupiah(income.grossSales);

    // 2. Hero Metric Card 2: Laba Kotor / Keuntungan (Dark Charcoal)
    const elGrossProfit = document.getElementById('dash-gross-profit');
    const elProfitMargin = document.getElementById('dash-profit-margin');
    if (elGrossProfit) elGrossProfit.textContent = formatRupiah(income.grossProfit);
    if (elProfitMargin) elProfitMargin.textContent = `Margin: ${income.grossMargin}% | Bersih: ${formatRupiah(income.netProfit)}`;

    // 3. Hero Metric Card 3: Kas & Saldo Bank (Emerald Green)
    const elCashBalance = document.getElementById('dash-cash-balance');
    const elCashSubtext = document.getElementById('dash-cash-subtext');
    if (elCashBalance) elCashBalance.textContent = formatRupiah(balance.asetLancar.totalKasBank);
    if (elCashSubtext) elCashSubtext.textContent = `Kas: ${formatRupiah(balance.asetLancar.kasTunai)} | BCA: ${formatRupiah(balance.asetLancar.bankBCA)}`;

    // 4. Blue Welcome Card (Matching Jannatul Maowa Card)
    const welcomeName = document.getElementById('dash-welcome-name');
    const welcomeRole = document.getElementById('dash-welcome-role');
    const welcomeAvatar = document.getElementById('dash-welcome-avatar');
    if (welcomeName && user) welcomeName.textContent = user.name;
    if (welcomeRole && user) welcomeRole.textContent = `Role: ${user.role.toUpperCase()} • Akses Aktif`;
    if (welcomeAvatar && user && user.avatar) welcomeAvatar.src = user.avatar;

    // Dynamic checklist counters
    const lowStockCount = window.ProductManager.getLowStockCount();
    const pendingDebtCount = window.DimzzDB.get('customers').filter(c => Number(c.outstanding_balance) > 0).length;
    
    const elCheckStock = document.getElementById('dash-checklist-stock');
    if (elCheckStock) {
      elCheckStock.innerHTML = lowStockCount > 0
        ? `<i class="fa-solid fa-triangle-exclamation text-amber-300"></i> ${lowStockCount} Barang Stok Menipis`
        : `<i class="fa-solid fa-circle-check text-emerald-300"></i> Semua Stok Barang Aman`;
    }

    const elCheckDebt = document.getElementById('dash-checklist-debt');
    if (elCheckDebt) {
      elCheckDebt.innerHTML = pendingDebtCount > 0
        ? `<i class="fa-solid fa-clock text-amber-300"></i> ${pendingDebtCount} Piutang Menunggu Pelunasan`
        : `<i class="fa-solid fa-circle-check text-emerald-300"></i> Tidak Ada Piutang Tertunda`;
    }

    // 5. Quick Trade Widget -> Populate Dropdown
    const quickSelect = document.getElementById('quick-sale-product');
    if (quickSelect) {
      quickSelect.innerHTML = products.map(p => `
        <option value="${p.sku}" data-price="${p.sell_price}" data-stock="${p.stock}">
          ${p.name} (${formatRupiah(p.sell_price)} - Sisa: ${p.stock})
        </option>
      `).join('');
      this.updateQuickSaleTotal();
    }

    // 6. Donut Chart & Category Breakdown (Matching image)
    this.renderCategoryBreakdown(sales, products);

    // 7. Interactive Sales Trend Chart (Chart.js)
    this.renderTrendChart(sales);

    // 8. Recent Sales Table
    this.renderRecentSalesTable(sales);

    // 9. Low Stock Warnings
    this.renderLowStockList(products);
  }

  updateQuickSaleTotal() {
    const select = document.getElementById('quick-sale-product');
    const qtyInput = document.getElementById('quick-sale-qty');
    const totalDisplay = document.getElementById('quick-sale-total');

    if (select && qtyInput && totalDisplay) {
      const opt = select.selectedOptions[0];
      const price = opt ? Number(opt.getAttribute('data-price')) || 0 : 0;
      const qty = Number(qtyInput.value) || 1;
      totalDisplay.textContent = formatRupiah(price * qty);
    }
  }

  handleQuickSaleSubmit() {
    const select = document.getElementById('quick-sale-product');
    const qtyInput = document.getElementById('quick-sale-qty');
    if (!select || !qtyInput) return;

    const sku = select.value;
    const qty = Number(qtyInput.value) || 1;

    try {
      const sale = window.SalesManager.quickSale(sku, qty, 'Tunai');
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
      alert('Error: ' + e.message);
    }
  }

  renderCategoryBreakdown(sales, products) {
    // Hitung penjualan per kategori produk
    const catMap = {};
    sales.forEach(sale => {
      if (sale.items && Array.isArray(sale.items)) {
        sale.items.forEach(item => {
          const prod = products.find(p => p.sku === item.sku);
          const cat = prod ? prod.category : 'Lainnya';
          catMap[cat] = (catMap[cat] || 0) + (Number(item.subtotal) || 0);
        });
      }
    });

    const categories = Object.keys(catMap);
    let totalSales = Object.values(catMap).reduce((a, b) => a + b, 0);
    if (totalSales === 0) totalSales = 1;

    // SVG Donut Chart data
    const colors = ['#f97316', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#eab308'];
    const listContainer = document.getElementById('dash-category-list');
    const totalBalanceEl = document.getElementById('dash-donut-total-text');

    if (totalBalanceEl) {
      totalBalanceEl.textContent = `Total Omset = ${formatRupiah(totalSales)}`;
    }

    if (listContainer) {
      listContainer.innerHTML = categories.map((cat, idx) => {
        const val = catMap[cat];
        const pct = Math.round((val / totalSales) * 100);
        const col = colors[idx % colors.length];
        return `
          <div class="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-800 last:border-none">
            <div class="flex items-center gap-3">
              <div class="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold" style="background-color: ${col}">
                <i class="fa-solid fa-tag"></i>
              </div>
              <div>
                <div class="text-sm font-semibold text-gray-800 dark:text-gray-200">${cat}</div>
                <div class="text-xs text-gray-400">${pct}% dari total omset</div>
              </div>
            </div>
            <div class="text-right">
              <div class="text-sm font-bold text-gray-900 dark:text-white font-mono">${formatRupiah(val)}</div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  renderTrendChart(sales) {
    const ctx = document.getElementById('sales-trend-canvas');
    if (!ctx) return;

    if (this.trendChart) {
      this.trendChart.destroy();
    }

    // Ambil 7 hari terakhir
    const days = [];
    const salesData = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const localYMD = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const dayLabel = d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
      days.push(dayLabel);

      const dayTotal = sales
        .filter(s => {
          const sd = String(s.date || '');
          if (sd.slice(0, 10) === localYMD) return true;
          const parsed = new Date(s.created_at || sd);
          if (isNaN(parsed.getTime())) return false;
          const py = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
          return py === localYMD;
        })
        .reduce((acc, s) => acc + (Number(s.total) || 0), 0);
      salesData.push(dayTotal);
    }

    this.trendChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: days,
        datasets: [{
          label: 'Omset Penjualan (Rp)',
          data: salesData,
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37, 99, 235, 0.1)',
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#2563eb',
          pointRadius: 5,
          pointHoverRadius: 7
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `Penjualan: ${formatRupiah(ctx.parsed.y)}`
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: (val) => 'Rp ' + (val / 1000).toLocaleString('id-ID') + 'k'
            },
            grid: { color: 'rgba(0,0,0,0.05)' }
          },
          x: {
            grid: { display: false }
          }
        }
      }
    });
  }

  onDashboardSalesFilterChange() {
    this.dashSalesPage = 1;
    this.renderRecentSalesTable(window.DimzzDB.get('sales'));
  }

  resetDashboardSalesFilter() {
    const searchEl = document.getElementById('dash-sales-search');
    const dateEl = document.getElementById('dash-sales-date');
    const statusEl = document.getElementById('dash-sales-status');
    if (searchEl) searchEl.value = '';
    if (dateEl) dateEl.value = '';
    if (statusEl) statusEl.value = 'ALL';
    this.dashSalesPage = 1;
    this.renderRecentSalesTable(window.DimzzDB.get('sales'));
  }

  goToDashboardSalesPage(page) {
    this.dashSalesPage = Math.max(1, Number(page) || 1);
    this.renderRecentSalesTable(window.DimzzDB.get('sales'));
  }

  renderRecentSalesTable(sales) {
    const container = document.getElementById('dash-recent-sales-tbody');
    const paginationEl = document.getElementById('dash-sales-pagination');
    if (!container) return;

    const searchQuery = (document.getElementById('dash-sales-search')?.value || '').trim().toLowerCase();
    const dateFilter = (document.getElementById('dash-sales-date')?.value || '').trim();
    const statusFilter = (document.getElementById('dash-sales-status')?.value || 'ALL');
    const resetBtn = document.getElementById('btn-dash-sales-reset');

    const hasFilter = !!(searchQuery || dateFilter || statusFilter !== 'ALL');
    if (resetBtn) {
      resetBtn.classList.toggle('hidden', !hasFilter);
    }

    // 1. Urutkan seluruh data transaksi dari yang paling baru diinput
    let filtered = typeof window.sortByNewest === 'function' ? window.sortByNewest(sales) : [...sales];

    // 2. Terapkan filter status
    if (statusFilter !== 'ALL') {
      filtered = filtered.filter(s => String(s.payment_status || '') === statusFilter);
    }

    // 3. Terapkan filter tanggal (pencarian tanggal sebelumnya)
    if (dateFilter) {
      filtered = filtered.filter(s => {
        const sd = String(s.date || '');
        if (sd.slice(0, 10) === dateFilter) return true;
        const parsed = new Date(s.created_at || sd);
        if (isNaN(parsed.getTime())) return false;
        const py = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
        return py === dateFilter;
      });
    }

    // 4. Terapkan pencarian kata kunci (No Faktur, Pelanggan, Metode, Nominal, Nama Item, Tanggal)
    if (searchQuery) {
      filtered = filtered.filter(s => {
        const displayDate = typeof window.formatTanggalIndo === 'function'
          ? window.formatTanggalIndo(s.date, s.created_at)
          : String(s.date || '');
        const itemNames = Array.isArray(s.items) ? s.items.map(i => i.name || i.sku || '').join(' ') : '';
        const haystack = [
          s.invoice_no,
          s.customer_name,
          s.pay_method,
          s.payment_status,
          s.notes,
          s.total,
          formatRupiah(s.total),
          displayDate,
          itemNames
        ].join(' ').toLowerCase();
        return haystack.includes(searchQuery);
      });
    }

    const totalCount = filtered.length;
    const pageSize = 10; // Maksimal 10 baris per halaman
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    if (!this.dashSalesPage || this.dashSalesPage < 1) this.dashSalesPage = 1;
    if (this.dashSalesPage > totalPages) this.dashSalesPage = totalPages;

    if (totalCount === 0) {
      container.innerHTML = `
        <tr>
          <td colspan="7" class="text-center py-8 text-gray-400">
            <i class="fa-solid fa-magnifying-glass text-xl mb-2 block opacity-40"></i>
            ${hasFilter ? 'Tidak ada transaksi yang cocok dengan pencarian Anda.' : 'Belum ada transaksi penjualan'}
          </td>
        </tr>
      `;
      if (paginationEl) {
        paginationEl.innerHTML = `<span class="text-gray-400">Menampilkan 0 transaksi</span>`;
      }
      return;
    }

    const startIdx = (this.dashSalesPage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, totalCount);
    const pageItems = filtered.slice(startIdx, endIdx);

    container.innerHTML = pageItems.map((sale, idx) => {
      const rowNo = startIdx + idx + 1;
      const badge = sale.payment_status === 'Lunas'
        ? `<span class="badge badge-success">Lunas</span>`
        : `<span class="badge badge-warning">Tempo</span>`;
      const displayDate = typeof window.formatTanggalIndo === 'function'
        ? window.formatTanggalIndo(sale.date, sale.created_at)
        : (sale.date || '-');

      return `
        <tr class="even:bg-gray-50/50 dark:even:bg-gray-800/25">
          <td class="text-center text-xs font-mono text-gray-400 border-r border-gray-200/70 dark:border-gray-700/60">${rowNo}</td>
          <td class="font-mono font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap border-r border-gray-200/70 dark:border-gray-700/60">${sale.invoice_no}</td>
          <td class="whitespace-nowrap text-xs border-r border-gray-200/70 dark:border-gray-700/60">${displayDate}</td>
          <td class="font-medium border-r border-gray-200/70 dark:border-gray-700/60">${sale.customer_name || 'Pelanggan Walk-In'}</td>
          <td class="text-right font-bold font-mono whitespace-nowrap border-r border-gray-200/70 dark:border-gray-700/60">${formatRupiah(sale.total)}</td>
          <td class="whitespace-nowrap border-r border-gray-200/70 dark:border-gray-700/60">${sale.pay_method || 'Tunai'} • ${badge}</td>
          <td class="text-center">
            <button onclick="window.InvoicePrinter.showInvoiceModal(window.DimzzDB.findById('sales', '${sale.id}'))" class="px-2.5 py-1 text-xs bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg font-semibold inline-flex items-center gap-1 transition">
              <i class="fa-solid fa-receipt"></i> Faktur
            </button>
          </td>
        </tr>
      `;
    }).join('');

    // Render kontrol paginasi untuk melihat data sebelumnya
    if (paginationEl) {
      const pagesToShow = [];
      const startPage = Math.max(1, this.dashSalesPage - 2);
      const endPage = Math.min(totalPages, this.dashSalesPage + 2);
      for (let p = startPage; p <= endPage; p++) pagesToShow.push(p);

      const pageButtonsHtml = pagesToShow.map(p => `
        <button type="button" onclick="window.DimzzApp.goToDashboardSalesPage(${p})"
                class="w-7 h-7 rounded-lg font-bold transition ${p === this.dashSalesPage
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}">
          ${p}
        </button>
      `).join('');

      const prevDisabled = this.dashSalesPage <= 1;
      const nextDisabled = this.dashSalesPage >= totalPages;

      paginationEl.innerHTML = `
        <div class="text-gray-500 dark:text-gray-400">
          Menampilkan <strong class="text-gray-800 dark:text-gray-200">${startIdx + 1}–${endIdx}</strong> dari <strong class="text-gray-800 dark:text-gray-200">${totalCount}</strong> transaksi
          ${hasFilter ? '<span class="text-blue-600 font-semibold">(terfilter)</span>' : ''}
        </div>
        <div class="flex items-center gap-1.5">
          <button type="button" ${prevDisabled ? 'disabled' : `onclick="window.DimzzApp.goToDashboardSalesPage(${this.dashSalesPage - 1})"`}
                  class="px-2.5 py-1.5 rounded-lg font-bold transition flex items-center gap-1 ${prevDisabled
                    ? 'bg-gray-100 dark:bg-gray-800/50 text-gray-300 dark:text-gray-600 cursor-not-allowed'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700'}">
            <i class="fa-solid fa-chevron-left text-[10px]"></i> Terbaru
          </button>
          ${pageButtonsHtml}
          <button type="button" ${nextDisabled ? 'disabled' : `onclick="window.DimzzApp.goToDashboardSalesPage(${this.dashSalesPage + 1})"`}
                  class="px-2.5 py-1.5 rounded-lg font-bold transition flex items-center gap-1 ${nextDisabled
                    ? 'bg-gray-100 dark:bg-gray-800/50 text-gray-300 dark:text-gray-600 cursor-not-allowed'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700'}">
            Sebelumnya <i class="fa-solid fa-chevron-right text-[10px]"></i>
          </button>
        </div>
      `;
    }
  }

  renderLowStockList(products) {
    const container = document.getElementById('dash-low-stock-list');
    if (!container) return;

    const lowStock = products.filter(p => Number(p.stock) <= Number(p.min_stock));
    if (lowStock.length === 0) {
      container.innerHTML = `<div class="p-4 text-center text-xs text-emerald-600 font-semibold bg-emerald-50 rounded-xl">✓ Semua stok barang di atas batas minimum.</div>`;
      return;
    }

    container.innerHTML = lowStock.map(p => `
      <div class="flex items-center justify-between p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl mb-2">
        <div>
          <div class="text-xs font-bold text-red-900 dark:text-red-300">${p.name}</div>
          <div class="text-xs text-red-700 dark:text-red-400 font-mono">Sisa: <span class="font-bold">${p.stock}</span> / Min: ${p.min_stock} ${p.unit}</div>
        </div>
        <button onclick="window.DimzzApp.openPurchaseModalForSKU('${p.sku}')" class="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg shadow-sm">
          + Restock
        </button>
      </div>
    `).join('');
  }
});
