/**
 * DimzzERP - Invoice & Compact Thermal Struk Generator, PDF Downloader, Print & WhatsApp Sender
 */

// Helper: Terbilang Angka ke Bahasa Indonesia
function angkaTerbilang(angka) {
  const bilangan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
  angka = Math.floor(Math.abs(Number(angka))) || 0;

  if (angka < 12) return bilangan[angka];
  if (angka < 20) return angkaTerbilang(angka - 10) + ' Belas';
  if (angka < 100) return angkaTerbilang(Math.floor(angka / 10)) + ' Puluh ' + bilangan[angka % 10];
  if (angka < 200) return 'Seratus ' + angkaTerbilang(angka - 100);
  if (angka < 1000) return angkaTerbilang(Math.floor(angka / 100)) + ' Ratus ' + angkaTerbilang(angka % 100);
  if (angka < 2000) return 'Seribu ' + angkaTerbilang(angka - 1000);
  if (angka < 1000000) return angkaTerbilang(Math.floor(angka / 1000)) + ' Ribu ' + angkaTerbilang(angka % 1000);
  if (angka < 1000000000) return angkaTerbilang(Math.floor(angka / 1000000)) + ' Juta ' + angkaTerbilang(angka % 1000000);
  if (angka < 1000000000000) return angkaTerbilang(Math.floor(angka / 1000000000)) + ' Miliar ' + angkaTerbilang(angka % 1000000000);
  return String(angka);
}

class InvoicePrinter {
  constructor() {
    this.currentInvoice = null;
    this.mode = localStorage.getItem('DIMZZ_PRINT_MODE') || 'struk58'; // 'struk58' | 'struk80' | 'invoice'
  }

  _normalizeSale(sale) {
    if (!sale) return null;
    let items = sale.items;
    if (!Array.isArray(items) && typeof sale.items_json === 'string') {
      try { items = JSON.parse(sale.items_json); } catch (e) { items = []; }
    }
    return {
      ...sale,
      items: Array.isArray(items) ? items : [],
      cashier: sale.cashier || sale.created_by || 'Kasir',
      change_val: sale.change_amount !== undefined ? sale.change_amount : (sale.change || 0),
      display_date: typeof window.formatTanggalIndo === 'function'
        ? window.formatTanggalIndo(sale.date, sale.created_at)
        : (sale.date || '-')
    };
  }

  setMode(mode) {
    if (!['struk58', 'struk80', 'invoice'].includes(mode)) return;
    this.mode = mode;
    try { localStorage.setItem('DIMZZ_PRINT_MODE', mode); } catch (e) {}
    this._updateModeButtons();
    if (this.currentInvoice) {
      this._renderPreview();
    }
  }

  _updateModeButtons() {
    document.querySelectorAll('.inv-mode-btn').forEach(btn => {
      const m = btn.getAttribute('data-inv-mode');
      if (m === this.mode) {
        btn.classList.add('bg-blue-600', 'text-white', 'shadow-sm');
        btn.classList.remove('text-gray-600', 'dark:text-gray-300', 'hover:text-gray-900');
      } else {
        btn.classList.remove('bg-blue-600', 'text-white', 'shadow-sm');
        btn.classList.add('text-gray-600', 'dark:text-gray-300', 'hover:text-gray-900');
      }
    });
  }

  showInvoiceModal(sale, forceMode = null) {
    if (!sale) {
      alert('Data transaksi tidak ditemukan.');
      return;
    }
    this.currentInvoice = this._normalizeSale(sale);
    if (forceMode && ['struk58', 'struk80', 'invoice'].includes(forceMode)) {
      this.mode = forceMode;
    }

    const modalEl = document.getElementById('modal-invoice-preview');
    if (!modalEl) {
      console.error('Invoice modal element not found!');
      return;
    }

    this._updateModeButtons();
    this._renderPreview();

    modalEl.classList.remove('hidden');
    modalEl.classList.add('flex');
  }

