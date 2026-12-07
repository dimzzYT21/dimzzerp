/**
 * DimzzERP Authentication, Multi-Role Authorization & 20-Minute Idle Session Timeout
 */

const AUTH_STORAGE_KEY = 'DIMZZ_ERP_SESSION_V1';
const AUTH_LAST_ACTIVITY_KEY = 'DIMZZ_ERP_LAST_ACTIVITY_V1';
const SESSION_TIMEOUT_MS = 20 * 60 * 1000; // 20 menit tidak aktif -> otomatis logout

class DimzzAuth {
  constructor() {
    this.sessionTimeoutMs = SESSION_TIMEOUT_MS;
    this.sessionExpiredReason = null;
    this.authListeners = [];
    this._lastTouchWrite = 0;
    this._idleTimer = null;

    this.currentUser = this.loadSession();
    this._initSessionMonitor();
  }

  _getLastActivityMs(sessionObj = null) {
    try {
      const raw = localStorage.getItem(AUTH_LAST_ACTIVITY_KEY) || sessionStorage.getItem(AUTH_LAST_ACTIVITY_KEY);
      if (raw) {
        const num = Number(raw);
        if (!isNaN(num) && num > 0) return num;
      }
    } catch (e) {}

    const ref = sessionObj || this.currentUser;
    if (ref) {
      if (ref.lastActivity && !isNaN(Number(ref.lastActivity))) return Number(ref.lastActivity);
      if (ref.loginTime) {
        const t = new Date(ref.loginTime).getTime();
        if (!isNaN(t)) return t;
      }
    }
    return 0;
  }

  recordActivity(force = false) {
    if (!this.currentUser) return;
    const now = Date.now();
    if (!force && (now - this._lastTouchWrite) < 5000) return;
    this._lastTouchWrite = now;

    try {
      localStorage.setItem(AUTH_LAST_ACTIVITY_KEY, String(now));
      sessionStorage.setItem(AUTH_LAST_ACTIVITY_KEY, String(now));
    } catch (e) {}

    this._updateSessionTimerUI();
  }

  getRemainingSeconds() {
    if (!this.currentUser) return 0;
    const lastMs = this._getLastActivityMs();
    if (!lastMs) return Math.floor(this.sessionTimeoutMs / 1000);
    const remainingMs = (lastMs + this.sessionTimeoutMs) - Date.now();
    return Math.max(0, Math.ceil(remainingMs / 1000));
  }

  _updateSessionTimerUI() {
    const el = document.getElementById('dropdown-session-timer');
    if (!el || !this.currentUser) return;
    const secs = this.getRemainingSeconds();
    const mins = Math.max(1, Math.ceil(secs / 60));
    el.textContent = `Auto-logout: ${mins} mnt lagi`;
  }

  checkSessionTimeout() {
    if (!this.currentUser) return false;
    const lastMs = this._getLastActivityMs();
    if (lastMs > 0 && (Date.now() - lastMs) >= this.sessionTimeoutMs) {
      this.logout('timeout');
      return true;
    }
    this._updateSessionTimerUI();
    return false;
  }

