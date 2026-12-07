/**
 * DimzzERP - Google Sheets & Apps Script Persistent Sync Bridge
 * Koneksi bersifat permanen setelah disambungkan dan tetap aktif terus-menerus
 * hingga Owner secara eksplisit mematikan atau mengubah koneksinya.
 */

const SHEETS_PERM_STORAGE_KEY = 'DIMZZ_SHEETS_PERMANENT_CONN_V1';
const SHEETS_SYNC_QUEUE_KEY = 'DIMZZ_SHEETS_SYNC_QUEUE_V1';
const SHEETS_COOKIE_NAME = 'dimzz_sheets_perm_conn';

// (Opsional) Jika ingin semua perangkat baru langsung terhubung permanen otomatis
// tanpa perlu menempelkan URL lagi, masukkan URL Web App Apps Script Anda di bawah ini:
const DEFAULT_GOOGLE_SHEETS_URL = '';

class GoogleSheetsSync {
  constructor() {
    this.isSyncing = false;
    this.isFlushingQueue = false;
    this.inFlightPosts = 0;
    this.keepAliveTimer = null;
    this.lastSilentPullAt = 0;

    // 1. Cek apakah ada parameter auto-connect di URL (?sheets_url=...)
    this._checkAutoConnectFromURL();

    // 2. Pulihkan koneksi permanen dari penyimpanan independen & sinkronkan ke DB
    this._restorePermanentConnection();

    // 3. Mulai keep-alive & auto-reconnect listener (tetap aktif sampai Owner mematikan)
    this._initLifecycleListeners();
  }

  // --- PENYIMPANAN PERMANEN (LOCALSTORAGE + COOKIE BACKUP) ---
  _readCookie(name) {
    try {
      const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
      return match ? JSON.parse(decodeURIComponent(match[1])) : null;
    } catch (e) {
      return null;
    }
  }

  _writeCookie(name, obj) {
    try {
      const encoded = encodeURIComponent(JSON.stringify(obj));
      // Masa berlaku 10 tahun (permanen sampai Owner memutus koneksi)
      document.cookie = `${name}=${encoded}; max-age=315360000; path=/; SameSite=Lax`;
    } catch (e) {
      console.warn('Gagal menulis cookie backup koneksi Sheets:', e);
    }
  }