  _renderPreview() {
    const container = document.getElementById('invoice-render-area');
    if (!container || !this.currentInvoice) return;

    if (this.mode === 'struk58' || this.mode === 'struk80') {
      container.innerHTML = this._buildCompactReceiptHtml(this.currentInvoice, this.mode === 'struk80' ? '80' : '58');
    } else {
      container.innerHTML = this._buildFullInvoiceHtml(this.currentInvoice);
    }
  }

  // Struk Ringkas & Pendek (Thermal 58mm / 80mm)
  _buildCompactReceiptHtml(sale, widthMm = '58') {
    const settings = window.DimzzDB.getSettings();
    const is80 = widthMm === '80';
    const maxWidthClass = is80 ? 'max-w-[302px]' : 'max-w-[228px]';
    const receiptClass = is80 ? 'receipt-paper receipt-80' : 'receipt-paper receipt-58';

    const itemsRows = sale.items.map(item => `
      <div class="py-1 border-b border-dotted border-gray-300">
        <div class="font-bold text-gray-900 leading-tight truncate">${item.name}</div>
        <div class="flex justify-between text-[11px] text-gray-700 mt-0.5">
          <span>${item.qty} x ${formatRupiah(item.price)}</span>
          <span class="font-bold text-gray-900">${formatRupiah(item.subtotal)}</span>
        </div>
      </div>
    `).join('');

    return `
      <div id="printable-invoice" class="${receiptClass} ${maxWidthClass} mx-auto bg-white text-black font-mono text-[11px] leading-snug p-3 rounded-lg shadow border border-gray-200">
        <!-- Header Ringkas -->
        <div class="text-center pb-2 border-b border-dashed border-gray-400">
          <div class="font-extrabold text-[13px] tracking-tight uppercase text-black">${settings.company_name || 'DimzzERP'}</div>
          <div class="text-[10px] text-gray-700 leading-tight mt-0.5">${settings.company_address || ''}</div>
          ${settings.company_phone ? `<div class="text-[10px] text-gray-700">Telp: ${settings.company_phone}</div>` : ''}
        </div>

        <!-- Info Transaksi Singkat -->
        <div class="py-1.5 border-b border-dashed border-gray-400 text-[10px] space-y-0.5">
          <div class="flex justify-between">
            <span class="text-gray-600">No:</span>
            <span class="font-bold">${sale.invoice_no}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-600">Tgl:</span>
            <span>${sale.display_date}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-600">Kasir:</span>
            <span class="truncate max-w-[130px] text-right">${sale.cashier}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-600">Plgn:</span>
            <span class="truncate max-w-[130px] text-right">${sale.customer_name || 'Umum'}</span>
          </div>
        </div>

        <!-- Daftar Item -->
        <div class="py-1 border-b border-dashed border-gray-400">
          ${itemsRows || '<div class="text-center py-1 text-gray-500">-</div>'}
        </div>

        <!-- Ringkasan Pembayaran -->
        <div class="py-1.5 space-y-0.5 text-[11px]">
          ${Number(sale.discount) > 0 ? `
            <div class="flex justify-between text-[10px]">
              <span>Subtotal</span>
              <span>${formatRupiah(sale.subtotal)}</span>
            </div>
            <div class="flex justify-between text-[10px]">
              <span>Diskon</span>
              <span>-${formatRupiah(sale.discount)}</span>
            </div>
          ` : ''}
          ${Number(sale.tax) > 0 ? `
            <div class="flex justify-between text-[10px]">
              <span>Pajak</span>
              <span>${formatRupiah(sale.tax)}</span>
            </div>
          ` : ''}
          <div class="flex justify-between font-black text-[13px] pt-0.5 text-black">
            <span>TOTAL</span>
            <span>${formatRupiah(sale.total)}</span>
          </div>
          <div class="flex justify-between text-[10px] pt-0.5">
            <span>${sale.pay_method || 'Tunai'} (${sale.payment_status || 'Lunas'})</span>
            <span>${formatRupiah(sale.pay_amount)}</span>
          </div>
          <div class="flex justify-between text-[10px]">
            <span>Kembali</span>
            <span>${formatRupiah(sale.change_val)}</span>
          </div>
        </div>

        <!-- Footer Singkat -->
        <div class="text-center pt-2 border-t border-dashed border-gray-400 text-[10px] text-gray-700">
          ${sale.notes ? `<div class="mb-1 italic text-[9px]">Cat: ${sale.notes}</div>` : ''}
          <div class="font-bold text-black">Terima kasih!</div>
          <div class="text-[9px] text-gray-500">Barang yg sudah dibeli tdk dpt ditukar</div>
        </div>
      </div>
    `;
  }