  _initSessionMonitor() {
    const onUserActivity = () => {
      if (!this.currentUser) return;
      // Cek dulu apakah sudah melewati 20 menit (misal laptop baru bangun dari sleep / HP baru dibuka)
      if (this.checkSessionTimeout()) return;
      this.recordActivity(false);
    };

    ['pointerdown', 'mousedown', 'keydown', 'touchstart', 'scroll', 'mousemove', 'click'].forEach(evt => {
      window.addEventListener(evt, onUserActivity, { passive: true });
    });

    // Cek segera saat tab atau layar HP kembali dibuka dari background
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.checkSessionTimeout();
      }
    });

    window.addEventListener('focus', () => {
      this.checkSessionTimeout();
    });

    // Sinkronisasi logout antar tab browser
    window.addEventListener('storage', (e) => {
      if (e.key === AUTH_STORAGE_KEY && !e.newValue && this.currentUser) {
        this.currentUser = null;
        this.notify('manual');
      }
    });

    // Pengecekan berkala setiap 10 detik untuk auto-logout tepat setelah 20 menit idle
    if (this._idleTimer) clearInterval(this._idleTimer);
    this._idleTimer = setInterval(() => {
      this.checkSessionTimeout();
    }, 10000);
  }

  loadSession() {
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY) || sessionStorage.getItem(AUTH_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        const lastMs = this._getLastActivityMs(parsed);
        // Jika pengguna sudah tidak membuka / tidak aktif >= 20 menit, langsung hapus sesi
        if (lastMs > 0 && (Date.now() - lastMs) >= this.sessionTimeoutMs) {
          localStorage.removeItem(AUTH_STORAGE_KEY);
          sessionStorage.removeItem(AUTH_STORAGE_KEY);
          localStorage.removeItem(AUTH_LAST_ACTIVITY_KEY);
          sessionStorage.removeItem(AUTH_LAST_ACTIVITY_KEY);
          this.sessionExpiredReason = 'timeout';
          return null;
        }
        // Sesi masih valid (< 20 menit), segarkan timestamp aktivitas terakhir
        const now = Date.now();
        localStorage.setItem(AUTH_LAST_ACTIVITY_KEY, String(now));
        sessionStorage.setItem(AUTH_LAST_ACTIVITY_KEY, String(now));
        this._lastTouchWrite = now;
        return parsed;
      }
    } catch (e) {
      console.warn('Session load error', e);
    }
    return null;
  }

  isAuthenticated() {
    if (this.currentUser && this.checkSessionTimeout()) {
      return false;
    }
    return !!this.currentUser;
  }

  getUser() {
    return this.currentUser;
  }

  getRole() {
    return this.currentUser ? this.currentUser.role : null;
  }

  isOwner() {
    return this.currentUser && this.currentUser.role === 'owner';
  }

  isKaryawan() {
    return this.currentUser && this.currentUser.role === 'karyawan';
  }

  login(identifier, password, rememberMe = true) {
    const users = window.DimzzDB.get('users');
    const cleanId = String(identifier).trim().toLowerCase();

    const user = users.find(u =>
      (u.email.toLowerCase() === cleanId || u.id.toLowerCase() === cleanId) &&
      u.password === password
    );

    if (!user) {
      return { success: false, message: 'Email/ID atau password salah!' };
    }

    if (user.status !== 'active') {
      return { success: false, message: 'Akun ini dinonaktifkan oleh Administrator.' };
    }

    const now = Date.now();
    const sessionData = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      avatar: user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
      loginTime: new Date(now).toISOString(),
      lastActivity: now
    };

    this.sessionExpiredReason = null;
    this.currentUser = sessionData;
    if (rememberMe) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sessionData));
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sessionData));
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }

    this.recordActivity(true);
    this.notify('login');
    return { success: true, user: sessionData };
  }

  updateCurrentUser(updates) {
    if (!this.currentUser) return { success: false, message: 'Belum login.' };

    const existingDbUser = window.DimzzDB ? window.DimzzDB.findById('users', this.currentUser.id, 'id') : null;
    const nowIso = new Date().toISOString();

    const dbUpdates = {
      name: (updates.name || this.currentUser.name).trim(),
      email: (updates.email || this.currentUser.email).trim(),
      phone: (updates.phone || '').trim(),
      avatar: (updates.avatar || this.currentUser.avatar || '').trim(),
      updated_at: nowIso
    };
    if (updates.password && updates.password.trim()) {
      dbUpdates.password = updates.password.trim();
    }

    let updatedDbUser = null;
    if (window.DimzzDB) {
      if (existingDbUser) {
        updatedDbUser = window.DimzzDB.update('users', this.currentUser.id, dbUpdates, 'id');
      } else {
        updatedDbUser = window.DimzzDB.insert('users', {
          id: this.currentUser.id,
          role: this.currentUser.role,
          status: 'active',
          password: dbUpdates.password || '',
          created_at: nowIso,
          ...dbUpdates
        });
      }
    }

    this.currentUser = {
      ...this.currentUser,
      name: dbUpdates.name,
      email: dbUpdates.email,
      phone: dbUpdates.phone,
      avatar: dbUpdates.avatar || this.currentUser.avatar
    };

    try {
      if (localStorage.getItem(AUTH_STORAGE_KEY)) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(this.currentUser));
      } else {
        sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(this.currentUser));
      }
    } catch (e) {
      console.warn('Gagal memperbarui sesi lokal:', e);
    }

    return {
      success: true,
      user: this.currentUser,
      dbUser: updatedDbUser || {
        ...this.currentUser,
        password: (existingDbUser && existingDbUser.password) || dbUpdates.password || '',
        status: (existingDbUser && existingDbUser.status) || 'active',
        created_at: (existingDbUser && existingDbUser.created_at) || nowIso,
        updated_at: nowIso
      }
    };
  }

  syncSessionFromDB() {
    if (!this.currentUser || !window.DimzzDB) return false;
    const dbUser = window.DimzzDB.findById('users', this.currentUser.id, 'id');
    if (!dbUser) return false;

    const changed =
      dbUser.name !== this.currentUser.name ||
      dbUser.email !== this.currentUser.email ||
      (dbUser.phone || '') !== (this.currentUser.phone || '') ||
      (dbUser.avatar && dbUser.avatar !== this.currentUser.avatar);

    if (!changed) return false;

    this.currentUser = {
      ...this.currentUser,
      name: dbUser.name || this.currentUser.name,
      email: dbUser.email || this.currentUser.email,
      phone: dbUser.phone || '',
      avatar: dbUser.avatar || this.currentUser.avatar
    };

    try {
      if (localStorage.getItem(AUTH_STORAGE_KEY)) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(this.currentUser));
      } else {
        sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(this.currentUser));
      }
    } catch (e) {}

    return true;
  }

  logout(reason = 'manual') {
    this.currentUser = null;
    this.sessionExpiredReason = reason === 'timeout' ? 'timeout' : null;
    localStorage.removeItem(AUTH_STORAGE_KEY);
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    localStorage.removeItem(AUTH_LAST_ACTIVITY_KEY);
    sessionStorage.removeItem(AUTH_LAST_ACTIVITY_KEY);
    this.notify(reason);
  }

  subscribe(cb) {
    this.authListeners.push(cb);
    return () => {
      this.authListeners = this.authListeners.filter(l => l !== cb);
    };
  }

  notify(reason = '') {
    this.authListeners.forEach(cb => {
      try { cb(this.currentUser, reason); } catch (e) { console.error('Auth notify error', e); }
    });
  }

  // Quick fill helper for testing
  fillDemoCredentials(role) {
    if (role === 'owner') {
      return { email: 'owner@dimzzerp.com', password: 'dimzz123' };
    } else {
      return { email: 'kasir@dimzzerp.com', password: 'kasir123' };
    }
  }
}

window.DimzzAuth = new DimzzAuth();
