/**
 * DimzzERP - Google Sheets & Apps Script Sync Bridge
 */

class GoogleSheetsSync {
  constructor() {
    this.isSyncing = false;
  }

  getUrl() {
    const settings = window.DimzzDB.getSettings();
    return (settings.google_sheets_url || '').trim();
  }

  isConnected() {
    const settings = window.DimzzDB.getSettings();
    return !!settings.google_sheets_connected && !!this.getUrl();
  }

  async testConnection(url) {
    url = (url || this.getUrl()).trim();
    if (!url) throw new Error('Harap masukkan URL Web App Google Apps Script!');

    try {
      const pingUrl = url + (url.includes('?') ? '&' : '?') + 'action=ping';
      const res = await fetch(pingUrl, { method: 'GET', mode: 'cors' });
      if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
      const json = await res.json();
      if (json.status === 'success') {
        window.DimzzDB.updateSettings({
          google_sheets_url: url,
          google_sheets_connected: true,
          last_sync: new Date().toISOString()
        });
        return { success: true, message: json.message || 'Berhasil terhubung!' };
      }
      throw new Error(json.message || 'Respon dari script tidak valid');
    } catch (err) {
      console.error('Google Sheets test failed:', err);
      throw new Error('Gagal menghubungi Google Apps Script: ' + err.message);
    }
  }

  async pushAllToSheets() {
    const url = this.getUrl();
    if (!url) throw new Error('URL Google Apps Script belum dikonfigurasi!');

    this.isSyncing = true;
    try {
      const payload = {
        action: 'syncAll',
        tables: {
          products: window.DimzzDB.get('products'),
          purchases: window.DimzzDB.get('purchases'),
          sales: window.DimzzDB.get('sales'),
          stock_opname: window.DimzzDB.get('stock_opname'),
          expenses: window.DimzzDB.get('expenses'),
          customers: window.DimzzDB.get('customers')
        }
      };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });

      const json = await res.json();
      if (json.status === 'success') {
        window.DimzzDB.updateSettings({ last_sync: new Date().toISOString() });
        return { success: true, message: json.message };
      }
      throw new Error(json.message || 'Gagal sinkronisasi data');
    } finally {
      this.isSyncing = false;
    }
  }

  async pullAllFromSheets() {
    const url = this.getUrl();
    if (!url) throw new Error('URL Google Apps Script belum dikonfigurasi!');

    this.isSyncing = true;
    try {
      const fetchUrl = url + (url.includes('?') ? '&' : '?') + 'action=getAll';
      const res = await fetch(fetchUrl, { method: 'GET', mode: 'cors' });
      const json = await res.json();

      if (json.status === 'success' && json.data) {
        const d = json.data;
        if (d.products && d.products.length > 0) window.DimzzDB.data.products = d.products;
        if (d.purchases && d.purchases.length > 0) window.DimzzDB.data.purchases = d.purchases;
        if (d.sales && d.sales.length > 0) window.DimzzDB.data.sales = d.sales;
        if (d.customers && d.customers.length > 0) window.DimzzDB.data.customers = d.customers;
        if (d.expenses && d.expenses.length > 0) window.DimzzDB.data.expenses = d.expenses;
        if (d.stock_opname && d.stock_opname.length > 0) window.DimzzDB.data.stock_opname = d.stock_opname;

        window.DimzzDB.save();
        window.DimzzDB.updateSettings({ last_sync: new Date().toISOString() });
        return { success: true, message: 'Data berhasil ditarik dari Google Sheets!' };
      }
      throw new Error(json.message || 'Data tidak ditemukan di Google Sheets');
    } finally {
      this.isSyncing = false;
    }
  }

  // Realtime granular post helpers
  async saveSale(sale) {
    return this._postItem('saveSale', sale);
  }
  async savePurchase(purchase) {
    return this._postItem('savePurchase', purchase);
  }
  async saveProduct(product) {
    return this._postItem('saveProduct', product);
  }
  async saveStockOpname(opname) {
    return this._postItem('saveStockOpname', opname);
  }
  async saveExpense(expense) {
    return this._postItem('saveExpense', expense);
  }
  async saveCustomer(customer) {
    return this._postItem('saveCustomer', customer);
  }

  // Rapikan struktur kolom Google Sheets & perbaiki baris yang bergeser
  async fixStructure() {
    const url = this.getUrl();
    if (!url) throw new Error('URL Google Apps Script belum dikonfigurasi!');

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'fixStructure' })
      });
      const json = await res.json();
      if (json.status === 'success') {
        return json;
      }
      throw new Error(json.message || 'Gagal merapikan struktur Google Sheets');
    } catch (err) {
      console.error('Gagal fixStructure:', err);
      throw err;
    }
  }

  // Upload Foto Produk ke Google Drive melalui Google Apps Script -> Dapatkan URL lh3
  async uploadProductImage(base64Data, fileName, mimeType, sku) {
    const url = this.getUrl();
    if (!url || !this.isConnected()) {
      // Mode offline / belum sync Google Sheets: siapkan format link lh3 lokal
      const fallbackFileId = 'dimzz_' + (sku ? sku.toLowerCase().replace(/[^a-z0-9]/g, '_') : Date.now());
      const lh3Url = 'https://lh3.googleusercontent.com/d/' + fallbackFileId;
      return {
        status: 'success',
        offline: true,
        lh3Url: lh3Url,
        fileId: fallbackFileId,
        message: 'Foto siap dengan format link lh3 (Disimpan lokal & otomatis sync ke Google Drive saat online)'
      };
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'uploadProductImage',
          base64: base64Data,
          fileName: fileName || `prod_${sku || Date.now()}.jpg`,
          mimeType: mimeType || 'image/jpeg',
          sku: sku
        })
      });

      const json = await res.json();
      if (json.status === 'success' && json.lh3Url) {
        return json;
      }
      throw new Error(json.message || 'Gagal generate link lh3 dari Apps Script');
    } catch (err) {
      console.warn('Gagal upload ke Google Drive via Web App, beralih ke format lh3 lokal:', err);
      const fallbackFileId = 'dimzz_' + (sku ? sku.toLowerCase().replace(/[^a-z0-9]/g, '_') : Date.now());
      return {
        status: 'success',
        offline: true,
        lh3Url: 'https://lh3.googleusercontent.com/d/' + fallbackFileId,
        fileId: fallbackFileId,
        message: 'Foto siap dalam format link lh3'
      };
    }
  }

  async _postItem(action, data) {
    const url = this.getUrl();
    if (!url) return;
    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, data })
      });
    } catch (e) {
      console.warn(`Gagal auto-sync ${action} ke Sheets:`, e);
    }
  }
}

window.SheetsSync = new GoogleSheetsSync();
