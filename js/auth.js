/**
 * DimzzERP Authentication & Multi-Role Authorization
 */

const AUTH_STORAGE_KEY = 'DIMZZ_ERP_SESSION_V1';

class DimzzAuth {
  constructor() {
    this.currentUser = this.loadSession();
    this.authListeners = [];
  }

  loadSession() {
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY) || sessionStorage.getItem(AUTH_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Session load error', e);
    }
    return null;
  }

  isAuthenticated() {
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

    const sessionData = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      avatar: user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
      loginTime: new Date().toISOString()
    };

    this.currentUser = sessionData;
    if (rememberMe) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sessionData));
    } else {
      sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sessionData));
    }

    this.notify();
    return { success: true, user: sessionData };
  }

  logout() {
    this.currentUser = null;
    localStorage.removeItem(AUTH_STORAGE_KEY);
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    this.notify();
  }

  subscribe(cb) {
    this.authListeners.push(cb);
    return () => {
      this.authListeners = this.authListeners.filter(l => l !== cb);
    };
  }

  notify() {
    this.authListeners.forEach(cb => {
      try { cb(this.currentUser); } catch (e) { console.error('Auth notify error', e); }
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