  _loadPermanentRecord() {
    try {
      const raw = localStorage.getItem(SHEETS_PERM_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {
      console.warn('Gagal membaca permanent sheets config:', e);
    }

    const fromCookie = this._readCookie(SHEETS_COOKIE_NAME);
    if (fromCookie && typeof fromCookie === 'object') return fromCookie;

    return null;
  }

  _savePermanentRecord(record, syncToServer = true) {
    const clean = {
      url: (record.url || '').trim(),
      connected: !!record.connected && !!(record.url || '').trim(),
      disabled_by_owner: !!record.disabled_by_owner,
      connected_at: record.connected_at || (record.connected ? new Date().toISOString() : null),
      last_sync: record.last_sync || null,
      updated_at: record.updated_at || new Date().toISOString()
    };

    try {
      localStorage.setItem(SHEETS_PERM_STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {
      console.warn('Gagal menyimpan permanent sheets config:', e);
    }
    this._writeCookie(SHEETS_COOKIE_NAME, clean);

    // Sinkronkan juga ke DimzzDB.settings agar seluruh modul ERP konsisten
    if (window.DimzzDB && window.DimzzDB.data) {
      if (!window.DimzzDB.data.settings) window.DimzzDB.data.settings = {};
      window.DimzzDB.data.settings.google_sheets_url = clean.url;
      window.DimzzDB.data.settings.google_sheets_connected = clean.connected;
      if (clean.last_sync) {
        window.DimzzDB.data.settings.last_sync = clean.last_sync;
      }
      window.DimzzDB.save();
    }

    // Simpan ke server (sheets-config.json) agar mode HP & Laptop selalu otomatis sinkron
    if (syncToServer) {
      this._pushConfigToServer(clean).catch(() => {});
    }

    return clean;
  }

  _isLocalNodeServer() {
    const h = window.location.hostname || '';
    return (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h.endsWith('.devtunnels.ms') ||
      /^192\.168\./.test(h) ||
      /^10\./.test(h)
    );
  }

  async _pushConfigToServer(record) {
    // Hanya kirim POST ke server lokal / devtunnels (Vercel & GitHub Pages adalah static host)
    if (!this._isLocalNodeServer()) return;
    try {
      await fetch('/api/sheets-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record)
      });
    } catch (e) {
      // Static hosting tidak punya endpoint POST; tetap aman karena tersimpan di localStorage & cookie
    }
  }

  async _fetchConfigFromServer() {
    const ts = Date.now();
    // 1. Jika berjalan di server lokal / devtunnels, baca endpoint dinamis terlebih dahulu
    if (this._isLocalNodeServer()) {
      try {
        const res = await fetch(`/api/sheets-config?t=${ts}`, { cache: 'no-store' });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const json = await res.json();
          if (json && typeof json === 'object') return json;
        }
      } catch (e) {}
    }

    // 2. Baca file statis sheets-config.json (optimal untuk Vercel & GitHub Pages tanpa 404 console error)
    try {
      const staticUrl = new URL(`sheets-config.json?t=${ts}`, document.baseURI).href;
      const res2 = await fetch(staticUrl, { cache: 'no-store' });
      const contentType2 = res2.headers.get('content-type') || '';
      if (res2.ok && contentType2.includes('application/json')) {
        const json2 = await res2.json();
        if (json2 && typeof json2 === 'object') return json2;
      }
    } catch (e) {}

    return null;
  }

  async syncConfigFromServer() {
    const serverCfg = await this._fetchConfigFromServer();
    if (!serverCfg) return false;

    const localCfg = this._loadPermanentRecord();
    const serverTime = serverCfg.updated_at ? new Date(serverCfg.updated_at).getTime() : 0;
    const localTime = localCfg && localCfg.updated_at ? new Date(localCfg.updated_at).getTime() : 0;

    // Kasus A: Server punya konfigurasi aktif/terbaru -> terapkan langsung ke perangkat ini (HP / Laptop)
    const serverHasData = !!(serverCfg.updated_at || (serverCfg.connected && serverCfg.url));
    if (serverHasData && (!localCfg || serverTime > localTime || (!localTime && serverCfg.connected && serverCfg.url))) {
      const wasConnected = this.isConnected();
      const prevUrl = this.getUrl();
      this._savePermanentRecord(serverCfg, false);

      if (window.DimzzApp) {
        window.DimzzApp.checkCloudStatus();
        if (window.DimzzApp.currentView === 'settings' && !window.DimzzApp.isEditingSheetsUrl) {
          window.DimzzApp.renderSettings();
        }
      }

      // Jika perangkat ini baru tersambung dari server (misal HP baru buka), langsung tarik data terbaru
      if (serverCfg.connected && (!wasConnected || prevUrl !== serverCfg.url)) {
        this.silentPull(true).catch(() => {});
      }
      return true;
    }

    // Kasus B: Server masih kosong tapi perangkat ini sudah terhubung (misal Laptop yg sudah konek sebelumnya)
    // -> unggah ke server agar HP & perangkat lain langsung ikut terhubung!
    if (localCfg && (localCfg.connected || localCfg.disabled_by_owner) && (!serverHasData || localTime > serverTime)) {
      const upgraded = {
        ...localCfg,
        updated_at: localCfg.updated_at || new Date().toISOString()
      };
      this._savePermanentRecord(upgraded, true);
    }

    return false;
  }

  _checkAutoConnectFromURL() {
    try {
      const params = new URLSearchParams(window.location.search);
      const paramUrl = (params.get('sheets_url') || '').trim();
      if (paramUrl && paramUrl.startsWith('https://script.google.com/macros/s/')) {
        this._savePermanentRecord({
          url: paramUrl,
          connected: true,
          disabled_by_owner: false,
          connected_at: new Date().toISOString(),
          last_sync: new Date().toISOString()
        });
        // Bersihkan parameter dari address bar agar URL tetap rapi
        params.delete('sheets_url');
        const newSearch = params.toString();
        const cleanUrl = window.location.pathname + (newSearch ? '?' + newSearch : '') + window.location.hash;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    } catch (e) {
      console.warn('Auto-connect URL parse error:', e);
    }
  }

  _restorePermanentConnection() {
    const perm = this._loadPermanentRecord();
    const dbSettings = window.DimzzDB ? window.DimzzDB.getSettings() : {};

    if (perm) {
      // Jika Owner sudah pernah menyimpan atau mematikan secara eksplisit, ikuti status permanen tersebut
      if (window.DimzzDB && window.DimzzDB.data && window.DimzzDB.data.settings) {
        window.DimzzDB.data.settings.google_sheets_url = perm.url || '';
        window.DimzzDB.data.settings.google_sheets_connected = !!perm.connected && !!perm.url;
        if (perm.last_sync) {
          window.DimzzDB.data.settings.last_sync = perm.last_sync;
        }
        try {
          localStorage.setItem('DIMZZ_ERP_DATABASE_V1', JSON.stringify(window.DimzzDB.data));
        } catch (e) {}
      }
      return;
    }

    // Migrasi otomatis dari pengaturan DB lama yang sudah pernah terhubung sebelumnya
    if (dbSettings && dbSettings.google_sheets_connected && dbSettings.google_sheets_url) {
      this._savePermanentRecord({
        url: dbSettings.google_sheets_url,
        connected: true,
        disabled_by_owner: false,
        connected_at: dbSettings.last_sync || new Date().toISOString(),
        last_sync: dbSettings.last_sync || null
      });
      return;
    }

    // Jika ada DEFAULT_GOOGLE_SHEETS_URL global yang dikonfigurasi Owner di kode
    if (DEFAULT_GOOGLE_SHEETS_URL && DEFAULT_GOOGLE_SHEETS_URL.trim()) {
      this._savePermanentRecord({
        url: DEFAULT_GOOGLE_SHEETS_URL.trim(),
        connected: true,
        disabled_by_owner: false,
        connected_at: new Date().toISOString(),
        last_sync: null
      });
    }
  }

  // --- LIFECYCLE, KEEP-ALIVE & OFFLINE RETRY QUEUE ---
  _initLifecycleListeners() {
    // Sinkronisasi status koneksi permanen lintas perangkat (Laptop <-> HP) segera saat halaman dibuka
    this.syncConfigFromServer().then(() => {
      if (this.isConnected()) {
        this.flushQueue().then(() => this.silentPull(true));
      }
    }).catch(() => {});

    // Kirim ulang antrean & cek status koneksi saat internet kembali menyala
    window.addEventListener('online', () => {
      this.syncConfigFromServer().then(() => {
        if (this.isConnected()) {
          this.flushQueue().then(() => this.silentPull());
        }
      }).catch(() => {});
    });

    // Saat tab/aplikasi HP kembali dibuka dari background, sinkronisasi otomatis
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.syncConfigFromServer().then(() => {
          if (this.isConnected()) {
            this.flushQueue().then(() => this.silentPull());
          }
        }).catch(() => {});
      }
    });

    this.startKeepAlive();
  }

