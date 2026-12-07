/**
 * DimzzERP - Core Router & Lazy Module Loader
 * Mengatur navigasi antar menu, autentikasi UI, tema, serta pemuatan modul HTML & JS secara dinamis (lazy-load).
 */

const MODULE_SCRIPT_DEPS = {
  dashboard: ['reports', 'inventory', 'pos']
};

class DimzzApp {
  constructor() {
    this.currentView = 'landing';
    this.trendChart = null;
    this.donutChart = null;
    this.consumerCart = [];
    this.landingCategoryFilter = 'ALL';
    this.landingSearchQuery = '';
    this.isEditingSheetsUrl = false;

    this.loadedTemplates = new Set();
    this.loadedScripts = new Set();
    this.registeredModules = new Set();
    this._templatePromises = new Map();
    this._scriptPromises = new Map();

    this.init();
  }

  init() {
    // 1. Setup Global UI Events & Theme terlebih dahulu
    this.setupEvents();
    this.initTheme();

    // 2. Subscribe to DB & Auth changes
    window.DimzzDB.subscribe(() => {
      this.render();
    });

    window.DimzzAuth.subscribe((user, reason) => {
      if (!user) {
        this.applyUnauthenticatedUI();
        this.navigate('landing');
        if (reason === 'timeout') {
          this.showLoginModal(true);
        } else {
          this.hideLoginModal();
        }
      } else {
        this.hideLoginModal();
        this.applyUserRoleUI();
        this.navigate('dashboard');
      }
    });

    // 3. Check Auth state: Pengunjung pertama kali diarahkan ke Landing Page Menu Konsumen
    if (!window.DimzzAuth.isAuthenticated()) {
      const wasTimedOut = window.DimzzAuth.sessionExpiredReason === 'timeout';
      this.applyUnauthenticatedUI();
      this.navigate('landing');
      if (wasTimedOut) {
        this.showLoginModal(true);
      } else {
        this.hideLoginModal();
      }
    } else {
      this.hideLoginModal();
      this.applyUserRoleUI();
      this.navigate('dashboard');
    }

    this.checkCloudStatus();
  }

  // =========================================================================
  // LAZY MODULE LOADER (TAHAN GANGGUAN JARINGAN HP / TABLET / DEVTUNNELS)
  // =========================================================================
  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  _resolveAssetUrl(relativePath) {
    try {
      const clean = relativePath.replace(/^\/+/, '');
      // Gunakan document.baseURI agar bekerja mulus di Vercel root maupun GitHub Pages subpath
      const base = document.baseURI || (window.location.origin + '/');
      return new URL(clean, base).href;
    } catch (e) {
      return relativePath;
    }
  }

