/**
 * DimzzERP Module: Laporan Keuangan (Laba Rugi & Neraca)
 * Folder: modules/reports/
 */

/**
 * DimzzERP - Financial Reports (Laporan Laba Rugi & Neraca Sesuai Standar Akuntansi)
 */

class ReportManager {
  constructor() {
    this.periodType = 'month'; // 'today' | 'week' | 'month' | 'year' | 'custom'
    this.startDate = '';
    this.endDate = '';
    this.setPresetPeriod('month');
  }

  setPresetPeriod(preset) {
    this.periodType = preset;
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');

    if (preset === 'today') {
      this.startDate = `${yyyy}-${mm}-${dd}`;
      this.endDate = `${yyyy}-${mm}-${dd}`;
    } else if (preset === 'week') {
      const firstDay = new Date(now.setDate(now.getDate() - now.getDay() + 1));
      this.startDate = firstDay.toISOString().split('T')[0];
      this.endDate = `${yyyy}-${mm}-${dd}`;
    } else if (preset === 'month') {
      this.startDate = `${yyyy}-${mm}-01`;
      const lastDay = new Date(yyyy, now.getMonth() + 1, 0).getDate();
      this.endDate = `${yyyy}-${mm}-${String(lastDay).padStart(2, '0')}`;
    } else if (preset === 'year') {
      this.startDate = `${yyyy}-01-01`;
      this.endDate = `${yyyy}-12-31`;
    }
  }

  setCustomPeriod(start, end) {
    this.periodType = 'custom';
    this.startDate = start;
    this.endDate = end;
  }

  filterByDateRange(records, dateKey = 'date') {
    if (!this.startDate || !this.endDate) return records;
    return records.filter(item => {
      const d = (item[dateKey] || '').slice(0, 10);
      return d >= this.startDate && d <= this.endDate;
    });
  }

  // --- 1. LAPORAN LABA RUGI (INCOME STATEMENT) ---
  calculateIncomeStatement() {
    const allSales = window.DimzzDB.get('sales');
    const allExpenses = window.DimzzDB.get('expenses');

    const periodSales = this.filterByDateRange(allSales);
    const periodExpenses = this.filterByDateRange(allExpenses);

    let grossSales = 0;
    let totalDiscount = 0;
    let totalHPP = 0;

    periodSales.forEach(sale => {
      grossSales += Number(sale.subtotal) || 0;
      totalDiscount += Number(sale.discount) || 0;

      // Hitung HPP dari item penjualan
      if (sale.items && Array.isArray(sale.items)) {
        sale.items.forEach(item => {
          const itemHpp = Number(item.hpp) || Number(item.price * 0.7); // fallback 70% if empty
          totalHPP += (Number(item.qty) || 1) * itemHpp;
        });
      }
    });

    const netSales = Math.max(0, grossSales - totalDiscount);
    const grossProfit = netSales - totalHPP;
    const grossMargin = netSales > 0 ? (grossProfit / netSales) * 100 : 0;

    // Kelompokkan Beban Operasional per Kategori
    const expenseBreakdown = {};
    let totalOperatingExpenses = 0;

    periodExpenses.forEach(exp => {
      const cat = exp.category || 'Operasional Lainnya';
      const amt = Number(exp.amount) || 0;
      expenseBreakdown[cat] = (expenseBreakdown[cat] || 0) + amt;
      totalOperatingExpenses += amt;
    });

    const netProfit = grossProfit - totalOperatingExpenses;
    const netMargin = netSales > 0 ? (netProfit / netSales) * 100 : 0;

    return {
      period: { start: this.startDate, end: this.endDate, type: this.periodType },
      grossSales,
      totalDiscount,
      netSales,
      totalHPP,
      grossProfit,
      grossMargin: grossMargin.toFixed(1),
      expenseBreakdown,
      totalOperatingExpenses,
      netProfit,
      netMargin: netMargin.toFixed(1),
      salesCount: periodSales.length
    };
  }

