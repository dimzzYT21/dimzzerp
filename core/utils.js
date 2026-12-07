/**
 * DimzzERP Shared Utilities
 */

function formatRupiah(amount) {
  const num = Number(amount) || 0;
  return 'Rp ' + num.toLocaleString('id-ID');
}

function formatTanggalIndo(dateVal, createdAt = null) {
  // Gunakan createdAt jika valid agar tanggal & jam akurat sesuai zona waktu lokal (WIB)
  const raw = createdAt || dateVal;
  if (!raw) return '-';

  const d = new Date(raw);
  if (!isNaN(d.getTime())) {
    const tgl = d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
    // Tampilkan jam jika ada informasi waktu nyata (bukan tepat 00:00:00 lokal dari date-only)
    const hasTime = typeof raw === 'string' && raw.includes('T') && !(d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0);
    if (hasTime) {
      const jam = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      return `${tgl}, ${jam}`;
    }
    return tgl;
  }

  return String(dateVal);
}

function getRecordTimestamp(item) {
  if (!item) return 0;
  if (item.created_at) {
    const t = new Date(item.created_at).getTime();
    if (!isNaN(t)) return t;
  }
  if (item.date) {
    const t = new Date(item.date).getTime();
    if (!isNaN(t)) return t;
  }
  return 0;
}

function sortByNewest(list) {
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => {
    const diff = getRecordTimestamp(b) - getRecordTimestamp(a);
    if (diff !== 0) return diff;
    const invA = String(a.invoice_no || a.id || '');
    const invB = String(b.invoice_no || b.id || '');
    return invB.localeCompare(invA);
  });
}

window.formatRupiah = formatRupiah;
window.formatTanggalIndo = formatTanggalIndo;
window.getRecordTimestamp = getRecordTimestamp;
window.sortByNewest = sortByNewest;

// =========================================================================
// GLOBAL POPUP NOTIFICATION MANAGER (Pengganti alert() browser bawaan)
// =========================================================================
class DimzzPopupManager {
  constructor() {
    this.queue = [];
    this.active = null;
    this._nativeAlert = window.alert ? window.alert.bind(window) : null;

    document.addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (e.key === 'Escape') {
        this.close();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.confirm();
      }
    });
  }

  _detectTypeAndTitle(message) {
    const lower = String(message || '').toLowerCase();
    if (/(gagal|error|ditolak|tidak ditemukan|salah|wajib|tidak mencukupi|habis)/.test(lower)) {
      return { type: 'error', title: 'Perhatian / Gagal' };
    }
    if (/(akses dibatasi|peringatan|maaf|kosong|batas stok|belum aktif|belum)/.test(lower)) {
      return { type: 'warning', title: 'Perhatian' };
    }
    if (/(berhasil|sukses|tersimpan|tersinkron|diperbarui|dibuat|disalin|dirapikan|dimatikan)/.test(lower)) {
      return { type: 'success', title: 'Berhasil' };
    }
    return { type: 'info', title: 'Informasi' };
  }

  alert(message, type = null, title = null) {
    const detected = this._detectTypeAndTitle(message);
    this.show({
      type: type || detected.type,
      title: title || detected.title,
      message: String(message ?? ''),
      confirmText: 'OK'
    });
  }

  show(options = {}) {
    const modal = document.getElementById('modal-app-alert');
    if (!modal) {
      if (this._nativeAlert) this._nativeAlert(options.message || '');
      if (typeof options.onConfirm === 'function') options.onConfirm();
      return;
    }

    if (this.active) {
      this.queue.push(options);
      return;
    }

    this.active = options;
    const type = options.type || 'info';
    const title = options.title || 'Informasi';
    const message = options.message || '';
    const confirmText = options.confirmText || 'OK';
    const cancelText = options.cancelText || null;

    const iconWrap = document.getElementById('app-alert-icon-wrap');
    const iconEl = document.getElementById('app-alert-icon');
    const titleEl = document.getElementById('app-alert-title');
    const msgEl = document.getElementById('app-alert-message');
    const btnPrimary = document.getElementById('app-alert-btn-primary');
    const btnSecondary = document.getElementById('app-alert-btn-secondary');

    const styles = {
      success: {
        wrap: 'w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto text-2xl shadow-sm',
        icon: 'fa-solid fa-circle-check',
        btn: 'flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1.5 cursor-pointer'
      },
      error: {
        wrap: 'w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto text-2xl shadow-sm',
        icon: 'fa-solid fa-circle-xmark',
        btn: 'flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-rose-500/20 flex items-center justify-center gap-1.5 cursor-pointer'
      },
      warning: {
        wrap: 'w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto text-2xl shadow-sm',
        icon: 'fa-solid fa-triangle-exclamation',
        btn: 'flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-amber-500/20 flex items-center justify-center gap-1.5 cursor-pointer'
      },
      info: {
        wrap: 'w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto text-2xl shadow-sm',
        icon: 'fa-solid fa-circle-info',
        btn: 'flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-blue-500/20 flex items-center justify-center gap-1.5 cursor-pointer'
      }
    };

    const st = styles[type] || styles.info;
    if (iconWrap) iconWrap.className = st.wrap;
    if (iconEl) iconEl.className = st.icon;
    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;

    if (btnPrimary) {
      btnPrimary.className = st.btn;
      btnPrimary.innerHTML = confirmText;
    }

    if (btnSecondary) {
      if (cancelText) {
        btnSecondary.textContent = cancelText;
        btnSecondary.classList.remove('hidden');
      } else {
        btnSecondary.classList.add('hidden');
      }
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  confirm() {
    const current = this.active;
    this._hideAndNext();
    if (current && typeof current.onConfirm === 'function') {
      current.onConfirm();
    }
  }

  close() {
    const current = this.active;
    this._hideAndNext();
    if (current && typeof current.onClose === 'function') {
      current.onClose();
    }
  }

  _hideAndNext() {
    const modal = document.getElementById('modal-app-alert');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
    this.active = null;
    if (this.queue.length > 0) {
      const next = this.queue.shift();
      setTimeout(() => this.show(next), 60);
    }
  }
}

window.DimzzPopup = new DimzzPopupManager();
window.alert = (msg) => window.DimzzPopup.alert(msg);