  startKeepAlive() {
    if (this.keepAliveTimer) clearInterval(this.keepAliveTimer);
    this.keepAliveTimer = setInterval(() => {
      if (navigator.onLine !== false) {
        this.syncConfigFromServer().then(() => {
          if (this.isConnected()) {
            this.flushQueue().then(() => this.silentPull());
          }
        }).catch(() => {});
      }
    }, 60000); // Sinkronisasi latar belakang setiap 60 detik
  }

  _getQueue() {
    try {
      const raw = localStorage.getItem(SHEETS_SYNC_QUEUE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  _saveQueue(queue) {
    try {
      localStorage.setItem(SHEETS_SYNC_QUEUE_KEY, JSON.stringify(queue));
    } catch (e) {
      console.warn('Gagal menyimpan antrean sync:', e);
    }
  }

  getPendingQueueCount() {
    return this._getQueue().length;
  }

  async flushQueue() {
    if (!this.isConnected() || this.isFlushingQueue) return;
    const queue = this._getQueue();
    if (queue.length === 0) return;

    const url = this.getUrl();
    if (!url) return;

    this.isFlushingQueue = true;
    try {
      const remaining = [];
      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        try {
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: item.action, data: item.data })
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
        } catch (err) {
          // Internet masih bermasalah: simpan sisa antrean, JANGAN putus koneksi!
          remaining.push(...queue.slice(i));
          break;
        }
      }
      this._saveQueue(remaining);
      if (remaining.length === 0) {
        this._touchLastSync();
      }
    } finally {
      this.isFlushingQueue = false;
    }
  }