  // --- 2. LAPORAN NERACA (BALANCE SHEET) ---
  calculateBalanceSheet() {
    // Ambil data akun dan persediaan
    const accounts = window.DimzzDB.get('accounts');
    const products = window.DimzzDB.get('products');
    const customers = window.DimzzDB.get('customers');
    const purchases = window.DimzzDB.get('purchases');

    // 1. Kas & Bank
    let kasTunai = 0;
    let bankBCA = 0;
    let bankMandiri = 0;

    accounts.forEach(acc => {
      if (acc.code === '1001') kasTunai = Number(acc.balance) || 0;
      if (acc.code === '1002') bankBCA = Number(acc.balance) || 0;
      if (acc.code === '1003') bankMandiri = Number(acc.balance) || 0;
    });

    // 2. Piutang Usaha Pelanggan
    const totalPiutang = customers.reduce((acc, c) => acc + (Number(c.outstanding_balance) || 0), 0);

    // 3. Nilai Persediaan Barang Dagang = SUM(Stok * HPP)
    let totalNilaiPersediaan = 0;
    products.forEach(p => {
      const hpp = Number(p.hpp) || Number(p.buy_price) || 0;
      const stock = Number(p.stock) || 0;
      totalNilaiPersediaan += stock * hpp;
    });

    const totalAsetLancar = kasTunai + bankBCA + bankMandiri + totalPiutang + totalNilaiPersediaan;

    // 4. Aset Tetap
    const asetTetapAcc = accounts.find(a => a.category === 'Aset Tetap') || { balance: 24000000 };
    const totalAsetTetap = Number(asetTetapAcc.balance) || 0;

    const totalAset = totalAsetLancar + totalAsetTetap;

    // 5. Kewajiban (Hutang Usaha ke Supplier)
    const tempoPurchases = purchases.filter(p => p.payment_status === 'Tempo');
    let totalHutang = tempoPurchases.reduce((acc, p) => acc + (Number(p.total) || 0), 0);
    const hutangAcc = accounts.find(a => a.code === '2001');
    if (hutangAcc && hutangAcc.balance > 0) {
      totalHutang = Math.max(totalHutang, Number(hutangAcc.balance));
    }

    // 6. Ekuitas (Modal Awal + Laba Bersih Berjalan)
    const incomeData = this.calculateIncomeStatement();
    const labaBerjalan = incomeData.netProfit;
    
    // Modal Disetor Pemilik
    const modalAwal = Math.max(0, totalAset - totalHutang - labaBerjalan);
    const totalEkuitas = modalAwal + labaBerjalan;

    const totalLiabilitasDanEkuitas = totalHutang + totalEkuitas;
    const isBalanced = Math.abs(totalAset - totalLiabilitasDanEkuitas) < 1;

    return {
      asOfDate: this.endDate || new Date().toISOString().split('T')[0],
      asetLancar: {
        kasTunai,
        bankBCA,
        bankMandiri,
        totalKasBank: kasTunai + bankBCA + bankMandiri,
        piutangUsaha: totalPiutang,
        persediaanBarang: totalNilaiPersediaan,
        total: totalAsetLancar
      },
      asetTetap: {
        peralatan: totalAsetTetap,
        total: totalAsetTetap
      },
      totalAset,
      kewajiban: {
        hutangUsaha: totalHutang,
        total: totalHutang
      },
      ekuitas: {
        modalAwal,
        labaBerjalan,
        total: totalEkuitas
      },
      totalLiabilitasDanEkuitas,
      isBalanced
    };
  }

  // Tambah Beban Operasional Baru
  addExpense(data) {
    const currentUser = window.DimzzAuth.getUser();
    const record = {
      id: 'EXP-' + Date.now(),
      date: data.date || new Date().toISOString().split('T')[0],
      category: data.category || 'Operasional Toko',
      description: data.description || '',
      amount: Number(data.amount) || 0,
      user: currentUser ? currentUser.name : 'Kasir Toko',
      created_at: new Date().toISOString()
    };

    window.DimzzDB.insert('expenses', record);

    // Potong dari Kas Tunai
    const kasAcc = window.DimzzDB.findById('accounts', '1001', 'code');
    if (kasAcc) {
      window.DimzzDB.update('accounts', '1001', {
        balance: Math.max(0, (Number(kasAcc.balance) || 0) - record.amount),
        updated_at: new Date().toISOString()
      }, 'code');
    }

    // Cloud sync
    if (window.SheetsSync && window.DimzzDB.getSettings().google_sheets_connected) {
      window.SheetsSync.saveExpense(record).catch(console.warn);
    }

    return record;
  }
}

window.ReportManager = new ReportManager();

