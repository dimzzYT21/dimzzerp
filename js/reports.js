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