  // Faktur Penjualan Lengkap (A4)
  _buildFullInvoiceHtml(sale) {
    const settings = window.DimzzDB.getSettings();
    const itemsHtml = sale.items.map((item, idx) => `
      <tr class="border-b border-gray-200">
        <td class="py-2.5 px-3 text-center text-xs text-gray-500">${idx + 1}</td>
        <td class="py-2.5 px-3">
          <div class="font-semibold text-gray-800 text-sm">${item.name}</div>
          <div class="text-xs text-gray-400 font-mono">SKU: ${item.sku}</div>
        </td>
        <td class="py-2.5 px-3 text-center text-sm font-medium text-gray-700">${item.qty} ${item.unit || ''}</td>
        <td class="py-2.5 px-3 text-right text-sm text-gray-700">${formatRupiah(item.price)}</td>
        <td class="py-2.5 px-3 text-right text-sm font-bold text-gray-800">${formatRupiah(item.subtotal)}</td>
      </tr>
    `).join('');

    const isPaid = sale.payment_status === 'Lunas';
    const statusBadge = isPaid
      ? `<span class="inline-block px-3 py-1 bg-green-100 text-green-700 border border-green-300 rounded-full text-xs font-bold tracking-wider uppercase">✓ LUNAS</span>`
      : `<span class="inline-block px-3 py-1 bg-amber-100 text-amber-700 border border-amber-300 rounded-full text-xs font-bold tracking-wider uppercase">⏱ TEMPO / PIUTANG</span>`;

    const terbilangText = angkaTerbilang(sale.total) + ' Rupiah';

    return `
      <div id="printable-invoice" class="p-8 bg-white text-gray-800 rounded-xl shadow-sm border border-gray-100 max-w-3xl mx-auto font-sans">
        <!-- Header -->
        <div class="flex justify-between items-start pb-6 border-b border-gray-200 mb-6">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-xl bg-black p-1 flex items-center justify-center overflow-hidden border border-gray-700 shadow-md">
              <img src="assets/logo.jpg" alt="Logo" class="w-full h-full object-contain">
            </div>
            <div>
              <h1 class="text-2xl font-black text-gray-900 tracking-tight">Dimzz<span class="text-blue-600">ERP</span></h1>
              <p class="text-xs font-semibold text-gray-500 uppercase tracking-widest">${settings.company_name}</p>
              <p class="text-xs text-gray-400 mt-0.5">${settings.company_address}</p>
              <p class="text-xs text-gray-400">Telp/WA: ${settings.company_phone} | Email: ${settings.company_email}</p>
            </div>
          </div>
          <div class="text-right">
            <div class="text-xs uppercase tracking-widest font-bold text-gray-400">FAKTUR PENJUALAN</div>
            <div class="text-xl font-extrabold text-blue-600 font-mono mt-0.5">${sale.invoice_no}</div>
            <div class="mt-2">${statusBadge}</div>
          </div>
        </div>

        <!-- Info Grid -->
        <div class="grid grid-cols-2 gap-6 mb-6 text-sm bg-gray-50 p-4 rounded-xl border border-gray-100">
          <div>
            <div class="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Ditagihkan Kepada:</div>
            <div class="font-bold text-gray-800 text-base">${sale.customer_name}</div>
            <div class="text-xs text-gray-500 mt-0.5">Telp: ${sale.customer_phone || '-'}</div>
            <div class="text-xs text-gray-500">ID: ${sale.customer_id}</div>
          </div>
          <div class="text-right">
            <div class="text-xs text-gray-500"><span class="font-semibold text-gray-600">Tanggal Faktur:</span> ${sale.display_date}</div>
            <div class="text-xs text-gray-500 mt-1"><span class="font-semibold text-gray-600">Metode Bayar:</span> ${sale.pay_method}</div>
            <div class="text-xs text-gray-500 mt-1"><span class="font-semibold text-gray-600">Kasir:</span> ${sale.cashier}</div>
          </div>
        </div>

        <!-- Table -->
        <div class="overflow-x-auto mb-6">
          <table class="w-full border-collapse">
            <thead>
              <tr class="bg-gray-100 text-gray-600 uppercase text-xs font-bold tracking-wider border-y border-gray-200">
                <th class="py-2.5 px-3 text-center w-10">No</th>
                <th class="py-2.5 px-3 text-left">Nama Produk</th>
                <th class="py-2.5 px-3 text-center w-24">Jumlah</th>
                <th class="py-2.5 px-3 text-right w-32">Harga</th>
                <th class="py-2.5 px-3 text-right w-36">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
          </table>
        </div>

        <!-- Calculation & Summary -->
        <div class="flex justify-between items-start pt-2 mb-6">
          <div class="max-w-xs text-xs text-gray-500">
            <div class="font-bold text-gray-700 uppercase mb-1">Terbilang:</div>
            <div class="italic bg-gray-50 p-2.5 rounded-lg border border-gray-200 text-gray-700 font-medium">
              "${terbilangText}"
            </div>
            ${sale.notes ? `<div class="mt-2 text-gray-600"><span class="font-semibold">Catatan:</span> ${sale.notes}</div>` : ''}
          </div>

          <div class="w-64 space-y-1.5 text-sm">
            <div class="flex justify-between text-gray-600">
              <span>Subtotal:</span>
              <span class="font-medium">${formatRupiah(sale.subtotal)}</span>
            </div>
            ${sale.discount > 0 ? `
              <div class="flex justify-between text-red-500 font-medium">
                <span>Diskon:</span>
                <span>-${formatRupiah(sale.discount)}</span>
              </div>
            ` : ''}
            ${sale.tax > 0 ? `
              <div class="flex justify-between text-gray-600">
                <span>Pajak (PPN):</span>
                <span>${formatRupiah(sale.tax)}</span>
              </div>
            ` : ''}
            <div class="flex justify-between text-base font-black text-gray-900 pt-2 border-t border-gray-200">
              <span>Total Bayar:</span>
              <span class="text-blue-600 text-lg">${formatRupiah(sale.total)}</span>
            </div>
            <div class="flex justify-between text-xs text-gray-500 pt-1">
              <span>Jumlah Diterima:</span>
              <span>${formatRupiah(sale.pay_amount)}</span>
            </div>
            <div class="flex justify-between text-xs text-gray-500">
              <span>Kembalian:</span>
              <span>${formatRupiah(sale.change_val)}</span>
            </div>
          </div>
        </div>

        <!-- Footer / Signature -->
        <div class="border-t border-dashed border-gray-200 pt-6 flex justify-between items-end text-xs text-gray-400">
          <div>
            <div class="font-semibold text-gray-600 mb-0.5">Informasi Pembayaran:</div>
            <div>BCA: 8820-192-881 a/n Dimzz Coffee</div>
            <div>Mandiri: 137-00-998877 a/n Dimzz Coffee</div>
            <p class="mt-2 italic text-gray-400 max-w-sm">${settings.invoice_footer}</p>
          </div>
          <div class="text-center">
            <div class="mb-12 font-medium text-gray-500">Hormat Kami,</div>
            <div class="font-bold text-gray-800 border-t border-gray-300 pt-1 px-6">${sale.cashier}</div>
          </div>
        </div>
      </div>
    `;
  }