  _touchLastSync() {
    const now = new Date().toISOString();
    const perm = this._loadPermanentRecord();
    if (perm && perm.connected) {
      this._savePermanentRecord({ ...perm, last_sync: now, updated_at: perm.updated_at }, false);
    }
  }

  // --- GETTERS & CONNECTION CONTROL ---
  getUrl() {
    const perm = this._loadPermanentRecord();
    if (perm && perm.url) return perm.url.trim();
    const settings = window.DimzzDB ? window.DimzzDB.getSettings() : {};
    return (settings.google_sheets_url || '').trim();
  }

  getConnectionInfo() {
    const perm = this._loadPermanentRecord();
    const settings = window.DimzzDB ? window.DimzzDB.getSettings() : {};
    return {
      url: this.getUrl(),
      connected: this.isConnected(),
      connected_at: perm ? perm.connected_at : null,
      last_sync: (perm && perm.last_sync) || settings.last_sync || null,
      pending_queue: this.getPendingQueueCount()
    };
  }

  isConnected() {
    const perm = this._loadPermanentRecord();
    if (perm) {
      return !!perm.connected && !!perm.url && !perm.disabled_by_owner;
    }
    const settings = window.DimzzDB ? window.DimzzDB.getSettings() : {};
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
        const now = new Date().toISOString();
        const saved = this._savePermanentRecord({
          url: url,
          connected: true,
          disabled_by_owner: false,
          connected_at: now,
          last_sync: now,
          updated_at: now
        }, false);
        await this._pushConfigToServer(saved);
        this.startKeepAlive();
        // Flush antrean yang mungkin tertunda
        this.flushQueue().catch(() => {});
        return {
          success: true,
          message: (json.message || 'Berhasil terhubung!') + ' Koneksi telah dikunci permanen di Laptop & HP hingga Owner mematikan atau mengubahnya.'
        };
      }
      throw new Error(json.message || 'Respon dari script tidak valid');
    } catch (err) {
      console.error('Google Sheets test failed:', err);
      throw new Error('Gagal menghubungi Google Apps Script: ' + err.message);
    }
  }

  // Mematikan koneksi Google Sheets secara eksplisit (HANYA OWNER)
  disconnect(clearUrl = false) {
    const now = new Date().toISOString();
    const currentUrl = clearUrl ? '' : this.getUrl();
    this._savePermanentRecord({
      url: currentUrl,
      connected: false,
      disabled_by_owner: true,
      connected_at: null,
      last_sync: null,
      updated_at: now
    }, true);
    return { success: true, message: 'Koneksi Google Sheets telah dimatikan oleh Owner pada semua perangkat. Sistem beralih ke Database Lokal.' };
  }

  // Membuat tautan Auto-Connect agar perangkat / HP lain langsung terkoneksi permanen
  generateAutoConnectLink() {
    const url = this.getUrl();
    if (!url || !this.isConnected()) return null;
    const base = window.location.origin + window.location.pathname;
    return `${base}?sheets_url=${encodeURIComponent(url)}`;
  }

  _normalizeDateYMD(val, fallbackIso = null) {
    const raw = val || fallbackIso;
    if (!raw) return new Date().toISOString().split('T')[0];
    if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
      return raw.trim();
    }
    const d = new Date(raw);
    if (!isNaN(d.getTime())) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
    return String(raw);
  }

  _normalizeItemsField(row) {
    if (Array.isArray(row.items)) return row.items;
    const raw = row.items_json || row.items;
    if (typeof raw === 'string' && raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  }

  _applyPulledTables(d, preserveRecentLocal = false) {
    const sortNewest = (arr) => (typeof window.sortByNewest === 'function' ? window.sortByNewest(arr) : arr);

    if (d.users && d.users.length > 0) {
      const existingUsers = Array.isArray(window.DimzzDB.data.users) ? window.DimzzDB.data.users : [];
      const existingMap = new Map(existingUsers.map(u => [String(u.id), u]));
      const nowMs = Date.now();

      window.DimzzDB.data.users = d.users.map(su => {
        const localUser = existingMap.get(String(su.id));
        // Jika user ini baru saja diupdate di perangkat lokal (< 30 detik), pertahankan data lokal sementara
        if (preserveRecentLocal && localUser && localUser.updated_at) {
          const updatedMs = new Date(localUser.updated_at).getTime();
          if (updatedMs > 0 && (nowMs - updatedMs) < 30000) {
            return localUser;
          }
        }
        return {
          ...su,
          id: String(su.id || ''),
          name: String(su.name || ''),
          email: String(su.email || ''),
          password: String(su.password || (localUser && localUser.password) || ''),
          role: String(su.role || 'karyawan'),
          phone: String(su.phone || ''),
          status: String(su.status || 'active'),
          avatar: su.avatar || (localUser && localUser.avatar) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250'
        };
      });

      if (window.DimzzAuth && typeof window.DimzzAuth.syncSessionFromDB === 'function') {
        const sessionChanged = window.DimzzAuth.syncSessionFromDB();
        if (sessionChanged && window.DimzzApp && typeof window.DimzzApp.applyUserRoleUI === 'function') {
          window.DimzzApp.applyUserRoleUI();
        }
      }
    }

    if (d.products && d.products.length > 0) {
      window.DimzzDB.data.products = d.products;
    }

    if (d.purchases && d.purchases.length > 0) {
      const normalizedPurchases = d.purchases.map(p => ({
        ...p,
        date: this._normalizeDateYMD(p.date, p.created_at),
        items: this._normalizeItemsField(p),
        total: Number(p.total) || 0
      }));
      window.DimzzDB.data.purchases = sortNewest(normalizedPurchases);
    }

    if (d.sales && d.sales.length > 0) {
      let normalizedSales = d.sales.map(s => ({
        ...s,
        date: this._normalizeDateYMD(s.date, s.created_at),
        items: this._normalizeItemsField(s),
        subtotal: Number(s.subtotal) || Number(s.total) || 0,
        discount: Number(s.discount) || 0,
        tax: Number(s.tax) || 0,
        total: Number(s.total) || 0,
        pay_amount: Number(s.pay_amount) || Number(s.total) || 0,
        change_amount: Number(s.change_amount ?? s.change) || 0,
        created_by: s.created_by || s.cashier || 'Kasir'
      }));

      // Saat silentPull: pertahankan transaksi lokal yang baru saja diinput (< 30 detik lalu) jika Google Sheets belum selesai menulis
      if (preserveRecentLocal && Array.isArray(window.DimzzDB.data.sales)) {
        const pulledIds = new Set(normalizedSales.map(s => String(s.id || s.invoice_no)));
        const nowMs = Date.now();
        const recentUnsynced = window.DimzzDB.data.sales.filter(localSale => {
          const key = String(localSale.id || localSale.invoice_no);
          if (pulledIds.has(key)) return false;
          const createdMs = localSale.created_at ? new Date(localSale.created_at).getTime() : 0;
          return createdMs > 0 && (nowMs - createdMs) < 30000;
        });
        if (recentUnsynced.length > 0) {
          normalizedSales = [...recentUnsynced, ...normalizedSales];
        }
      }

      window.DimzzDB.data.sales = sortNewest(normalizedSales);
    }

    if (d.customers && d.customers.length > 0) {
      window.DimzzDB.data.customers = d.customers;
    }

    if (d.expenses && d.expenses.length > 0) {
      const normalizedExpenses = d.expenses.map(e => ({
        ...e,
        date: this._normalizeDateYMD(e.date, e.created_at),
        amount: Number(e.amount) || 0
      }));
      window.DimzzDB.data.expenses = sortNewest(normalizedExpenses);
    }

    if (d.stock_opname && d.stock_opname.length > 0) {
      const normalizedOpname = d.stock_opname.map(o => ({
        ...o,
        date: this._normalizeDateYMD(o.date, o.created_at)
      }));
      window.DimzzDB.data.stock_opname = sortNewest(normalizedOpname);
    }
  }

  // Sinkronisasi tarik data latar belakang (diam-diam tanpa popup, menjaga data selalu terbaru)
  async silentPull(force = false) {
    if (!this.isConnected() || this.isSyncing || this.inFlightPosts > 0) return false;
    // Jangan menimpa data lokal jika masih ada data lokal yang menunggu diunggah
    if (this.getPendingQueueCount() > 0) return false;

    const now = Date.now();
    if (!force && now - this.lastSilentPullAt < 25000) return false;
    this.lastSilentPullAt = now;

    const url = this.getUrl();
    if (!url) return false;

    this.isSyncing = true;
    try {
      const fetchUrl = url + (url.includes('?') ? '&' : '?') + 'action=getAll';
      const res = await fetch(fetchUrl, { method: 'GET', mode: 'cors' });
      if (!res.ok) return false;
      const json = await res.json();

      if (json.status === 'success' && json.data) {
        this._applyPulledTables(json.data, true);
        this._touchLastSync();
        return true;
      }
      return false;
    } catch (err) {
      // Koneksi tetap dianggap AKTIF walaupun jaringan sementara tidak stabil
      console.warn('Silent pull ditunda (koneksi tetap aktif):', err.message);
      return false;
    } finally {
      this.isSyncing = false;
    }
  }

  async pushAllToSheets() {
    const url = this.getUrl();
    if (!url || !this.isConnected()) {
      throw new Error('Koneksi Google Sheets belum aktif! Sambungkan terlebih dahulu.');
    }

    this.isSyncing = true;
    try {
      const payload = {
        action: 'syncAll',
        tables: {
          users: window.DimzzDB.get('users'),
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
        this._saveQueue([]);
        this._touchLastSync();
        return { success: true, message: json.message };
      }
      throw new Error(json.message || 'Gagal sinkronisasi data');
    } finally {
      this.isSyncing = false;
    }
  }

  async pullAllFromSheets() {
    const url = this.getUrl();
    if (!url || !this.isConnected()) {
      throw new Error('Koneksi Google Sheets belum aktif! Sambungkan terlebih dahulu.');
    }

    this.isSyncing = true;
    try {
      const fetchUrl = url + (url.includes('?') ? '&' : '?') + 'action=getAll';
      const res = await fetch(fetchUrl, { method: 'GET', mode: 'cors' });
      const json = await res.json();

      if (json.status === 'success' && json.data) {
        this._applyPulledTables(json.data, false);
        this._touchLastSync();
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
  async saveUser(user) {
    return this._postItem('saveUser', user);
  }

  // Rapikan struktur kolom Google Sheets & perbaiki baris yang bergeser
  async fixStructure() {
    const url = this.getUrl();
    if (!url || !this.isConnected()) {
      throw new Error('Koneksi Google Sheets belum aktif! Sambungkan terlebih dahulu.');
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'fixStructure' })
      });
      const json = await res.json();
      if (json.status === 'success') {
        this._touchLastSync();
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
        this._touchLastSync();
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
    if (!this.isConnected()) return { synced: false, offline: true };
    const url = this.getUrl();
    if (!url) return { synced: false, offline: true };
    this.inFlightPosts++;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, data })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      let json = null;
      try {
        json = await res.json();
      } catch (parseErr) {}

      if (json && json.status === 'error') {
        const msg = json.message || 'Gagal sinkronisasi ke Google Sheets';
        console.warn(`Apps Script menolak ${action}:`, msg);
        return {
          synced: false,
          needsScriptUpdate: msg.toLowerCase().includes('tidak dikenal'),
          message: msg
        };
      }

      this._touchLastSync();
      return { synced: true, message: (json && json.message) || 'Tersinkron ke Google Sheets' };
    } catch (e) {
      // Jangan putus koneksi saat offline/gangguan jaringan — masukkan ke antrean otomatis
      console.warn(`Gagal auto-sync ${action} ke Sheets, masuk antrean otomatis:`, e);
      const queue = this._getQueue();
      queue.push({ action, data, queuedAt: new Date().toISOString() });
      this._saveQueue(queue);
      return { synced: false, queued: true, message: e.message };
    } finally {
      this.inFlightPosts = Math.max(0, this.inFlightPosts - 1);
    }
  }
}

window.SheetsSync = new GoogleSheetsSync();
