/**
 * DimzzERP Module: CRM & Data Pelanggan
 * Folder: modules/crm/
 */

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

window.DimzzApp.registerModule('crm', class {
  renderCRM() {
    const container = document.getElementById('crm-table-tbody');
    if (!container) return;

    const customers = window.CRMManager.getCustomers();
    if (customers.length === 0) {
      container.innerHTML = `<tr><td colspan="7" class="text-center py-8 text-gray-400">Tidak ada pelanggan ditemukan.</td></tr>`;
      return;
    }

    container.innerHTML = customers.map(c => {
      const tierBadge = {
        'VIP': 'badge-purple',
        'Gold': 'badge-warning',
        'Silver': 'badge-info',
        'Regular': 'badge-success'
      }[c.tier] || 'badge-info';

      const hasDebt = Number(c.outstanding_balance) > 0;

      return `
        <tr>
          <td class="font-mono font-bold text-purple-600">${c.id}</td>
          <td>
            <div class="font-bold text-gray-900 dark:text-white">${c.name}</div>
            <div class="text-xs text-gray-400">${c.email || '-'}</div>
          </td>
          <td class="font-mono text-xs">${c.phone || '-'}</td>
          <td><span class="badge ${tierBadge}">${c.tier}</span></td>
          <td class="text-right font-mono font-bold text-gray-800 dark:text-gray-200">${formatRupiah(c.total_spent)}</td>
          <td class="text-right font-mono font-bold ${hasDebt ? 'text-red-600' : 'text-gray-400'}">
            ${formatRupiah(c.outstanding_balance)}
            ${hasDebt ? `
              <button onclick="window.CRMManager.sendDebtReminderWA('${c.id}')" title="Kirim Tagihan via WhatsApp" class="ml-1 text-emerald-600 hover:text-emerald-700">
                <i class="fa-brands fa-whatsapp"></i>
              </button>
            ` : ''}
          </td>
          <td class="text-center">
            <div class="flex items-center justify-center gap-1.5">
              ${hasDebt ? `
                <button onclick="window.DimzzApp.openPayDebtModal('${c.id}')" class="px-2 py-1 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded text-xs font-semibold">
                  Bayar
                </button>
              ` : ''}
              <button onclick="window.DimzzApp.openCustomerModal('${c.id}')" class="p-1.5 bg-gray-100 text-gray-600 hover:bg-gray-200 rounded text-xs">
                <i class="fa-solid fa-pen"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  openCustomerModal(custId = null) {
    const modal = document.getElementById('modal-customer');
    const form = document.getElementById('form-customer');
    const title = document.getElementById('customer-modal-title');
    if (!modal || !form) return;

    form.reset();
    if (custId) {
      const c = window.DimzzDB.findById('customers', custId, 'id');
      if (c) {
        title.textContent = 'Edit Data Pelanggan';
        document.getElementById('cust-id').value = c.id;
        document.getElementById('cust-name').value = c.name;
        document.getElementById('cust-phone').value = c.phone || '';
        document.getElementById('cust-email').value = c.email || '';
        document.getElementById('cust-address').value = c.address || '';
        document.getElementById('cust-tier').value = c.tier || 'Regular';
        document.getElementById('cust-notes').value = c.notes || '';
        document.getElementById('cust-is-edit').value = 'true';
      }
    } else {
      title.textContent = 'Tambah Pelanggan Baru';
      document.getElementById('cust-id').value = '';
      document.getElementById('cust-is-edit').value = 'false';
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  saveCustomerFromForm() {
    const isEdit = document.getElementById('cust-is-edit').value === 'true';
    const custId = document.getElementById('cust-id').value;

    const data = {
      isEdit,
      id: custId,
      name: document.getElementById('cust-name').value,
      phone: document.getElementById('cust-phone').value,
      email: document.getElementById('cust-email').value,
      address: document.getElementById('cust-address').value,
      tier: document.getElementById('cust-tier').value,
      notes: document.getElementById('cust-notes').value
    };

    try {
      window.CRMManager.saveCustomer(data);
      alert('Data pelanggan berhasil disimpan!');
      this.closeModal('modal-customer');
      this.render();
    } catch (e) {
      alert(e.message);
    }
  }

  openPayDebtModal(custId) {
    const c = window.DimzzDB.findById('customers', custId, 'id');
    if (!c) return;

    const amt = prompt(`Pelunasan Piutang untuk ${c.name}\nSisa Piutang: ${formatRupiah(c.outstanding_balance)}\n\nMasukkan jumlah yang dibayarkan:`, c.outstanding_balance);
    if (amt && Number(amt) > 0) {
      try {
        window.CRMManager.payOutstandingDebt(custId, Number(amt));
        alert('Pembayaran piutang berhasil dicatat ke Kas Toko!');
        this.render();
      } catch (e) {
        alert(e.message);
      }
    }
  }
});