  closeInvoiceModal() {
    const modalEl = document.getElementById('modal-invoice-preview');
    if (modalEl) {
      modalEl.classList.add('hidden');
      modalEl.classList.remove('flex');
    }
  }

  // Download PDF via html2pdf library (otomatis menyesuaikan ukuran Struk pendek atau Faktur A4)
  downloadPDF() {
    if (!this.currentInvoice) return;
    const element = document.getElementById('printable-invoice');
    if (!element) return;

    const isReceipt = this.mode === 'struk58' || this.mode === 'struk80';
    const receiptWidth = this.mode === 'struk80' ? 80 : 58;
    // Hitung tinggi struk dinamis agar PDF pas dan pendek sesuai jumlah item
    const estimatedHeightMm = Math.max(85, Math.ceil((element.scrollHeight || 320) * 0.28) + 12);

    const opt = isReceipt ? {
      margin: [2, 2, 2, 2],
      filename: `DimzzERP-Struk-${this.currentInvoice.invoice_no.replace(/\//g, '_')}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
      jsPDF: { unit: 'mm', format: [receiptWidth, estimatedHeightMm], orientation: 'portrait' }
    } : {
      margin: [10, 10, 10, 10],
      filename: `DimzzERP-Invoice-${this.currentInvoice.invoice_no.replace(/\//g, '_')}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, letterRendering: true, backgroundColor: '#ffffff' },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    if (window.html2pdf) {
      window.html2pdf().set(opt).from(element).save();
    } else {
      this.printInvoice();
    }
  }

  // 1-Klik Print Struk Pendek (Thermal 58mm / 80mm)
  printReceipt(preferredMode = null) {
    if (!this.currentInvoice) return;
    const targetMode = preferredMode || (this.mode === 'struk80' ? 'struk80' : 'struk58');
    if (this.mode !== targetMode) {
      this.setMode(targetMode);
    }
    this.printInvoice();
  }

  // Direct Print (mengikuti mode aktif: Struk 58mm, Struk 80mm, atau Faktur A4)
  printInvoice() {
    document.body.classList.remove('printing-report', 'printing-invoice', 'printing-receipt-58', 'printing-receipt-80');
    document.body.classList.add('printing-invoice');
    if (this.mode === 'struk58') {
      document.body.classList.add('printing-receipt-58');
    } else if (this.mode === 'struk80') {
      document.body.classList.add('printing-receipt-80');
    }

    const cleanup = () => {
      document.body.classList.remove('printing-invoice', 'printing-receipt-58', 'printing-receipt-80');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);

    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1500);
    }, 80);
  }

  // Send WhatsApp message
  sendWhatsApp() {
    if (!this.currentInvoice) return;
    const inv = this.currentInvoice;
    const cleanPhone = (inv.customer_phone || '').replace(/[^0-9]/g, '');
    let formattedPhone = cleanPhone;
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '62' + formattedPhone.slice(1);
    }

    const itemsSummary = (inv.items || [])
      .map(i => `• ${i.name} (${i.qty}x) = ${formatRupiah(i.subtotal)}`)
      .join('%0A');

    const message = `Halo Kak *${inv.customer_name}*,%0A%0ATerima kasih telah berbelanja di *${window.DimzzDB.getSettings().company_name}*.%0A%0A*RINCIAN STRUK ${inv.invoice_no}:*%0ATanggal: ${inv.display_date}%0AStatus: *${inv.payment_status}*%0AMetode Bayar: ${inv.pay_method}%0A%0A${itemsSummary}%0A%0A*Total Bayar: ${formatRupiah(inv.total)}*%0A%0ASalam hangat,%0A*DimzzERP Management*`;

    const waUrl = formattedPhone && formattedPhone.length >= 9
      ? `https://wa.me/${formattedPhone}?text=${message}`
      : `https://wa.me/?text=${message}`;

    window.open(waUrl, '_blank');
  }
}

window.InvoicePrinter = new InvoicePrinter();