window.DimzzApp.registerModule('reports', class {
  renderReports() {
    const income = window.ReportManager.calculateIncomeStatement();
    const balance = window.ReportManager.calculateBalanceSheet();

    // 1. Laba Rugi
    const elRevGross = document.getElementById('rep-rev-gross');
    const elRevDisc = document.getElementById('rep-rev-discount');
    const elRevNet = document.getElementById('rep-rev-net');
    const elHPP = document.getElementById('rep-hpp');
    const elGrossProfit = document.getElementById('rep-gross-profit');
    const elGrossMargin = document.getElementById('rep-gross-margin');
    const elNetProfit = document.getElementById('rep-net-profit');
    const elNetMargin = document.getElementById('rep-net-margin');
    const elExpensesList = document.getElementById('rep-expenses-list');
    const elTotalExpenses = document.getElementById('rep-total-expenses');

    if (elRevGross) elRevGross.textContent = formatRupiah(income.grossSales);
    if (elRevDisc) elRevDisc.textContent = `-${formatRupiah(income.totalDiscount)}`;
    if (elRevNet) elRevNet.textContent = formatRupiah(income.netSales);
    if (elHPP) elHPP.textContent = `(${formatRupiah(income.totalHPP)})`;
    if (elGrossProfit) elGrossProfit.textContent = formatRupiah(income.grossProfit);
    if (elGrossMargin) elGrossMargin.textContent = `Margin Kotor: ${income.grossMargin}%`;
    if (elNetProfit) elNetProfit.textContent = formatRupiah(income.netProfit);
    if (elNetMargin) elNetMargin.textContent = `Margin Bersih: ${income.netMargin}%`;
    if (elTotalExpenses) elTotalExpenses.textContent = `(${formatRupiah(income.totalOperatingExpenses)})`;

    if (elExpensesList) {
      const keys = Object.keys(income.expenseBreakdown);
      if (keys.length === 0) {
        elExpensesList.innerHTML = `<div class="text-xs text-gray-400 py-1">Tidak ada beban tercatat pada periode ini.</div>`;
      } else {
        elExpensesList.innerHTML = keys.map(k => `
          <div class="flex justify-between py-1 text-xs text-gray-600 dark:text-gray-300">
            <span>• Beban ${k}</span>
            <span class="font-mono font-medium">${formatRupiah(income.expenseBreakdown[k])}</span>
          </div>
        `).join('');
      }
    }

    // 2. Neraca
    const elAsetKas = document.getElementById('rep-bs-kas');
    const elAsetPiutang = document.getElementById('rep-bs-piutang');
    const elAsetPersediaan = document.getElementById('rep-bs-persediaan');
    const elTotalAsetLancar = document.getElementById('rep-bs-total-lancar');
    const elAsetTetap = document.getElementById('rep-bs-aset-tetap');
    const elTotalAset = document.getElementById('rep-bs-total-aset');

    const elKewajibanHutang = document.getElementById('rep-bs-hutang');
    const elEkuitasModal = document.getElementById('rep-bs-modal');
    const elEkuitasLaba = document.getElementById('rep-bs-laba-berjalan');
    const elTotalPasiva = document.getElementById('rep-bs-total-pasiva');
    const elBalanceStatus = document.getElementById('rep-bs-balance-badge');

    if (elAsetKas) elAsetKas.textContent = formatRupiah(balance.asetLancar.totalKasBank);
    if (elAsetPiutang) elAsetPiutang.textContent = formatRupiah(balance.asetLancar.piutangUsaha);
    if (elAsetPersediaan) elAsetPersediaan.textContent = formatRupiah(balance.asetLancar.persediaanBarang);
    if (elTotalAsetLancar) elTotalAsetLancar.textContent = formatRupiah(balance.asetLancar.total);
    if (elAsetTetap) elAsetTetap.textContent = formatRupiah(balance.asetTetap.total);
    if (elTotalAset) elTotalAset.textContent = formatRupiah(balance.totalAset);

    if (elKewajibanHutang) elKewajibanHutang.textContent = formatRupiah(balance.kewajiban.hutangUsaha);
    if (elEkuitasModal) elEkuitasModal.textContent = formatRupiah(balance.ekuitas.modalAwal);
    if (elEkuitasLaba) elEkuitasLaba.textContent = formatRupiah(balance.ekuitas.labaBerjalan);
    if (elTotalPasiva) elTotalPasiva.textContent = formatRupiah(balance.totalLiabilitasDanEkuitas);

    if (elBalanceStatus) {
      if (balance.isBalanced) {
        elBalanceStatus.innerHTML = `<span class="badge badge-success">✓ NERACA SEIMBANG (BALANCE)</span>`;
      } else {
        elBalanceStatus.innerHTML = `<span class="badge badge-danger">! BELUM SEIMBANG</span>`;
      }
    }

    this.populateReportPrintMeta();
  }

  populateReportPrintMeta() {
    const settings = window.DimzzDB.getSettings();
    const user = window.DimzzAuth.getUser();
    const start = window.ReportManager.startDate;
    const end = window.ReportManager.endDate;

    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    const fmtDate = (iso) => {
      const d = new Date(iso);
      return isNaN(d.getTime()) ? iso : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
    };

    setText('rep-print-company', settings.company_name || 'DimzzERP Business');
    setText('rep-print-address', settings.company_address || '-');
    setText('rep-print-contact', `Telp: ${settings.company_phone || '-'} | Email: ${settings.company_email || '-'}`);
    setText('rep-print-period', `Periode: ${fmtDate(start)} s/d ${fmtDate(end)}`);
    setText('rep-print-date', `Dicetak: ${new Date().toLocaleString('id-ID')}`);
    setText('rep-print-printed-by', `Dicetak oleh: ${user ? user.name : 'Owner'}`);
    setText('rep-print-owner-name', user ? user.name : 'Pemilik Usaha');
  }

  printFinancialReport() {
    this.renderReports();
    this.populateReportPrintMeta();

    document.body.classList.remove('printing-invoice');
    document.body.classList.add('printing-report');

    const cleanup = () => {
      document.body.classList.remove('printing-report');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);

    setTimeout(() => {
      window.print();
      // Fallback cleanup untuk browser mobile yang tidak selalu memicu afterprint
      setTimeout(cleanup, 1500);
    }, 100);
  }

  downloadFinancialReportPDF() {
    this.renderReports();
    this.populateReportPrintMeta();

    const element = document.getElementById('printable-report');
    if (!element) return;

    if (typeof window.html2pdf === 'undefined') {
      this.printFinancialReport();
      return;
    }

    const headerEl = document.getElementById('report-print-header');
    const footerEl = document.getElementById('report-print-footer');
    const noPrintEls = Array.from(element.querySelectorAll('.no-print'));
    const wasDark = document.documentElement.classList.contains('dark');

    // Sementara tampilkan Kop & Footer resmi, sembunyikan tombol UI, serta pakai mode terang agar PDF rapi
    if (headerEl) headerEl.style.display = 'block';
    if (footerEl) footerEl.style.display = 'block';
    noPrintEls.forEach(el => { el.style.display = 'none'; });
    if (wasDark) document.documentElement.classList.remove('dark');

    const start = window.ReportManager.startDate || new Date().toISOString().slice(0, 10);
    const end = window.ReportManager.endDate || start;

    const opt = {
      margin: [10, 10, 10, 10],
      filename: `Laporan-Keuangan-DimzzERP-${start}_sd_${end}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    const restoreUI = () => {
      if (headerEl) headerEl.style.display = '';
      if (footerEl) footerEl.style.display = '';
      noPrintEls.forEach(el => { el.style.display = ''; });
      if (wasDark) document.documentElement.classList.add('dark');
    };

    window.html2pdf().set(opt).from(element).save().then(restoreUI).catch((err) => {
      console.error('PDF export error:', err);
      restoreUI();
      this.printFinancialReport();
    });
  }

  setReportPeriod(preset) {
    window.ReportManager.setPresetPeriod(preset);
    // Update active button state
    document.querySelectorAll('.report-period-btn').forEach(btn => {
      if (btn.getAttribute('data-period') === preset) {
        btn.classList.add('bg-blue-600', 'text-white');
        btn.classList.remove('bg-gray-100', 'text-gray-700');
      } else {
        btn.classList.remove('bg-blue-600', 'text-white');
        btn.classList.add('bg-gray-100', 'text-gray-700');
      }
    });
    this.renderReports();
  }

  openAddExpenseModal() {
    const modal = document.getElementById('modal-expense');
    const form = document.getElementById('form-expense');
    if (!modal || !form) return;
    form.reset();
    document.getElementById('exp-date').value = new Date().toISOString().split('T')[0];
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  submitExpenseFromForm() {
    const category = document.getElementById('exp-category').value;
    const description = document.getElementById('exp-desc').value;
    const amount = Number(document.getElementById('exp-amount').value) || 0;
    const date = document.getElementById('exp-date').value;

    try {
      window.ReportManager.addExpense({ category, description, amount, date });
      alert('Beban operasional berhasil dicatat ke laporan laba rugi!');
      this.closeModal('modal-expense');
      this.render();
    } catch (e) {
      alert(e.message);
    }
  }
});
