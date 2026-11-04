/**
 * DimzzERP - CRM (Customer Relationship Management)
 * Manajemen Hubungan Pelanggan, Tiering, Riwayat Transaksi & Penagihan Piutang WA
 */

class CRMManager {
  constructor() {
    this.searchQuery = '';
    this.filterTier = 'ALL';
  }

  getCustomers() {
    let list = window.DimzzDB.get('customers');
    if (this.filterTier !== 'ALL') {
      list = list.filter(c => c.tier === this.filterTier);
    }
    if (this.searchQuery) {
      const q = this.searchQuery.toLowerCase();
      list = list.filter(c =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.id && c.id.toLowerCase().includes(q))
      );
    }
    return list;
  }

  getCustomerHistory(customerId) {
    const sales = window.DimzzDB.get('sales');
    return sales.filter(s => s.customer_id === customerId);
  }

  saveCustomer(data) {
    const isEdit = !!data.isEdit;
    const cleanId = data.id || ('CUST-' + Math.floor(100 + Math.random() * 900));

    const customerObj = {
      id: cleanId,
      name: String(data.name).trim(),
      phone: String(data.phone || '').trim(),
      email: String(data.email || '').trim(),
      address: String(data.address || '').trim(),
      tier: data.tier || 'Regular',
      total_spent: Number(data.total_spent) || 0,
      total_orders: Number(data.total_orders) || 0,
      outstanding_balance: Number(data.outstanding_balance) || 0,
      notes: data.notes || '',
      updated_at: new Date().toISOString()
    };

    if (isEdit) {
      window.DimzzDB.update('customers', cleanId, customerObj, 'id');
    } else {
      customerObj.created_at = new Date().toISOString();
      window.DimzzDB.insert('customers', customerObj);
    }

    // Cloud sync
    if (window.SheetsSync && window.DimzzDB.getSettings().google_sheets_connected) {
      window.SheetsSync.saveCustomer(customerObj).catch(console.warn);
    }

    return customerObj;
  }

  // Pelanggan Melunasi Piutang
  payOutstandingDebt(customerId, amountPaid, payMethod = 'Tunai') {
    const customer = window.DimzzDB.findById('customers', customerId, 'id');
    if (!customer) throw new Error('Pelanggan tidak ditemukan!');

    const currentDebt = Number(customer.outstanding_balance) || 0;
    const payment = Math.min(currentDebt, Number(amountPaid));
    const newDebt = Math.max(0, currentDebt - payment);

    // Update piutang customer
    window.DimzzDB.update('customers', customerId, {
      outstanding_balance: newDebt,
      updated_at: new Date().toISOString()
    }, 'id');

    // Update Piutang Usaha & Kas Toko
    const piutangAcc = window.DimzzDB.findById('accounts', '1004', 'code');
    if (piutangAcc) {
      window.DimzzDB.update('accounts', '1004', {
        balance: Math.max(0, (Number(piutangAcc.balance) || 0) - payment),
        updated_at: new Date().toISOString()
      }, 'code');
    }

    const kasAcc = window.DimzzDB.findById('accounts', '1001', 'code');
    if (kasAcc) {
      window.DimzzDB.update('accounts', '1001', {
        balance: (Number(kasAcc.balance) || 0) + payment,
        updated_at: new Date().toISOString()
      }, 'code');
    }

    return { customer, payment, remaining: newDebt };
  }

  // Kirim Pengingat Tagihan via WhatsApp
  sendDebtReminderWA(customerId) {
    const customer = window.DimzzDB.findById('customers', customerId, 'id');
    if (!customer) return;

    const cleanPhone = (customer.phone || '').replace(/[^0-9]/g, '');
    let formattedPhone = cleanPhone;
    if (formattedPhone.startsWith('0')) formattedPhone = '62' + formattedPhone.slice(1);

    const debtFormatted = formatRupiah(customer.outstanding_balance);
    const storeName = window.DimzzDB.getSettings().company_name;

    const message = `Halo Kak *${customer.name}*,%0A%0ASalam hangat dari *${storeName}*.%0A%0AMengingatkan untuk tagihan pembelian Anda dengan sisa saldo terutang sebesar: *${debtFormatted}*.%0A%0APembayaran dapat ditransfer ke:%0A• BCA: 8820-192-881 a/n Dimzz Coffee%0A• Mandiri: 137-00-998877 a/n Dimzz Coffee%0A%0AMohon konfirmasi bila sudah melakukan pembayaran ya Kak. Terima kasih! 🙏`;

    const url = formattedPhone.length >= 9
      ? `https://wa.me/${formattedPhone}?text=${message}`
      : `https://wa.me/?text=${message}`;

    window.open(url, '_blank');
  }
}

window.CRMManager = new CRMManager();