  _xhrGetText(url) {
    return new Promise((resolve, reject) => {
      try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.withCredentials = true;
        xhr.timeout = 12000;
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300 && xhr.responseText) {
            resolve(xhr.responseText);
          } else {
            reject(new Error(`HTTP ${xhr.status || 'Network Error'}`));
          }
        };
        xhr.onerror = () => reject(new Error('Koneksi jaringan terputus'));
        xhr.ontimeout = () => reject(new Error('Koneksi lambat (timeout)'));
        xhr.send();
      } catch (e) {
        reject(e);
      }
    });
  }

  async _fetchTextWithRetry(relativePath, maxAttempts = 3) {
    const baseUrl = this._resolveAssetUrl(relativePath);
    let lastError = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const url = attempt === 1 ? baseUrl : `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}retry=${Date.now()}`;
      try {
        const res = await fetch(url, {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-cache'
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        if (text && text.trim().length > 0) return text;
        throw new Error('Respon kosong');
      } catch (fetchErr) {
        lastError = fetchErr;
        // Fallback ke XMLHttpRequest (sering berhasil di browser HP / DevTunnels saat fetch() gagal)
        try {
          const xhrText = await this._xhrGetText(url);
          if (xhrText && xhrText.trim().length > 0) return xhrText;
        } catch (xhrErr) {
          lastError = xhrErr;
        }
        if (attempt < maxAttempts) {
          await this._sleep(attempt * 350);
        }
      }
    }

    throw lastError || new Error('Gagal terhubung ke server');
  }

  registerModule(name, ModuleClassOrObj) {
    const bindMethod = (key, fn) => {
      // Pastikan template HTML modul (termasuk modal-nya) sudah terpasang sebelum fungsi open*Modal dijalankan
      if (key.startsWith('open')) {
        this[key] = (...args) => {
          if (!this.loadedTemplates.has(name)) {
            return this.loadTemplate(name).then(() => fn.apply(this, args));
          }
          return fn.apply(this, args);
        };
      } else {
        this[key] = fn.bind(this);
      }
    };

    if (typeof ModuleClassOrObj === 'function') {
      const proto = ModuleClassOrObj.prototype;
      Object.getOwnPropertyNames(proto).forEach(key => {
        if (key !== 'constructor' && typeof proto[key] === 'function') {
          bindMethod(key, proto[key]);
        }
      });
    } else if (ModuleClassOrObj && typeof ModuleClassOrObj === 'object') {
      Object.keys(ModuleClassOrObj).forEach(key => {
        const val = ModuleClassOrObj[key];
        if (typeof val === 'function') {
          bindMethod(key, val);
        } else {
          this[key] = val;
        }
      });
    }
    this.registeredModules.add(name);
  }

  async loadTemplate(name) {
    if (this.loadedTemplates.has(name)) return;
    if (this._templatePromises.has(name)) return this._templatePromises.get(name);

    const cacheKey = `DIMZZ_MOD_TPL_V5_${name}`;
    const promise = (async () => {
      let html = '';
      try {
        html = await this._fetchTextWithRetry(`modules/${name}/${name}.html`, 3);
        // Validasi agar bukan halaman HTML fallback penuh index.html
        if (html.includes('<!DOCTYPE html>') || !html.includes(`id="view-${name}"`)) {
          throw new Error(`Template modul "${name}" tidak valid`);
        }
        try { localStorage.setItem(cacheKey, html); } catch (e) {}
      } catch (networkErr) {
        // Fallback ke cache lokal jika HP/tablet sempat putus sinyal atau tunnel sleep
        const cached = (() => {
          try { return localStorage.getItem(cacheKey); } catch (e) { return null; }
        })();
        if (cached && cached.includes(`id="view-${name}"`)) {
          console.warn(`Menggunakan cache lokal untuk modul "${name}":`, networkErr.message);
          html = cached;
        } else {
          throw networkErr;
        }
      }

      const tpl = document.createElement('template');
      tpl.innerHTML = html.trim();

      const viewsRoot = document.getElementById('app-views-container');
      const modalsRoot = document.getElementById('app-modals-container');

      const nodes = Array.from(tpl.content.children);
      nodes.forEach(node => {
        // Hindari duplikasi elemen jika ID sudah ada di DOM
        if (node.id && document.getElementById(node.id)) return;
        if (node.tagName === 'SECTION' && node.classList.contains('view-container')) {
          if (node.id !== `view-${this.currentView}`) {
            node.classList.add('hidden');
          }
          if (viewsRoot) viewsRoot.appendChild(node);
        } else {
          if (modalsRoot) modalsRoot.appendChild(node);
        }
      });

      this.loadedTemplates.add(name);
      this.applyRoleVisibility();
    })();

    this._templatePromises.set(name, promise);
    try {
      await promise;
    } catch (err) {
      this._templatePromises.delete(name);
      throw err;
    }
  }

  async loadScript(name) {
    if (this.loadedScripts.has(name)) return;
    if (this._scriptPromises.has(name)) return this._scriptPromises.get(name);

    const loadOnce = (attempt) => new Promise((resolve, reject) => {
      const baseUrl = this._resolveAssetUrl(`modules/${name}/${name}.js`);
      const src = attempt === 1 ? baseUrl : `${baseUrl}?retry=${Date.now()}`;
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => {
        this.loadedScripts.add(name);
        resolve();
      };
      script.onerror = () => {
        script.remove();
        reject(new Error(`Gagal memuat script modul "${name}"`));
      };
      document.body.appendChild(script);
    });

    const promise = (async () => {
      let lastErr = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await loadOnce(attempt);
          return;
        } catch (err) {
          lastErr = err;
          if (attempt < 3) await this._sleep(attempt * 350);
        }
      }
      throw lastErr;
    })();

    this._scriptPromises.set(name, promise);
    try {
      await promise;
    } catch (err) {
      this._scriptPromises.delete(name);
      throw err;
    }
  }

  async loadModule(name) {
    const deps = MODULE_SCRIPT_DEPS[name] || [];
    // Muat template & script utama terlebih dahulu, lalu dependensi secara lembut agar ramah jaringan HP/DevTunnels
    await this.loadTemplate(name);
    await this.loadScript(name);
    for (const dep of deps) {
      await this.loadScript(dep);
    }
  }

  // Pre-cache modul utama navigasi HP di latar belakang agar perpindahan tab di HP/Tablet instan tanpa gagal
  _prewarmCoreModules() {
    if (this._prewarming) return;
    this._prewarming = true;
    const queue = window.DimzzAuth.isAuthenticated()
      ? ['landing', 'dashboard', 'pos', 'inventory', 'crm']
      : ['landing'];

    (async () => {
      for (const mod of queue) {
        if (!this.loadedTemplates.has(mod) || !this.loadedScripts.has(mod)) {
          try {
            await this.loadModule(mod);
          } catch (e) {}
          await this._sleep(300);
        }
      }
    })();
  }

  // Cross-module lazy stubs (digantikan otomatis saat modul masing-masing selesai dimuat)
  async openConsumerCheckoutModal(...args) {
    await this.loadModule('landing');
    if (this.registeredModules.has('landing')) return this.openConsumerCheckoutModal(...args);
  }
  async openCustomerModal(...args) {
    await this.loadModule('crm');
    if (this.registeredModules.has('crm')) return this.openCustomerModal(...args);
  }
  async openPurchaseModalForSKU(...args) {
    await this.loadModule('purchases');
    if (this.registeredModules.has('purchases')) return this.openPurchaseModalForSKU(...args);
  }
  async openProductModal(...args) {
    await this.loadModule('inventory');
    if (this.registeredModules.has('inventory')) return this.openProductModal(...args);
  }
  async openStockOpnameModal(...args) {
    await this.loadModule('inventory');
    if (this.registeredModules.has('inventory')) return this.openStockOpnameModal(...args);
  }
  async openAddExpenseModal(...args) {
    await this.loadModule('reports');
    if (this.registeredModules.has('reports')) return this.openAddExpenseModal(...args);
  }
  async openAddUserModal(...args) {
    await this.loadModule('users');
    if (this.registeredModules.has('users')) return this.openAddUserModal(...args);
  }
  updateConsumerCartUI() {
    // Akan digantikan oleh modules/landing/landing.js setelah modul landing dimuat
  }

  // =========================================================================
  // GLOBAL EVENTS, THEME, AUTH & NAVIGATION
  // =========================================================================
  setupEvents() {
    // Navigation items (Sidebar & Mobile Bottom Nav)
    document.querySelectorAll('[data-nav]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const view = btn.getAttribute('data-nav');
        this.navigate(view);
      });
    });

    // Logout (Desktop Sidebar)
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        this.logout();
      });
    }

    // Theme toggle
    const themeBtn = document.getElementById('btn-toggle-theme');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        this.toggleTheme();
      });
    }

    // Global Search
    const searchInput = document.getElementById('global-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const val = e.target.value;
        if (this.currentView === 'landing' && typeof this.renderLanding === 'function') {
          this.landingSearchQuery = val;
          this.renderLanding();
        } else if (this.currentView === 'inventory' && window.ProductManager && typeof this.renderInventory === 'function') {
          window.ProductManager.searchQuery = val;
          this.renderInventory();
        } else if (this.currentView === 'crm' && window.CRMManager && typeof this.renderCRM === 'function') {
          window.CRMManager.searchQuery = val;
          this.renderCRM();
        } else if (this.currentView === 'pos' && typeof this.renderPOSProducts === 'function') {
          this.renderPOSProducts(val);
        }
      });
    }

    // Tutup Profile Dropdown jika klik di luar area profil atau tekan tombol Escape
    document.addEventListener('click', (e) => {
      const container = document.getElementById('header-user-container');
      const menu = document.getElementById('profile-dropdown-menu');
      if (menu && !menu.classList.contains('hidden') && container && !container.contains(e.target)) {
        this.closeProfileDropdown();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeProfileDropdown();
        this.closeModal('modal-logout-confirm');
      }
    });
  }

  initTheme() {
    const savedTheme = localStorage.getItem('DIMZZ_THEME') || 'light';
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
      this.updateThemeIcon(true);
    } else {
      document.documentElement.classList.remove('dark');
      this.updateThemeIcon(false);
    }
  }

  toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('DIMZZ_THEME', isDark ? 'dark' : 'light');
    this.updateThemeIcon(isDark);
  }

  updateThemeIcon(isDark) {
    const icon = document.getElementById('theme-icon');
    if (icon) {
      icon.className = isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon text-slate-600';
    }
    const loginIcon = document.getElementById('login-theme-icon');
    const loginText = document.getElementById('login-theme-text');
    if (loginIcon) {
      loginIcon.className = isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon text-blue-600';
    }
    if (loginText) {
      loginText.textContent = isDark ? 'Mode Terang' : 'Mode Gelap';
    }
  }

  // Fitur Lihat Password Sekejap (1-Klik muncul 2.5 detik lalu sembunyi otomatis)
  peekPassword() {
    const input = document.getElementById('login-password');
    const icon = document.getElementById('btn-peek-password-icon');
    const toast = document.getElementById('peek-toast');
    if (!input) return;

    if (input.type === 'password') {
      input.type = 'text';
      if (icon) {
        icon.className = 'fa-regular fa-eye text-blue-600 dark:text-blue-400';
      }
      if (toast) {
        toast.classList.remove('opacity-0', 'pointer-events-none');
        toast.classList.add('opacity-100');
      }

      if (this.peekTimer) clearTimeout(this.peekTimer);
      this.peekTimer = setTimeout(() => {
        input.type = 'password';
        if (icon) {
          icon.className = 'fa-regular fa-eye-slash text-gray-400';
        }
        if (toast) {
          toast.classList.remove('opacity-100');
          toast.classList.add('opacity-0', 'pointer-events-none');
        }
      }, 2500);
    } else {
      input.type = 'password';
      if (icon) {
        icon.className = 'fa-regular fa-eye-slash text-gray-400';
      }
      if (toast) {
        toast.classList.remove('opacity-100');
        toast.classList.add('opacity-0', 'pointer-events-none');
      }
      if (this.peekTimer) clearTimeout(this.peekTimer);
    }
  }

  handleLogoClick() {
    if (window.DimzzAuth.isAuthenticated()) {
      this.navigate('dashboard');
    } else {
      this.navigate('landing');
    }
  }

  logout() {
    this.closeProfileDropdown();
    const user = window.DimzzAuth.getUser();
    const nameEl = document.getElementById('logout-confirm-username');
    if (nameEl) {
      nameEl.textContent = user ? user.name : 'Anda';
    }
    const modal = document.getElementById('modal-logout-confirm');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    } else {
      window.DimzzAuth.logout('manual');
    }
  }

  confirmLogout() {
    this.closeModal('modal-logout-confirm');
    window.DimzzAuth.logout('manual');
  }

  async navigate(viewName) {
    // Jika belum login dan ingin membuka halaman selain landing, tampilkan modal login
    if (viewName !== 'landing' && !window.DimzzAuth.isAuthenticated()) {
      this.showLoginModal();
      return;
    }

    // Role check for owner-only pages: reports, users, settings
    if ((viewName === 'reports' || viewName === 'users' || viewName === 'settings') && !window.DimzzAuth.isOwner()) {
      alert('Akses Dibatasi: Menu ini hanya dapat diakses oleh Owner / Pemilik Usaha!');
      return;
    }

    if (viewName !== 'settings') {
      this.isEditingSheetsUrl = false;
    }

    this.currentView = viewName;

    // Update active nav button segera untuk responsivitas instan
    document.querySelectorAll('[data-nav]').forEach(btn => {
      const v = btn.getAttribute('data-nav');
      if (v === viewName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // Hapus banner error retry sebelumnya jika ada
    const oldErrBanner = document.getElementById('module-error-retry');
    if (oldErrBanner) oldErrBanner.remove();

    // Tampilkan indikator loading ringan jika modul belum pernah dimuat
    const loaderEl = document.getElementById('module-loading-indicator');
    const needsLoad = !this.loadedTemplates.has(viewName) || !this.loadedScripts.has(viewName);
    if (needsLoad && loaderEl) loaderEl.classList.remove('hidden');

    try {
      await this.loadModule(viewName);
    } catch (err) {
      console.error('Module load error:', err);
      if (loaderEl) loaderEl.classList.add('hidden');
      const viewsRoot = document.getElementById('app-views-container');
      if (viewsRoot) {
        document.querySelectorAll('.view-container').forEach(el => el.classList.add('hidden'));
        const errBox = document.createElement('div');
        errBox.id = 'module-error-retry';
        errBox.className = 'dimzz-card p-6 max-w-md mx-auto my-10 text-center space-y-3';
        errBox.innerHTML = `
          <div class="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-500 flex items-center justify-center mx-auto text-xl">
            <i class="fa-solid fa-wifi"></i>
          </div>
          <h3 class="text-base font-extrabold text-gray-900 dark:text-white">Koneksi Sementara Terganggu</h3>
          <p class="text-xs text-gray-500 dark:text-gray-400">Halaman menu belum termuat sempurna (${err.message || 'Jaringan terputus'}). Pastikan jaringan aktif lalu coba lagi.</p>
          <div class="flex items-center justify-center gap-2 pt-2">
            <button type="button" onclick="window.DimzzApp.navigate('${viewName}')" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-sm">
              <i class="fa-solid fa-rotate-right mr-1"></i> Coba Lagi
            </button>
            <button type="button" onclick="window.location.reload()" class="px-4 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold transition">
              Muat Ulang App
            </button>
          </div>
        `;
        viewsRoot.appendChild(errBox);
      }
      return;
    } finally {
      if (loaderEl) loaderEl.classList.add('hidden');
    }

    // Jika user sudah pindah klik ke view lain saat proses fetch selesai, batalkan render lama
    if (this.currentView !== viewName) return;

    // Hide all view containers
    document.querySelectorAll('.view-container').forEach(el => el.classList.add('hidden'));

    // Show selected view container
    const target = document.getElementById(`view-${viewName}`);
    if (target) {
      target.classList.remove('hidden');
    }

    // Render view content
    this.render();

    // Update floating cart pill visibility
    this.updateConsumerCartUI();

    // Pre-cache modul utama di latar belakang agar pindah tab di HP/Tablet instan
    setTimeout(() => this._prewarmCoreModules(), 800);
  }

  applyRoleVisibility() {
    const isAuth = window.DimzzAuth.isAuthenticated();
    const isOwner = window.DimzzAuth.isOwner();

    document.querySelectorAll('.auth-only').forEach(el => {
      el.classList.toggle('hidden', !isAuth);
    });

    document.querySelectorAll('.owner-only').forEach(el => {
      if (isAuth && isOwner) {
        el.classList.remove('hidden', 'opacity-40', 'cursor-not-allowed', 'pointer-events-none');
      } else {
        el.classList.add('hidden');
      }
    });
  }

  applyUnauthenticatedUI() {
    this.applyRoleVisibility();

    const headerLoginBtn = document.getElementById('btn-header-login');
    const sidebarLoginBtn = document.getElementById('btn-sidebar-login');
    const bottomLoginBtn = document.getElementById('btn-bottom-login');
    const logoutBtn = document.getElementById('btn-logout');
    const bottomLogoutBtn = document.getElementById('btn-bottom-logout');
    const userContainer = document.getElementById('header-user-container');

    if (headerLoginBtn) headerLoginBtn.classList.remove('hidden');
    if (sidebarLoginBtn) sidebarLoginBtn.classList.remove('hidden');
    if (bottomLoginBtn) bottomLoginBtn.classList.remove('hidden');
    if (logoutBtn) logoutBtn.classList.add('hidden');
    if (bottomLogoutBtn) bottomLogoutBtn.classList.add('hidden');
    if (userContainer) {
      userContainer.classList.add('hidden');
      userContainer.classList.remove('flex');
    }
    this.closeProfileDropdown();
  }

  applyUserRoleUI() {
    const user = window.DimzzAuth.getUser();
    if (!user) {
      this.applyUnauthenticatedUI();
      return;
    }

    const isOwner = user.role === 'owner';
    this.applyRoleVisibility();

    const headerLoginBtn = document.getElementById('btn-header-login');
    const sidebarLoginBtn = document.getElementById('btn-sidebar-login');
    const bottomLoginBtn = document.getElementById('btn-bottom-login');
    const logoutBtn = document.getElementById('btn-logout');
    const bottomLogoutBtn = document.getElementById('btn-bottom-logout');
    const userContainer = document.getElementById('header-user-container');

    if (headerLoginBtn) headerLoginBtn.classList.add('hidden');
    if (sidebarLoginBtn) sidebarLoginBtn.classList.add('hidden');
    if (bottomLoginBtn) bottomLoginBtn.classList.add('hidden');
    if (logoutBtn) logoutBtn.classList.remove('hidden');
    if (bottomLogoutBtn) bottomLogoutBtn.classList.remove('hidden');
    if (userContainer) {
      userContainer.classList.remove('hidden');
      userContainer.classList.add('flex');
    }

    const headerUserName = document.getElementById('header-user-name');
    const headerUserRole = document.getElementById('header-user-role');
    const headerUserAvatar = document.getElementById('header-user-avatar');
    const dropName = document.getElementById('dropdown-user-name');
    const dropEmail = document.getElementById('dropdown-user-email');
    const dropRole = document.getElementById('dropdown-user-role');

    const roleLabel = isOwner ? 'Owner / Pemilik' : 'Kasir / Karyawan';
    const roleClass = isOwner ? 'badge badge-purple' : 'badge badge-info';

    if (headerUserName) headerUserName.textContent = user.name;
    if (headerUserRole) {
      headerUserRole.textContent = roleLabel;
      headerUserRole.className = `${roleClass} text-[10px] mt-0.5`;
    }
    if (headerUserAvatar && user.avatar) {
      headerUserAvatar.src = user.avatar;
    }
    if (dropName) dropName.textContent = user.name;
    if (dropEmail) dropEmail.textContent = user.email || '-';
    if (dropRole) {
      dropRole.textContent = roleLabel;
      dropRole.className = `${roleClass} text-[9px] mt-1.5`;
    }

    if (!isOwner && (this.currentView === 'settings' || this.currentView === 'reports' || this.currentView === 'users')) {
      this.navigate('dashboard');
    }
  }

  toggleProfileDropdown(event) {
    if (event) event.stopPropagation();
    const menu = document.getElementById('profile-dropdown-menu');
    const chevron = document.getElementById('profile-dropdown-chevron');
    if (!menu) return;
    const willOpen = menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !willOpen);
    if (chevron) {
      chevron.classList.toggle('rotate-180', willOpen);
    }
    if (willOpen && window.DimzzAuth && typeof window.DimzzAuth._updateSessionTimerUI === 'function') {
      window.DimzzAuth._updateSessionTimerUI();
    }
  }

  closeProfileDropdown() {
    const menu = document.getElementById('profile-dropdown-menu');
    const chevron = document.getElementById('profile-dropdown-chevron');
    if (menu) menu.classList.add('hidden');
    if (chevron) chevron.classList.remove('rotate-180');
  }

  openProfileModal() {
    this.closeProfileDropdown();
    const user = window.DimzzAuth.getUser();
    if (!user) {
      this.showLoginModal();
      return;
    }

    const isOwner = user.role === 'owner';
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    };
    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    const avatarPreview = document.getElementById('profile-modal-avatar-preview');
    if (avatarPreview) {
      avatarPreview.src = user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250';
    }
    setText('profile-modal-name-display', user.name);
    setText('profile-modal-id-display', `ID: ${user.id || '-'}`);
    const roleBadge = document.getElementById('profile-modal-role-badge');
    if (roleBadge) {
      roleBadge.textContent = isOwner ? 'Owner / Pemilik' : 'Kasir / Karyawan';
      roleBadge.className = isOwner ? 'badge badge-purple text-[10px] mt-1' : 'badge badge-info text-[10px] mt-1';
    }

    setVal('profile-input-name', user.name);
    setVal('profile-input-email', user.email);
    setVal('profile-input-phone', user.phone);
    setVal('profile-input-avatar', user.avatar);
    setVal('profile-input-password', '');

    const modal = document.getElementById('modal-user-profile');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  async saveOwnProfileFromForm() {
    const name = (document.getElementById('profile-input-name')?.value || '').trim();
    const email = (document.getElementById('profile-input-email')?.value || '').trim();
    const phone = (document.getElementById('profile-input-phone')?.value || '').trim();
    const avatar = (document.getElementById('profile-input-avatar')?.value || '').trim();
    const password = (document.getElementById('profile-input-password')?.value || '').trim();

    if (!name || !email) {
      alert('Nama lengkap dan email wajib diisi!');
      return;
    }

    const res = window.DimzzAuth.updateCurrentUser({ name, email, phone, avatar, password });
    if (!res.success) {
      alert('Gagal memperbarui profil: ' + (res.message || 'Terjadi kesalahan'));
      return;
    }

    this.applyUserRoleUI();
    this.render();

    // Langsung sinkronkan perubahan profil ke sheet 'Users' di Google Sheets
    const saveBtn = document.getElementById('btn-save-own-profile');
    const originalBtnHtml = saveBtn ? saveBtn.innerHTML : '';

    if (window.SheetsSync && window.SheetsSync.isConnected() && res.dbUser) {
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Menyimpan & Sync ke Sheets...';
      }
      try {
        const syncRes = await window.SheetsSync.saveUser(res.dbUser);
        this.closeModal('modal-user-profile');
        if (syncRes && syncRes.synced) {
          alert('Profil akun berhasil diperbarui & langsung tersinkron ke Google Sheets!');
        } else if (syncRes && syncRes.needsScriptUpdate) {
          alert('Profil tersimpan lokal, namun Apps Script Google Sheets Anda perlu diperbarui dengan Code.gs versi terbaru (action saveUser) dan di-Deploy ulang.');
        } else if (syncRes && syncRes.queued) {
          alert('Profil berhasil diperbarui secara lokal & masuk antrean sinkronisasi otomatis ke Google Sheets saat jaringan stabil.');
        } else {
          alert('Profil akun berhasil diperbarui!');
        }
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.innerHTML = originalBtnHtml;
        }
      }
    } else {
      this.closeModal('modal-user-profile');
      alert('Profil akun berhasil diperbarui (Database Lokal)!');
    }
  }

  handleCloudPillClick() {
    if (window.DimzzAuth.isOwner()) {
      this.navigate('settings');
    } else {
      alert('Akses Dibatasi: Pengaturan Google Sheets hanya dapat diakses & diubah oleh Owner.');
    }
  }

  handleCloudBannerClick() {
    if (window.DimzzAuth.isOwner()) {
      this.navigate('settings');
    } else {
      alert('Akses Dibatasi: Pengaturan integrasi Google Sheets hanya dapat diakses oleh akun Owner.');
    }
  }

  checkCloudStatus() {
    const pill = document.getElementById('cloud-status-pill');
    if (!pill) return;

    if (!window.DimzzAuth.isOwner()) {
      pill.classList.add('hidden');
      return;
    } else {
      pill.classList.remove('hidden');
    }

    const isConn = window.SheetsSync.isConnected();
    if (isConn) {
      pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> <span class="hidden md:inline">Cloud Google Sheets</span><span class="md:hidden">Sheets</span>`;
      pill.className = 'owner-only inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer shrink-0';
    } else {
      pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-slate-400"></span> <span class="hidden md:inline">Database Lokal</span><span class="md:hidden">Lokal</span>`;
      pill.className = 'owner-only inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer shrink-0';
    }
  }

  render() {
    this.checkCloudStatus();

    if (this.currentView === 'landing') {
      if (typeof this.renderLanding === 'function') this.renderLanding();
      return;
    }

    if (!window.DimzzAuth.isAuthenticated()) {
      this.navigate('landing');
      return;
    }

    const renderMap = {
      dashboard: 'renderDashboard',
      pos: 'renderPOS',
      purchases: 'renderPurchases',
      inventory: 'renderInventory',
      reports: 'renderReports',
      crm: 'renderCRM',
      users: 'renderUsers',
      settings: 'renderSettings'
    };

    const fnName = renderMap[this.currentView];
    if (fnName && typeof this[fnName] === 'function') {
      this[fnName]();
    }
  }

  // =========================================================================
  // AUTH & LOGIN MODAL
  // =========================================================================
  showLoginModal(showExpiredNotice = false) {
    const modal = document.getElementById('modal-login');
    const expiredBanner = document.getElementById('login-session-expired-banner');
    if (expiredBanner) {
      expiredBanner.classList.toggle('hidden', !showExpiredNotice);
    }
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  hideLoginModal() {
    const modal = document.getElementById('modal-login');
    const expiredBanner = document.getElementById('login-session-expired-banner');
    if (expiredBanner) {
      expiredBanner.classList.add('hidden');
    }
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  fillDemoLogin(role) {
    const creds = window.DimzzAuth.fillDemoCredentials(role);
    document.getElementById('login-email').value = creds.email;
    document.getElementById('login-password').value = creds.password;
  }

  handleLoginSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('login-email').value;
    const pass = document.getElementById('login-password').value;
    const rememberEl = document.getElementById('login-remember');
    const rememberMe = rememberEl ? rememberEl.checked : true;
    const res = window.DimzzAuth.login(id, pass, rememberMe);

    if (res.success) {
      this.hideLoginModal();
      document.getElementById('login-password').value = '';
    } else {
      alert('Login Gagal: ' + res.message);
    }
  }

  closeModal(modalId) {
    const m = document.getElementById(modalId);
    if (m) {
      m.classList.add('hidden');
      m.classList.remove('flex');
    }
  }
}

// Initialize App once DOM loaded
window.addEventListener('DOMContentLoaded', () => {
  window.DimzzApp = new DimzzApp();
});
