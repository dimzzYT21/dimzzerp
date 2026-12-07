/**
 * DimzzERP Module: Pengaturan Toko & Sinkronisasi Cloud
 * Folder: modules/settings/
 */

window.DimzzApp.registerModule('settings', class {
  renderSettings() {
    const isOwner = window.DimzzAuth.isOwner();
    const restrictedEl = document.getElementById('settings-restricted-message');
    const contentEl = document.getElementById('settings-content-wrapper');

    if (!isOwner) {
      if (restrictedEl) restrictedEl.classList.remove('hidden');
      if (contentEl) contentEl.classList.add('hidden');
      return;
    } else {
      if (restrictedEl) restrictedEl.classList.add('hidden');
      if (contentEl) contentEl.classList.remove('hidden');
    }

    const settings = window.DimzzDB.getSettings();
    const connInfo = window.SheetsSync ? window.SheetsSync.getConnectionInfo() : {
      url: settings.google_sheets_url || '',
      connected: !!settings.google_sheets_connected,
      last_sync: settings.last_sync,
      pending_queue: 0
    };

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && document.activeElement !== el) el.value = val || '';
    };

    setVal('set-company-name', settings.company_name);
    setVal('set-company-address', settings.company_address);
    setVal('set-company-phone', settings.company_phone);
    setVal('set-company-email', settings.company_email);
    setVal('set-invoice-footer', settings.invoice_footer);

    // Jangan timpa input URL saat Owner sedang mengetik perubahan koneksi
    const urlInput = document.getElementById('set-sheets-url');
    const lockBadge = document.getElementById('sheets-url-lock-badge');
    const urlHelper = document.getElementById('sheets-url-helper');
    const connectActions = document.getElementById('sheets-actions-connect');
    const connectedActions = document.getElementById('sheets-actions-connected');
    const connectBtnText = document.getElementById('btn-sheets-connect-text');
    const cancelEditBtn = document.getElementById('btn-sheets-cancel-edit');

    if (urlInput && !this.isEditingSheetsUrl) {
      urlInput.value = connInfo.url || '';
    }

    const isLocked = connInfo.connected && !this.isEditingSheetsUrl;
    if (urlInput) {
      urlInput.readOnly = isLocked;
      if (isLocked) {
        urlInput.classList.add('opacity-75', 'cursor-not-allowed', 'bg-emerald-50/40', 'dark:bg-emerald-950/20', 'border-emerald-200', 'dark:border-emerald-800/60');
      } else {
        urlInput.classList.remove('opacity-75', 'cursor-not-allowed', 'bg-emerald-50/40', 'dark:bg-emerald-950/20', 'border-emerald-200', 'dark:border-emerald-800/60');
      }
    }

    if (lockBadge) {
      lockBadge.classList.toggle('hidden', !isLocked);
    }

    if (urlHelper) {
      if (isLocked) {
        urlHelper.textContent = 'URL koneksi dikunci otomatis agar terus aktif permanen. Klik "Ubah Koneksi" jika ingin mengganti URL atau "Matikan Koneksi" untuk menonaktifkan.';
      } else if (connInfo.connected && this.isEditingSheetsUrl) {
        urlHelper.textContent = 'Masukkan URL Google Apps Script baru lalu klik "Simpan & Sambungkan Ulang", atau klik "Batal Ubah" untuk mempertahankan koneksi lama.';
      } else {
        urlHelper.textContent = 'Dapatkan URL ini dari menu Deploy > New Deployment di Google Apps Script editor Anda.';
      }
    }

    if (connectActions && connectedActions) {
      if (isLocked) {
        connectActions.classList.add('hidden');
        connectedActions.classList.remove('hidden');
      } else {
        connectActions.classList.remove('hidden');
        connectedActions.classList.add('hidden');
        if (connectBtnText) {
          connectBtnText.textContent = this.isEditingSheetsUrl ? 'Simpan & Sambungkan Ulang' : 'Test & Sambungkan Permanen';
        }
        if (cancelEditBtn) {
          if (this.isEditingSheetsUrl) {
            cancelEditBtn.classList.remove('hidden');
            cancelEditBtn.classList.add('inline-flex');
          } else {
            cancelEditBtn.classList.add('hidden');
            cancelEditBtn.classList.remove('inline-flex');
          }
        }
      }
    }

    const syncStatusEl = document.getElementById('settings-sheets-status');
    if (syncStatusEl) {
      if (connInfo.connected) {
        const pendingHtml = connInfo.pending_queue > 0
          ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 bg-amber-100 text-amber-800 rounded-full font-bold text-[11px]">⏳ ${connInfo.pending_queue} antrean sync otomatis</span>`
          : '';
        syncStatusEl.innerHTML = `
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-full font-bold text-xs">
              <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> Terkoneksi Permanen dengan Google Sheets
            </span>
            ${pendingHtml}
            <span class="text-xs text-gray-400">Terakhir sinkron: ${connInfo.last_sync ? new Date(connInfo.last_sync).toLocaleString('id-ID') : '-'}</span>
          </div>
          <p class="text-[11px] text-emerald-600/90 dark:text-emerald-400/90 font-medium">
            <i class="fa-solid fa-shield-halved mr-1"></i> Auto-sync &amp; auto-reconnect aktif terus-menerus hingga Owner sendiri yang mematikan atau mengubah koneksi ini.
          </p>
        `;
      } else {
        syncStatusEl.innerHTML = `
          <span class="inline-flex items-center gap-1.5 px-3 py-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-full font-bold text-xs">
            ○ Menggunakan Database Lokal (Offline / Koneksi Dimatikan)
          </span>
        `;
      }
    }
  }

  saveCompanySettings() {
    if (!window.DimzzAuth.isOwner()) {
      alert('Akses Ditolak: Hanya Owner yang berwenang mengubah profil bisnis!');
      return;
    }
    window.DimzzDB.updateSettings({
      company_name: document.getElementById('set-company-name').value,
      company_address: document.getElementById('set-company-address').value,
      company_phone: document.getElementById('set-company-phone').value,
      company_email: document.getElementById('set-company-email').value,
      invoice_footer: document.getElementById('set-invoice-footer').value
    });
    alert('Pengaturan profil bisnis berhasil disimpan!');
  }

  async testGoogleSheetsConnection() {
    if (!window.DimzzAuth.isOwner()) {
      alert('Akses Ditolak: Hanya Owner yang berwenang mengubah koneksi Google Sheets!');
      return;
    }
    const url = document.getElementById('set-sheets-url').value;
    const btn = document.getElementById('btn-sheets-connect');
    const btnText = document.getElementById('btn-sheets-connect-text');
    const originalText = btnText ? btnText.textContent : 'Test & Sambungkan Permanen';
    if (btn) btn.disabled = true;
    if (btnText) btnText.textContent = 'Menghubungkan...';

    try {
      const res = await window.SheetsSync.testConnection(url);
      this.isEditingSheetsUrl = false;
      this.checkCloudStatus();
      alert('Sukses! ' + res.message);
      this.render();
    } catch (e) {
      alert('Gagal: ' + e.message);
    } finally {
      if (btn) btn.disabled = false;
      if (btnText) btnText.textContent = originalText;
    }
  }

  enableEditGoogleSheetsUrl() {
    if (!window.DimzzAuth.isOwner()) {
      alert('Akses Ditolak: Hanya Owner yang berwenang mengubah koneksi Google Sheets!');
      return;
    }
    this.isEditingSheetsUrl = true;
    this.renderSettings();
    const urlInput = document.getElementById('set-sheets-url');
    if (urlInput) {
      urlInput.focus();
      urlInput.select();
    }
  }

  cancelEditGoogleSheetsUrl() {
    this.isEditingSheetsUrl = false;
    this.renderSettings();
  }

  disconnectGoogleSheets() {
    if (!window.DimzzAuth.isOwner()) {
      alert('Akses Ditolak: Hanya Owner yang berwenang mematikan koneksi Google Sheets!');
      return;
    }
    if (!confirm('Apakah Anda yakin ingin MEMATIKAN koneksi permanen Google Sheets?\n\nSetelah dimatikan, data tidak akan disinkronkan ke Google Sheets hingga Anda menyambungkannya kembali.')) {
      return;
    }
    const res = window.SheetsSync.disconnect(false);
    this.isEditingSheetsUrl = false;
    this.checkCloudStatus();
    alert(res.message);
    this.render();
  }

  copySheetsAutoConnectLink() {
    if (!window.DimzzAuth.isOwner()) {
      alert('Akses Ditolak: Hanya Owner yang dapat menyalin tautan koneksi!');
      return;
    }
    const link = window.SheetsSync.generateAutoConnectLink();
    if (!link) {
      alert('Koneksi Google Sheets belum aktif.');
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).then(() => {
        alert('Link Auto-Connect berhasil disalin!\n\nBuka link ini di HP / browser perangkat lain agar perangkat tersebut langsung terkoneksi permanen ke Google Sheets Anda.');
      }).catch(() => {
        prompt('Salin Link Auto-Connect untuk perangkat lain di bawah ini:', link);
      });
    } else {
      prompt('Salin Link Auto-Connect untuk perangkat lain di bawah ini:', link);
    }
  }

  async pushToGoogleSheets() {
    if (!window.DimzzAuth.isOwner()) {
      alert('Akses Ditolak: Hanya Owner yang berwenang melakukan sinkronisasi data!');
      return;
    }
    if (!confirm('Apakah Anda ingin mengunggah (push) seluruh data lokal DimzzERP ke Google Sheets?')) return;
    try {
      const res = await window.SheetsSync.pushAllToSheets();
      alert('Sukses: ' + res.message);
      this.render();
    } catch (e) {
      alert('Gagal sync: ' + e.message);
    }
  }

  async pullFromGoogleSheets() {
    if (!window.DimzzAuth.isOwner()) {
      alert('Akses Ditolak: Hanya Owner yang berwenang melakukan penarikan data!');
      return;
    }
    if (!confirm('Apakah Anda ingin menarik (pull) data dari Google Sheets dan menimpa database lokal?')) return;
    try {
      const res = await window.SheetsSync.pullAllFromSheets();
      alert('Sukses: ' + res.message);
      this.render();
    } catch (e) {
      alert('Gagal tarik data: ' + e.message);
    }
  }

  async fixSheetsStructure() {
    if (!window.DimzzAuth.isOwner()) {
      alert('Akses Ditolak: Hanya Owner yang berwenang merapikan struktur Google Sheets!');
      return;
    }
    if (!confirm('Apakah Anda ingin merapikan struktur kolom Google Sheets dan memperbaiki baris data yang bergeser?')) return;
    try {
      const res = await window.SheetsSync.fixStructure();
      alert('Sukses: ' + res.message);
      this.render();
    } catch (e) {
      alert('Gagal merapikan Sheets: ' + e.message);
    }
  }

  exportDatabaseBackup() {
    const json = window.DimzzDB.exportJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DimzzERP-Backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  importDatabaseBackup(fileInput) {
    const file = fileInput.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const res = window.DimzzDB.importJSON(e.target.result);
      if (res.success) {
        alert('Database backup berhasil dipulihkan!');
        this.render();
      } else {
        alert('Gagal: ' + res.message);
      }
    };
    reader.readAsText(file);
  }

  resetDatabaseSample() {
    if (!window.DimzzAuth.isOwner()) {
      alert('Akses Ditolak: Hanya Owner yang berwenang mereset database!');
      return;
    }
    if (confirm('PERINGATAN: Apakah Anda yakin ingin mereset database ke Data Awal Sample? Seluruh transaksi yang belum di-backup akan dihapus.')) {
      window.DimzzDB.resetToSample();
      alert('Database berhasil direset ke data sample default!');
      this.render();
    }
  }
});
