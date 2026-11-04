/**
 * DimzzERP - Main Application Controller & UI Router
 */

class DimzzApp {
  constructor() {
    this.currentView = 'landing';
    this.trendChart = null;
    this.donutChart = null;
    this.consumerCart = [];
    this.landingCategoryFilter = 'ALL';
    this.landingSearchQuery = '';
    this.init();
  }

  init() {
    // 1. Check Auth state: Pengunjung pertama kali diarahkan ke Landing Page Menu Konsumen
    if (!window.DimzzAuth.isAuthenticated()) {
      this.hideLoginModal();
      this.applyUnauthenticatedUI();
      this.navigate('landing');
    } else {
      this.hideLoginModal();
      this.applyUserRoleUI();
      this.navigate('dashboard');
    }

    // 2. Subscribe to DB & Auth changes
    window.DimzzDB.subscribe(() => {
      this.render();
    });

    window.DimzzAuth.subscribe(user => {
      if (!user) {
        this.hideLoginModal();
        this.applyUnauthenticatedUI();
        this.navigate('landing');
      } else {
        this.hideLoginModal();
        this.applyUserRoleUI();
        this.navigate('dashboard');
      }
    });

    // 3. Setup Global UI Events
    this.setupEvents();
    this.initTheme();
    this.checkCloudStatus();
  }

  setupEvents() {
    // Navigation items
    document.querySelectorAll('[data-nav]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const view = btn.getAttribute('data-nav');
        this.navigate(view);
      });
    });

    // Logout
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        if (confirm('Apakah Anda yakin ingin logout dari DimzzERP?')) {
          window.DimzzAuth.logout();
        }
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
        if (this.currentView === 'landing') {
          this.landingSearchQuery = val;
          this.renderLanding();
        } else if (this.currentView === 'inventory') {
          window.ProductManager.searchQuery = val;
          this.renderInventory();
        } else if (this.currentView === 'crm') {
          window.CRMManager.searchQuery = val;
          this.renderCRM();
        } else if (this.currentView === 'pos') {
          this.renderPOSProducts(val);
        }
      });
    }

    // Quick POS Sale in Dashboard Widget
    const btnQuickExchange = document.getElementById('btn-quick-sale-submit');
    if (btnQuickExchange) {
      btnQuickExchange.addEventListener('click', () => {
        this.handleQuickSaleSubmit();
      });
    }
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
      icon.className = isDark ? 'fa-solid fa-sun text-yellow-400' : 'fa-solid fa-moon text-gray-500';
    }

    const loginIcon = document.getElementById('login-theme-icon');
    const loginText = document.getElementById('login-theme-text');
    if (loginIcon) {
      loginIcon.className = isDark ? 'fa-solid fa-sun text-yellow-400' : 'fa-solid fa-moon text-blue-600';
    }
    if (loginText) {
      loginText.textContent = isDark ? 'Mode Terang' : 'Mode Gelap';
    }
  }

  // Fitur Lihat Password Sekejap (1-Klik) dengan Auto-Hide
  peekPassword() {
    const input = document.getElementById('login-password');
    const icon = document.getElementById('btn-peek-password-icon');
    const toast = document.getElementById('peek-toast');
    if (!input) return;

    if (input.type === 'password') {
      input.type = 'text';
      if (icon) {
        icon.className = 'fa-solid fa-eye text-blue-600';
      }
      if (toast) {
        toast.classList.remove('opacity-0', 'pointer-events-none');
        toast.classList.add('opacity-100');
      }

      // Otomatis sembunyikan kembali setelah 2.5 detik (sekejap / sebentar)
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

  navigate(viewName) {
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

    this.currentView = viewName;

    // Update active nav button
    document.querySelectorAll('[data-nav]').forEach(btn => {
      const v = btn.getAttribute('data-nav');
      if (v === viewName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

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
  }

  applyUnauthenticatedUI() {
    // Sembunyikan elemen internal ERP untuk pengunjung umum
    document.querySelectorAll('.auth-only').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.owner-only').forEach(el => el.classList.add('hidden'));

    // Tampilkan tombol login di Header & Sidebar
    const headerLoginBtn = document.getElementById('btn-header-login');
    const sidebarLoginBtn = document.getElementById('btn-sidebar-login');
    const logoutBtn = document.getElementById('btn-logout');
    const userContainer = document.getElementById('header-user-container');

    if (headerLoginBtn) headerLoginBtn.classList.remove('hidden');
    if (sidebarLoginBtn) sidebarLoginBtn.classList.remove('hidden');
    if (logoutBtn) logoutBtn.classList.add('hidden');
    if (userContainer) {
      userContainer.classList.add('hidden');
      userContainer.classList.remove('flex');
    }
  }

  applyUserRoleUI() {
    const user = window.DimzzAuth.getUser();
    if (!user) {
      this.applyUnauthenticatedUI();
      return;
    }

    const isOwner = user.role === 'owner';

    // Tampilkan elemen autentikasi internal
    document.querySelectorAll('.auth-only').forEach(el => el.classList.remove('hidden'));

    // Sembunyikan tombol login, tampilkan logout & profil user
    const headerLoginBtn = document.getElementById('btn-header-login');
    const sidebarLoginBtn = document.getElementById('btn-sidebar-login');
    const logoutBtn = document.getElementById('btn-logout');
    const userContainer = document.getElementById('header-user-container');

    if (headerLoginBtn) headerLoginBtn.classList.add('hidden');
    if (sidebarLoginBtn) sidebarLoginBtn.classList.add('hidden');
    if (logoutBtn) logoutBtn.classList.remove('hidden');
    if (userContainer) {
      userContainer.classList.remove('hidden');
      userContainer.classList.add('flex');
    }

    // Update user info in header & welcome widget
    const headerUserName = document.getElementById('header-user-name');
    const headerUserRole = document.getElementById('header-user-role');
    const headerUserAvatar = document.getElementById('header-user-avatar');

    if (headerUserName) headerUserName.textContent = user.name;
    if (headerUserRole) {
      headerUserRole.textContent = isOwner ? 'Owner / Pemilik' : 'Kasir / Karyawan';
      headerUserRole.className = isOwner ? 'badge badge-purple' : 'badge badge-info';
    }
    if (headerUserAvatar && user.avatar) {
      headerUserAvatar.src = user.avatar;
    }

    // Sembunyikan navigasi khusus Owner jika login sebagai karyawan
    const ownerNavs = document.querySelectorAll('.owner-only');
    ownerNavs.forEach(el => {
      if (isOwner) {
        el.classList.remove('hidden');
        el.classList.remove('opacity-40', 'cursor-not-allowed', 'pointer-events-none');
      } else {
        el.classList.add('hidden'); // Sembunyikan total dari sidebar menu karyawan
      }
    });

    // Jika karyawan sedang berada di halaman owner (settings, reports, users), otomatis lempar ke dashboard
    if (!isOwner && (this.currentView === 'settings' || this.currentView === 'reports' || this.currentView === 'users')) {
      this.navigate('dashboard');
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

    // Sembunyikan sepenuhnya jika user bukan Owner (Hanya Owner yang bisa melihat)
    if (!window.DimzzAuth.isOwner()) {
      pill.classList.add('hidden');
      return;
    } else {
      pill.classList.remove('hidden');
    }

    const isConn = window.SheetsSync.isConnected();
    if (isConn) {
      pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> Cloud Google Sheets`;
      pill.className = 'owner-only inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer';
    } else {
      pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-slate-400"></span> Database Lokal`;
      pill.className = 'owner-only inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer';
    }
  }

  render() {
    if (this.currentView === 'landing') {
      this.renderLanding();
      return;
    }

    if (!window.DimzzAuth.isAuthenticated()) {
      this.navigate('landing');
      return;
    }

    this.checkCloudStatus();

    switch (this.currentView) {
      case 'dashboard':
        this.renderDashboard();
        break;
      case 'pos':
        this.renderPOS();
        break;
      case 'purchases':
        this.renderPurchases();
        break;
      case 'inventory':
        this.renderInventory();
        break;
      case 'reports':
        this.renderReports();
        break;
      case 'crm':
        this.renderCRM();
        break;
      case 'users':
        this.renderUsers();
        break;
      case 'settings':
        this.renderSettings();
        break;
    }
  }

  // =========================================================================
  // CONSUMER LANDING PAGE (12 COLORFUL CRYPTO-STYLE CARDS DENGAN FOTO LH3)
  // Layout Identik media_1793694295716_e5e7d29e.png
  // =========================================================================
  renderLanding() {
    const container = document.getElementById('landing-cards-grid');
    if (!container) return;

    let products = window.DimzzDB.get('products');

    // Filter kategori pilihan
    if (this.landingCategoryFilter && this.landingCategoryFilter !== 'ALL') {
      products = products.filter(p => p.category === this.landingCategoryFilter);
    }

    // Filter pencarian
    if (this.landingSearchQuery) {
      const q = this.landingSearchQuery.toLowerCase();
      products = products.filter(p => 
        p.name.toLowerCase().includes(q) || 
        (p.category && p.category.toLowerCase().includes(q)) ||
        (p.desc && p.desc.toLowerCase().includes(q))
      );
    }

    if (products.length === 0) {
      container.innerHTML = `
        <div class="col-span-full py-16 text-center text-gray-400">
          <i class="fa-solid fa-mug-hot text-4xl mb-3 text-gray-300"></i>
          <p class="text-sm font-semibold">Tidak ada menu yang sesuai dengan filter.</p>
          <button onclick="window.DimzzApp.filterLandingCategory('ALL')" class="mt-3 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold shadow">
            Tampilkan Semua Menu
          </button>
        </div>
      `;
      return;
    }

    // Jagged Mountain Silhouette Wavechart SVG Path persis seperti di gambar dashboard crypto Qkit/Qash
    const mountainWaveSvg = `
      <svg class="crypto-wave-silhouette" viewBox="0 0 500 120" preserveAspectRatio="none">
        <path d="M0,120 L0,75 C25,72 50,85 75,68 C100,50 125,78 150,60 C175,42 200,65 225,48 C250,30 275,55 300,38 C325,20 350,45 375,25 C400,12 425,32 450,18 C475,5 500,22 500,120 Z" fill="rgba(255,255,255,0.18)"></path>
        <path d="M0,120 L0,90 C30,86 60,98 90,82 C120,65 150,92 180,75 C210,58 240,80 270,62 C300,45 330,68 360,50 C390,32 420,52 450,38 C475,28 500,42 500,120 Z" fill="rgba(255,255,255,0.24)"></path>
      </svg>
    `;

    container.innerHTML = products.map((p, index) => {
      const cardColorClass = p.card_color || `crypto-card-${(index % 12) + 1}`;
      // Penggunaan URL foto Google CDN lh3 sesuai permintaan user
      const imgUrl = p.image_url || `https://lh3.googleusercontent.com/d/product_${p.sku}`;
      const fallbackImg = p.fallback_image || 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=300&auto=format&fit=crop&q=80';
      const inCart = this.consumerCart.find(item => item.sku === p.sku);
      const cartQtyBadge = inCart ? `<span class="px-2 py-0.5 rounded-full bg-white text-blue-800 text-[10px] font-black shadow">${inCart.qty} di keranjang</span>` : '';

      return `
        <div onclick="window.DimzzApp.addToConsumerCart('${p.sku}')" class="crypto-card-base ${cardColorClass} group">
          
          <!-- Content Layer -->
          <div class="crypto-content-layer">
            
            <!-- Top Product Info -->
            <div>
              <div class="flex items-center gap-3.5">
                <!-- Thumbnail foto produk lh3 dengan fallback -->
                <div class="w-13 h-13 md:w-14 md:h-14 rounded-2xl bg-white/20 p-1 backdrop-blur-md border border-white/30 flex items-center justify-center shrink-0 shadow-md overflow-hidden group-hover:scale-105 transition-transform duration-300">
                  <img src="${imgUrl}" 
                       onerror="this.onerror=null; this.src='${fallbackImg}';" 
                       alt="${p.name}" 
                       class="w-full h-full object-cover rounded-xl">
                </div>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/25 text-white backdrop-blur-sm shadow-sm">${p.tag || p.category}</span>
                    ${cartQtyBadge}
                  </div>
                  <h3 class="text-base md:text-lg font-black text-white truncate mt-1 leading-snug drop-shadow-sm" title="${p.name}">
                    ${p.name}
                  </h3>
                </div>
              </div>

              <!-- Price & Description -->
              <div class="mt-3">
                <div class="text-2xl font-black font-mono tracking-tight text-white drop-shadow">
                  ${formatRupiah(p.sell_price)}
                </div>
                <p class="text-xs text-white/85 line-clamp-2 mt-1 leading-relaxed font-medium">
                  ${p.desc || p.category}
                </p>
              </div>
            </div>

            <!-- Bottom Action Row -->
            <div class="mt-4 pt-2.5 border-t border-white/20 flex items-center justify-between z-10">
              <span class="text-[11px] text-white/90 font-bold flex items-center gap-1.5">
                <i class="fa-solid fa-circle-check text-white/80 text-[10px]"></i> Stok: ${p.stock} ${p.unit}
              </span>
              <button onclick="event.stopPropagation(); window.DimzzApp.addToConsumerCart('${p.sku}')" class="btn-card-order" title="Pesan menu ini">
                <i class="fa-solid fa-plus text-xs"></i> Pesan
              </button>
            </div>

          </div>

          <!-- Mountain Waveform Silhouette Background Graphic -->
          ${mountainWaveSvg}

        </div>
      `;
    }).join('');

    this.updateConsumerCartUI();
  }

  filterLandingCategory(cat) {
    this.landingCategoryFilter = cat;
    document.querySelectorAll('.category-filter-btn').forEach(btn => {
      if (btn.getAttribute('data-cat') === cat) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
    this.renderLanding();
  }

  // --- CONSUMER ORDER CART & CHECKOUT ---
  addToConsumerCart(sku) {
    const product = window.DimzzDB.findById('products', sku, 'sku');
    if (!product) return;

    if (Number(product.stock) <= 0) {
      alert('Maaf, stok menu ini sedang habis!');
      return;
    }

    const existing = this.consumerCart.find(i => i.sku === sku);
    if (existing) {
      if (existing.qty >= product.stock) {
        alert(`Batas stok tercapai. Maksimal pesanan: ${product.stock} ${product.unit}`);
        return;
      }
      existing.qty += 1;
    } else {
      this.consumerCart.push({
        sku: product.sku,
        name: product.name,
        price: Number(product.sell_price),
        qty: 1,
        stock: product.stock,
        unit: product.unit,
        image_url: product.image_url,
        fallback_image: product.fallback_image
      });
    }

    this.updateConsumerCartUI();
    this.renderLanding();
  }

  updateConsumerCartUI() {
    const totalItems = this.consumerCart.reduce((acc, i) => acc + i.qty, 0);
    const totalAmount = this.consumerCart.reduce((acc, i) => acc + (i.price * i.qty), 0);

    const pill = document.getElementById('consumer-cart-pill');
    const countEl = document.getElementById('cart-item-count');
    const totalEl = document.getElementById('cart-total-amount');
    const badgeEl = document.getElementById('topbar-cart-badge');

    if (badgeEl) badgeEl.textContent = totalItems;

    if (pill) {
      if (totalItems > 0 && this.currentView === 'landing') {
        pill.classList.remove('hidden');
        pill.classList.add('flex');
        if (countEl) countEl.textContent = totalItems;
        if (totalEl) totalEl.textContent = formatRupiah(totalAmount);
      } else {
        pill.classList.add('hidden');
        pill.classList.remove('flex');
      }
    }
  }

  changeConsumerCartQty(sku, delta) {
    const item = this.consumerCart.find(i => i.sku === sku);
    if (!item) return;

    item.qty += delta;
    if (item.qty <= 0) {
      this.consumerCart = this.consumerCart.filter(i => i.sku !== sku);
    } else if (item.qty > item.stock) {
      item.qty = item.stock;
      alert(`Maksimal pesanan sesuai stok tersedia: ${item.stock}`);
    }

    this.renderConsumerCheckoutItems();
    this.updateConsumerCartUI();
    this.renderLanding();
  }

  removeFromConsumerCart(sku) {
    this.consumerCart = this.consumerCart.filter(i => i.sku !== sku);
    this.renderConsumerCheckoutItems();
    this.updateConsumerCartUI();
    this.renderLanding();
  }

  openConsumerCheckoutModal() {
    if (this.consumerCart.length === 0) {
      alert('Keranjang pesanan Anda masih kosong. Silakan klik "+ Pesan" pada menu favorit Anda!');
      return;
    }
    this.renderConsumerCheckoutItems();
    const modal = document.getElementById('modal-consumer-checkout');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  renderConsumerCheckoutItems() {
    const container = document.getElementById('consumer-cart-items-list');
    const totalEl = document.getElementById('consumer-checkout-total');
    if (!container) return;

    if (this.consumerCart.length === 0) {
      container.innerHTML = `<div class="p-6 text-center text-gray-400 text-xs">Keranjang kosong.</div>`;
      if (totalEl) totalEl.textContent = 'Rp 0';
      this.closeModal('modal-consumer-checkout');
      return;
    }

    const total = this.consumerCart.reduce((acc, i) => acc + (i.price * i.qty), 0);
    if (totalEl) totalEl.textContent = formatRupiah(total);

    container.innerHTML = this.consumerCart.map(item => `
      <div class="flex items-center justify-between p-2.5 bg-gray-50 dark:bg-gray-800/80 rounded-xl border border-gray-100 dark:border-gray-700/60">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-10 h-10 rounded-lg overflow-hidden bg-white shrink-0 border border-gray-200">
            <img src="${item.image_url}" onerror="this.onerror=null; this.src='${item.fallback_image}';" class="w-full h-full object-cover">
          </div>
          <div class="min-w-0">
            <div class="text-xs font-bold text-gray-900 dark:text-white truncate">${item.name}</div>
            <div class="text-[11px] font-mono text-gray-500">${formatRupiah(item.price)} / ${item.unit}</div>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <div class="flex items-center bg-white dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600">
            <button onclick="window.DimzzApp.changeConsumerCartQty('${item.sku}', -1)" class="w-7 h-7 flex items-center justify-center text-gray-600 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-l-lg font-bold text-sm">-</button>
            <span class="w-8 text-center text-xs font-bold font-mono">${item.qty}</span>
            <button onclick="window.DimzzApp.changeConsumerCartQty('${item.sku}', 1)" class="w-7 h-7 flex items-center justify-center text-gray-600 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-r-lg font-bold text-sm">+</button>
          </div>
          <div class="text-right w-20">
            <div class="text-xs font-bold font-mono text-blue-600 dark:text-blue-400">${formatRupiah(item.price * item.qty)}</div>
          </div>
          <button onclick="window.DimzzApp.removeFromConsumerCart('${item.sku}')" class="text-gray-400 hover:text-red-500 text-xs p-1">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </div>
    `).join('');
  }

  toggleTableNumberInput() {
    const type = document.getElementById('cust-order-type').value;
    const wrapper = document.getElementById('wrapper-table-no');
    if (wrapper) {
      if (type === 'Dine In') {
        wrapper.classList.remove('hidden');
      } else {
        wrapper.classList.add('hidden');
      }
    }
  }

  submitConsumerOrderWhatsApp() {
    if (this.consumerCart.length === 0) return;

    const name = document.getElementById('cust-order-name').value.trim();
    const phone = document.getElementById('cust-order-phone').value.trim();
    const orderType = document.getElementById('cust-order-type').value;
    const tableNo = document.getElementById('cust-order-table').value.trim();
    const paymentMethod = document.getElementById('cust-order-payment').value;
    const notes = document.getElementById('cust-order-notes').value.trim();

    if (!name || !phone) {
      alert('Silakan lengkapi Nama Pemesan dan Nomor WhatsApp!');
      return;
    }

    const settings = window.DimzzDB.getSettings();
    const shopPhone = settings.company_phone || '081234567890';
    const totalAmount = this.consumerCart.reduce((acc, i) => acc + (i.price * i.qty), 0);
    const invoiceNo = 'ORD-' + Date.now().toString().slice(-6);

    // Format Pesan WhatsApp yang rapi
    let text = `*PESANAN BARU - DIMZZ CAFE & ROASTERY*\n`;
    text += `No. Pesanan: #${invoiceNo}\n`;
    text += `==============================\n`;
    text += `*Pemesan:* ${name}\n`;
    text += `*No. WA:* ${phone}\n`;
    text += `*Layanan:* ${orderType}${orderType === 'Dine In' && tableNo ? ` (${tableNo})` : ''}\n`;
    text += `*Pembayaran:* ${paymentMethod}\n`;
    text += `==============================\n`;
    text += `*Daftar Menu Pesanan:*\n`;

    this.consumerCart.forEach(item => {
      text += `• ${item.name} x${item.qty} = ${formatRupiah(item.price * item.qty)}\n`;
    });

    text += `==============================\n`;
    text += `*TOTAL TAGIHAN: ${formatRupiah(totalAmount)}*\n`;
    if (notes) {
      text += `*Catatan Khusus:* ${notes}\n`;
    }
    text += `\nMohon segera diproses. Terima kasih! 🙏`;

    // Simpan otomatis ke database penjualan DimzzERP (Kasir langsung bisa lihat)
    const saleRecord = {
      id: 'SLS-' + Date.now(),
      invoice_no: 'INV/' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '/' + invoiceNo.slice(-4),
      date: new Date().toISOString().split('T')[0],
      customer_id: 'CUST-ONLINE',
      customer_name: `${name} (${orderType}${orderType === 'Dine In' && tableNo ? ` ${tableNo}` : ''})`,
      customer_phone: phone,
      items: this.consumerCart.map(i => ({
        sku: i.sku,
        name: i.name,
        qty: i.qty,
        price: i.price,
        hpp: (window.DimzzDB.findById('products', i.sku, 'sku') || {}).hpp || i.price,
        subtotal: i.price * i.qty
      })),
      subtotal: totalAmount,
      discount: 0,
      tax: 0,
      total: totalAmount,
      pay_amount: totalAmount,
      change_amount: 0,
      pay_method: paymentMethod,
      payment_status: paymentMethod === 'Tunai' ? 'Tempo' : 'Lunas',
      notes: `Order Online Konsumen. ${notes}`,
      created_by: 'Online Consumer Menu',
      created_at: new Date().toISOString()
    };

    window.DimzzDB.insert('sales', saleRecord);

    // Potong stok produk
    this.consumerCart.forEach(item => {
      const prod = window.DimzzDB.findById('products', item.sku, 'sku');
      if (prod) {
        const newStock = Math.max(0, Number(prod.stock) - item.qty);
        window.DimzzDB.update('products', item.sku, { stock: newStock }, 'sku');
        window.DimzzDB.recordStockMovement(item.sku, 'OUT', item.qty, saleRecord.invoice_no, `Penjualan Online: ${name}`);
      }
    });

    // Format nomor WhatsApp toko
    let cleanPhone = shopPhone.replace(/\D/g, '');
    if (cleanPhone.startsWith('0')) cleanPhone = '62' + cleanPhone.slice(1);

    // Buka WhatsApp
    const waUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');

    // Kosongkan keranjang & tutup modal
    this.consumerCart = [];
    this.closeModal('modal-consumer-checkout');
    this.updateConsumerCartUI();
    this.renderLanding();

    alert(`Pesanan #${invoiceNo} berhasil dibuat! WhatsApp telah dibuka untuk konfirmasi ke Toko.`);
  }

  // ==========================================
  // DASHBOARD RENDERING (Layout matching image)
  // ==========================================
  renderDashboard() {
    const sales = window.DimzzDB.get('sales');
    const products = window.DimzzDB.get('products');
    const income = window.ReportManager.calculateIncomeStatement();
    const balance = window.ReportManager.calculateBalanceSheet();
    const user = window.DimzzAuth.getUser();

    // 1. Hero Metric Card 1: Total Penjualan (Orange)
    const elGrossSales = document.getElementById('dash-gross-sales');
    if (elGrossSales) elGrossSales.textContent = formatRupiah(income.grossSales);

    // 2. Hero Metric Card 2: Laba Kotor / Keuntungan (Dark Charcoal)
    const elGrossProfit = document.getElementById('dash-gross-profit');
    const elProfitMargin = document.getElementById('dash-profit-margin');
    if (elGrossProfit) elGrossProfit.textContent = formatRupiah(income.grossProfit);
    if (elProfitMargin) elProfitMargin.textContent = `Margin: ${income.grossMargin}% | Bersih: ${formatRupiah(income.netProfit)}`;

    // 3. Hero Metric Card 3: Kas & Saldo Bank (Emerald Green)
    const elCashBalance = document.getElementById('dash-cash-balance');
    const elCashSubtext = document.getElementById('dash-cash-subtext');
    if (elCashBalance) elCashBalance.textContent = formatRupiah(balance.asetLancar.totalKasBank);
    if (elCashSubtext) elCashSubtext.textContent = `Kas: ${formatRupiah(balance.asetLancar.kasTunai)} | BCA: ${formatRupiah(balance.asetLancar.bankBCA)}`;

    // 4. Blue Welcome Card (Matching Jannatul Maowa Card)
    const welcomeName = document.getElementById('dash-welcome-name');
    const welcomeRole = document.getElementById('dash-welcome-role');
    const welcomeAvatar = document.getElementById('dash-welcome-avatar');
    if (welcomeName && user) welcomeName.textContent = user.name;
    if (welcomeRole && user) welcomeRole.textContent = `Role: ${user.role.toUpperCase()} • Akses Aktif`;
    if (welcomeAvatar && user && user.avatar) welcomeAvatar.src = user.avatar;

    // Dynamic checklist counters
    const lowStockCount = window.ProductManager.getLowStockCount();
    const pendingDebtCount = window.DimzzDB.get('customers').filter(c => Number(c.outstanding_balance) > 0).length;
    
    const elCheckStock = document.getElementById('dash-checklist-stock');
    if (elCheckStock) {
      elCheckStock.innerHTML = lowStockCount > 0
        ? `<i class="fa-solid fa-triangle-exclamation text-amber-300"></i> ${lowStockCount} Barang Stok Menipis`
        : `<i class="fa-solid fa-circle-check text-emerald-300"></i> Semua Stok Barang Aman`;
    }

    const elCheckDebt = document.getElementById('dash-checklist-debt');
    if (elCheckDebt) {
      elCheckDebt.innerHTML = pendingDebtCount > 0
        ? `<i class="fa-solid fa-clock text-amber-300"></i> ${pendingDebtCount} Piutang Menunggu Pelunasan`
        : `<i class="fa-solid fa-circle-check text-emerald-300"></i> Tidak Ada Piutang Tertunda`;
    }

    // 5. Quick Trade Widget -> Populate Dropdown
    const quickSelect = document.getElementById('quick-sale-product');
    if (quickSelect) {
      quickSelect.innerHTML = products.map(p => `
        <option value="${p.sku}" data-price="${p.sell_price}" data-stock="${p.stock}">
          ${p.name} (${formatRupiah(p.sell_price)} - Sisa: ${p.stock})
        </option>
      `).join('');
      this.updateQuickSaleTotal();
    }

    // 6. Donut Chart & Category Breakdown (Matching image)
    this.renderCategoryBreakdown(sales, products);

    // 7. Interactive Sales Trend Chart (Chart.js)
    this.renderTrendChart(sales);

    // 8. Recent Sales Table
    this.renderRecentSalesTable(sales);

    // 9. Low Stock Warnings
    this.renderLowStockList(products);
  }

  updateQuickSaleTotal() {
    const select = document.getElementById('quick-sale-product');
    const qtyInput = document.getElementById('quick-sale-qty');
    const totalDisplay = document.getElementById('quick-sale-total');

    if (select && qtyInput && totalDisplay) {
      const opt = select.selectedOptions[0];
      const price = opt ? Number(opt.getAttribute('data-price')) || 0 : 0;
      const qty = Number(qtyInput.value) || 1;
      totalDisplay.textContent = formatRupiah(price * qty);
    }
  }

  handleQuickSaleSubmit() {
    const select = document.getElementById('quick-sale-product');
    const qtyInput = document.getElementById('quick-sale-qty');
    if (!select || !qtyInput) return;

    const sku = select.value;
    const qty = Number(qtyInput.value) || 1;

    try {
      const sale = window.SalesManager.quickSale(sku, qty, 'Tunai');
      alert(`Transaksi Berhasil! Faktur: ${sale.invoice_no}`);
      window.InvoicePrinter.showInvoiceModal(sale);
    } catch (e) {
      alert('Error: ' + e.message);
    }
  }

  renderCategoryBreakdown(sales, products) {
    // Hitung penjualan per kategori produk
    const catMap = {};
    sales.forEach(sale => {
      if (sale.items && Array.isArray(sale.items)) {
        sale.items.forEach(item => {
          const prod = products.find(p => p.sku === item.sku);
          const cat = prod ? prod.category : 'Lainnya';
          catMap[cat] = (catMap[cat] || 0) + (Number(item.subtotal) || 0);
        });
      }
    });

    const categories = Object.keys(catMap);
    let totalSales = Object.values(catMap).reduce((a, b) => a + b, 0);
    if (totalSales === 0) totalSales = 1;

    // SVG Donut Chart data
    const colors = ['#f97316', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#eab308'];
    const listContainer = document.getElementById('dash-category-list');
    const totalBalanceEl = document.getElementById('dash-donut-total-text');

    if (totalBalanceEl) {
      totalBalanceEl.textContent = `Total Omset = ${formatRupiah(totalSales)}`;
    }

    if (listContainer) {
      listContainer.innerHTML = categories.map((cat, idx) => {
        const val = catMap[cat];
        const pct = Math.round((val / totalSales) * 100);
        const col = colors[idx % colors.length];
        return `
          <div class="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-800 last:border-none">
            <div class="flex items-center gap-3">
              <div class="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold" style="background-color: ${col}">
                <i class="fa-solid fa-tag"></i>
              </div>
              <div>
                <div class="text-sm font-semibold text-gray-800 dark:text-gray-200">${cat}</div>
                <div class="text-xs text-gray-400">${pct}% dari total omset</div>
              </div>
            </div>
            <div class="text-right">
              <div class="text-sm font-bold text-gray-900 dark:text-white font-mono">${formatRupiah(val)}</div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  renderTrendChart(sales) {
    const ctx = document.getElementById('sales-trend-canvas');
    if (!ctx) return;

    if (this.trendChart) {
      this.trendChart.destroy();
    }

    // Ambil 7 hari terakhir
    const days = [];
    const salesData = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const str = d.toISOString().split('T')[0];
      const dayLabel = d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
      days.push(dayLabel);

      const dayTotal = sales
        .filter(s => s.date === str)
        .reduce((acc, s) => acc + (Number(s.total) || 0), 0);
      salesData.push(dayTotal);
    }

    this.trendChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: days,
        datasets: [{
          label: 'Omset Penjualan (Rp)',
          data: salesData,
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37, 99, 235, 0.1)',
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#2563eb',
          pointRadius: 5,
          pointHoverRadius: 7
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `Penjualan: ${formatRupiah(ctx.parsed.y)}`
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: (val) => 'Rp ' + (val / 1000).toLocaleString('id-ID') + 'k'
            },
            grid: { color: 'rgba(0,0,0,0.05)' }
          },
          x: {
            grid: { display: false }
          }
        }
      }
    });
  }

  renderRecentSalesTable(sales) {
    const container = document.getElementById('dash-recent-sales-tbody');
    if (!container) return;

    const recent = sales.slice(0, 5);
    if (recent.length === 0) {
      container.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-gray-400">Belum ada transaksi penjualan</td></tr>`;
      return;
    }

    container.innerHTML = recent.map(sale => {
      const badge = sale.payment_status === 'Lunas'
        ? `<span class="badge badge-success">Lunas</span>`
        : `<span class="badge badge-warning">Tempo</span>`;

      return `
        <tr>
          <td class="font-mono font-bold text-blue-600">${sale.invoice_no}</td>
          <td>${sale.date}</td>
          <td class="font-medium">${sale.customer_name}</td>
          <td class="text-right font-bold font-mono">${formatRupiah(sale.total)}</td>
          <td>${sale.pay_method} • ${badge}</td>
          <td class="text-center">
            <button onclick="window.InvoicePrinter.showInvoiceModal(window.DimzzDB.findById('sales', '${sale.id}'))" class="px-2.5 py-1 text-xs bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg font-semibold inline-flex items-center gap-1 transition">
              <i class="fa-solid fa-receipt"></i> Faktur
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  renderLowStockList(products) {
    const container = document.getElementById('dash-low-stock-list');
    if (!container) return;

    const lowStock = products.filter(p => Number(p.stock) <= Number(p.min_stock));
    if (lowStock.length === 0) {
      container.innerHTML = `<div class="p-4 text-center text-xs text-emerald-600 font-semibold bg-emerald-50 rounded-xl">✓ Semua stok barang di atas batas minimum.</div>`;
      return;
    }

    container.innerHTML = lowStock.map(p => `
      <div class="flex items-center justify-between p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl mb-2">
        <div>
          <div class="text-xs font-bold text-red-900 dark:text-red-300">${p.name}</div>
          <div class="text-xs text-red-700 dark:text-red-400 font-mono">Sisa: <span class="font-bold">${p.stock}</span> / Min: ${p.min_stock} ${p.unit}</div>
        </div>
        <button onclick="window.DimzzApp.openPurchaseModalForSKU('${p.sku}')" class="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg shadow-sm">
          + Restock
        </button>
      </div>
    `).join('');
  }

  // ==========================================
  // POS & KASIR VIEW
  // ==========================================
  renderPOS() {
    this.renderPOSProducts('');
    this.renderPOSCart();
    this.populatePOSCustomerDropdown();
  }

  renderPOSProducts(filterQuery = '') {
    const container = document.getElementById('pos-product-grid');
    if (!container) return;

    let products = window.DimzzDB.get('products');
    if (filterQuery) {
      const q = filterQuery.toLowerCase();
      products = products.filter(p => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
    }

    container.innerHTML = products.map(p => {
      const isOut = Number(p.stock) <= 0;
      return `
        <div onclick="${isOut ? '' : `window.DimzzApp.addToPOSCart('${p.sku}')`}" 
             class="p-4 dimzz-card cursor-pointer border border-gray-100 hover:border-blue-300 transition relative flex flex-col justify-between ${isOut ? 'opacity-50 pointer-events-none' : ''}">
          <div>
            <div class="flex justify-between items-start mb-2">
              <span class="text-xs font-mono font-bold text-gray-400">${p.sku}</span>
              <span class="text-xs px-2 py-0.5 rounded-full ${Number(p.stock) <= Number(p.min_stock) ? 'bg-amber-100 text-amber-700 font-bold' : 'bg-gray-100 text-gray-600'}">
                Stok: ${p.stock} ${p.unit}
              </span>
            </div>
            <h4 class="font-bold text-gray-800 dark:text-gray-100 text-sm mb-1">${p.name}</h4>
            <div class="text-xs text-gray-500 mb-3">${p.category}</div>
          </div>
          <div class="flex justify-between items-center pt-2 border-t border-gray-100">
            <span class="text-blue-600 font-black text-sm font-mono">${formatRupiah(p.sell_price)}</span>
            <button class="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white flex items-center justify-center transition">
              <i class="fa-solid fa-plus text-xs"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  addToPOSCart(sku) {
    try {
      window.SalesManager.addToCart(sku, 1);
      this.renderPOSCart();
    } catch (e) {
      alert(e.message);
    }
  }

  renderPOSCart() {
    const container = document.getElementById('pos-cart-items');
    const summary = window.SalesManager.getCartSummary();

    const subtotalEl = document.getElementById('pos-cart-subtotal');
    const grandTotalEl = document.getElementById('pos-cart-grandtotal');

    if (subtotalEl) subtotalEl.textContent = formatRupiah(summary.subtotal);
    if (grandTotalEl) grandTotalEl.textContent = formatRupiah(summary.grandTotal);

    if (!container) return;

    if (window.SalesManager.cart.length === 0) {
      container.innerHTML = `
        <div class="text-center py-12 text-gray-400">
          <i class="fa-solid fa-basket-shopping text-3xl mb-2 text-gray-300"></i>
          <p class="text-xs">Keranjang masih kosong</p>
          <p class="text-[11px] text-gray-400">Pilih produk di sebelah kiri untuk menambah item</p>
        </div>
      `;
      return;
    }

    container.innerHTML = window.SalesManager.cart.map(item => `
      <div class="flex items-center justify-between py-2.5 border-b border-gray-100 dark:border-gray-800">
        <div class="flex-1 pr-2">
          <div class="text-xs font-bold text-gray-800 dark:text-gray-100">${item.name}</div>
          <div class="text-[11px] text-gray-400 font-mono">${formatRupiah(item.price)} x ${item.qty}</div>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="window.DimzzApp.changeCartQty('${item.sku}', ${item.qty - 1})" class="w-6 h-6 rounded bg-gray-100 text-gray-600 hover:bg-gray-200 text-xs">-</button>
          <span class="text-xs font-bold font-mono w-5 text-center">${item.qty}</span>
          <button onclick="window.DimzzApp.changeCartQty('${item.sku}', ${item.qty + 1})" class="w-6 h-6 rounded bg-gray-100 text-gray-600 hover:bg-gray-200 text-xs">+</button>
          <span class="text-xs font-bold text-gray-900 dark:text-white font-mono w-20 text-right">${formatRupiah(item.subtotal)}</span>
          <button onclick="window.SalesManager.removeFromCart('${item.sku}'); window.DimzzApp.renderPOSCart();" class="text-red-400 hover:text-red-600 text-xs ml-1">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </div>
    `).join('');
  }

  changeCartQty(sku, newQty) {
    try {
      window.SalesManager.updateCartQty(sku, newQty);
      this.renderPOSCart();
    } catch (e) {
      alert(e.message);
    }
  }

  populatePOSCustomerDropdown() {
    const select = document.getElementById('pos-customer-select');
    if (!select) return;

    const customers = window.DimzzDB.get('customers');
    select.innerHTML = `
      <option value="CUST-UMUM">Pelanggan Umum (Walk-In)</option>
      ${customers.map(c => `
        <option value="${c.id}">${c.name} (${c.tier} - Telp: ${c.phone})</option>
      `).join('')}
    `;
  }

  openPOSCheckoutModal() {
    const summary = window.SalesManager.getCartSummary();
    if (summary.grandTotal <= 0) {
      alert('Pilih minimal 1 produk terlebih dahulu!');
      return;
    }

    const modal = document.getElementById('modal-pos-checkout');
    const totalEl = document.getElementById('checkout-modal-total');
    const cashInput = document.getElementById('checkout-cash-amount');

    if (totalEl) totalEl.textContent = formatRupiah(summary.grandTotal);
    if (cashInput) cashInput.value = summary.grandTotal;

    this.updatePOSChange();

    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  updatePOSChange() {
    const summary = window.SalesManager.getCartSummary();
    const cashInput = document.getElementById('checkout-cash-amount');
    const changeEl = document.getElementById('checkout-change-amount');
    const methodSelect = document.getElementById('checkout-payment-method');

    if (!cashInput || !changeEl) return;

    const method = methodSelect ? methodSelect.value : 'Tunai';
    if (method === 'Tempo') {
      changeEl.textContent = 'Rp 0 (Status: Piutang)';
      return;
    }

    const paid = Number(cashInput.value) || 0;
    const diff = paid - summary.grandTotal;
    if (diff >= 0) {
      changeEl.textContent = formatRupiah(diff);
      changeEl.className = 'text-base font-bold text-emerald-600 font-mono';
    } else {
      changeEl.textContent = 'Kurang: ' + formatRupiah(Math.abs(diff));
      changeEl.className = 'text-base font-bold text-red-500 font-mono';
    }
  }

  submitPOSPayment() {
    const summary = window.SalesManager.getCartSummary();
    const custSelect = document.getElementById('pos-customer-select');
    const methodSelect = document.getElementById('checkout-payment-method');
    const cashInput = document.getElementById('checkout-cash-amount');
    const notesInput = document.getElementById('checkout-notes');

    const customerId = custSelect ? custSelect.value : 'CUST-UMUM';
    const payMethod = methodSelect ? methodSelect.value : 'Tunai';
    const payAmount = Number(cashInput.value) || summary.grandTotal;
    const notes = notesInput ? notesInput.value : '';

    let customer = { id: 'CUST-UMUM', name: 'Pelanggan Umum', phone: '-' };
    if (customerId !== 'CUST-UMUM') {
      const found = window.DimzzDB.findById('customers', customerId, 'id');
      if (found) customer = found;
    }

    try {
      const sale = window.SalesManager.processSale({
        customer,
        payMethod,
        payAmount,
        notes
      });

      // Close checkout modal
      const modal = document.getElementById('modal-pos-checkout');
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }

      this.renderPOSCart();
      window.InvoicePrinter.showInvoiceModal(sale);

    } catch (e) {
      alert(e.message);
    }
  }

  // ==========================================
  // INVENTORY & STOK OPNAME VIEW
  // ==========================================
  renderInventory() {
    const container = document.getElementById('inventory-table-tbody');
    if (!container) return;

    const products = window.ProductManager.getProducts();
    if (products.length === 0) {
      container.innerHTML = `<tr><td colspan="8" class="text-center py-8 text-gray-400">Tidak ada produk ditemukan.</td></tr>`;
      return;
    }

    container.innerHTML = products.map(p => {
      const isLow = Number(p.stock) <= Number(p.min_stock);
      const margin = p.sell_price > 0 ? Math.round(((p.sell_price - p.hpp) / p.sell_price) * 100) : 0;

      return `
        <tr>
          <td class="font-mono font-bold text-blue-600">${p.sku}</td>
          <td>
            <div class="font-bold text-gray-900 dark:text-white">${p.name}</div>
            <div class="text-xs text-gray-400">${p.barcode ? 'Barcode: ' + p.barcode : ''}</div>
          </td>
          <td><span class="badge badge-info">${p.category}</span></td>
          <td class="text-center">
            <span class="font-extrabold ${isLow ? 'text-red-600 font-mono' : 'text-gray-800 dark:text-gray-200'}">${p.stock}</span> 
            <span class="text-xs text-gray-400">${p.unit}</span>
            ${isLow ? `<span class="badge badge-danger text-[10px] ml-1">Menipis!</span>` : ''}
          </td>
          <td class="text-right font-mono text-gray-600 dark:text-gray-400">${formatRupiah(p.hpp)}</td>
          <td class="text-right font-mono font-bold text-gray-900 dark:text-white">${formatRupiah(p.sell_price)}</td>
          <td class="text-center font-bold text-emerald-600 text-xs">${margin}%</td>
          <td class="text-center">
            <div class="flex items-center justify-center gap-1.5">
              <button onclick="window.DimzzApp.openStockOpnameModal('${p.sku}')" title="Stok Opname" class="p-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-lg text-xs">
                <i class="fa-solid fa-clipboard-check"></i> Opname
              </button>
              <button onclick="window.DimzzApp.openProductModal('${p.sku}')" title="Edit Barang" class="p-1.5 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg text-xs">
                <i class="fa-solid fa-pen"></i>
              </button>
              ${window.DimzzAuth.isOwner() ? `
                <button onclick="window.DimzzApp.deleteProduct('${p.sku}')" title="Hapus Barang" class="p-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs">
                  <i class="fa-solid fa-trash"></i>
                </button>
              ` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  openProductModal(sku = null) {
    const modal = document.getElementById('modal-product');
    const form = document.getElementById('form-product');
    const title = document.getElementById('product-modal-title');

    if (!modal || !form) return;

    form.reset();

    if (sku) {
      const prod = window.DimzzDB.findById('products', sku, 'sku');
      if (prod) {
        title.textContent = 'Edit Data Barang';
        document.getElementById('prod-sku').value = prod.sku;
        document.getElementById('prod-sku').readOnly = true;
        document.getElementById('prod-name').value = prod.name;
        document.getElementById('prod-category').value = prod.category;
        document.getElementById('prod-unit').value = prod.unit;
        document.getElementById('prod-stock').value = prod.stock;
        document.getElementById('prod-min-stock').value = prod.min_stock;
        document.getElementById('prod-buy-price').value = prod.buy_price;
        document.getElementById('prod-hpp').value = prod.hpp;
        document.getElementById('prod-sell-price').value = prod.sell_price;
        document.getElementById('prod-barcode').value = prod.barcode || '';
        if (document.getElementById('prod-card-color')) document.getElementById('prod-card-color').value = prod.card_color || 'crypto-card-1';
        if (document.getElementById('prod-tag')) document.getElementById('prod-tag').value = prod.tag || '';
        if (document.getElementById('prod-desc')) document.getElementById('prod-desc').value = prod.desc || '';
        document.getElementById('prod-is-edit').value = 'true';

        // Tampilkan foto produk yang sudah ada (jika ada)
        if (prod.image_url) {
          this.setProductImagePreview(prod.image_url, prod.fallback_image);
        } else {
          this.clearProductImageUpload();
        }
      }
    } else {
      title.textContent = 'Tambah Barang Baru';
      const nextSku = 'BRG-' + String(window.DimzzDB.get('products').length + 1).padStart(3, '0');
      document.getElementById('prod-sku').value = nextSku;
      document.getElementById('prod-sku').readOnly = false;
      document.getElementById('prod-category').value = '';
      if (document.getElementById('prod-card-color')) document.getElementById('prod-card-color').value = 'crypto-card-1';
      if (document.getElementById('prod-tag')) document.getElementById('prod-tag').value = 'Menu Rekomendasi';
      if (document.getElementById('prod-desc')) document.getElementById('prod-desc').value = '';
      document.getElementById('prod-is-edit').value = 'false';

      // Reset upload foto ke kosong (karena opsional)
      this.clearProductImageUpload();
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  // --- HANDLER UPLOAD FOTO PRODUK KE LINK LH3 & GOOGLE SHEETS ---
  async handleProductImageUpload(input) {
    const file = input.files && input.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('File yang dipilih harus berupa gambar (JPG, PNG, WEBP, dll.)!');
      input.value = '';
      return;
    }

    // Maksimal 5MB
    if (file.size > 5 * 1024 * 1024) {
      alert('Ukuran foto terlalu besar. Maksimal 5MB!');
      input.value = '';
      return;
    }

    const badge = document.getElementById('prod-upload-status-badge');
    if (badge) badge.textContent = 'Memproses foto...';

    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64Data = e.target.result;
      const sku = document.getElementById('prod-sku').value || 'temp';

      // Tampilkan pratinjau langsung di UI
      const previewImg = document.getElementById('prod-image-preview-img');
      const previewUrl = document.getElementById('prod-image-preview-url');
      const emptyView = document.getElementById('prod-image-empty-view');
      const previewView = document.getElementById('prod-image-preview-view');
      const base64Input = document.getElementById('prod-image-base64');
      const urlInput = document.getElementById('prod-image-url');

      if (previewImg) previewImg.src = base64Data;
      if (base64Input) base64Input.value = base64Data;
      if (emptyView) emptyView.classList.add('hidden');
      if (previewView) {
        previewView.classList.remove('hidden');
        previewView.classList.add('flex');
      }

      // Generate Link lh3 & Sync ke Google Drive/Sheets jika terhubung
      try {
        if (badge) badge.textContent = 'Mengunggah & generate link lh3...';
        const uploadRes = await window.SheetsSync.uploadProductImage(base64Data, file.name, file.type, sku);
        
        const finalLh3Url = uploadRes.lh3Url;
        if (urlInput) urlInput.value = finalLh3Url;
        if (previewUrl) previewUrl.textContent = finalLh3Url;
        if (badge) badge.textContent = '✓ Link lh3 siap';
      } catch (err) {
        console.warn('Fallback link lh3 lokal:', err);
        const fallbackUrl = `https://lh3.googleusercontent.com/d/prod_${sku.toLowerCase()}_${Date.now()}`;
        if (urlInput) urlInput.value = fallbackUrl;
        if (previewUrl) previewUrl.textContent = fallbackUrl;
        if (badge) badge.textContent = '✓ Link lh3 lokal siap';
      }
    };
    reader.readAsDataURL(file);
  }

  clearProductImageUpload() {
    const fileInput = document.getElementById('prod-image-file');
    const urlInput = document.getElementById('prod-image-url');
    const base64Input = document.getElementById('prod-image-base64');
    const emptyView = document.getElementById('prod-image-empty-view');
    const previewView = document.getElementById('prod-image-preview-view');
    const badge = document.getElementById('prod-upload-status-badge');

    if (fileInput) fileInput.value = '';
    if (urlInput) urlInput.value = '';
    if (base64Input) base64Input.value = '';

    if (emptyView) emptyView.classList.remove('hidden');
    if (previewView) {
      previewView.classList.add('hidden');
      previewView.classList.remove('flex');
    }
    if (badge) badge.textContent = 'Opsional (tanpa foto)';
  }

  setProductImagePreview(url, fallback = '') {
    const emptyView = document.getElementById('prod-image-empty-view');
    const previewView = document.getElementById('prod-image-preview-view');
    const previewImg = document.getElementById('prod-image-preview-img');
    const previewUrl = document.getElementById('prod-image-preview-url');
    const urlInput = document.getElementById('prod-image-url');
    const badge = document.getElementById('prod-upload-status-badge');

    if (urlInput) urlInput.value = url;
    if (previewUrl) previewUrl.textContent = url;
    if (previewImg) {
      previewImg.src = url;
      previewImg.onerror = function() {
        if (fallback) previewImg.src = fallback;
      };
    }

    if (emptyView) emptyView.classList.add('hidden');
    if (previewView) {
      previewView.classList.remove('hidden');
      previewView.classList.add('flex');
    }
    if (badge) badge.textContent = '✓ Foto aktif';
  }

  saveProductFromForm() {
    const isEdit = document.getElementById('prod-is-edit').value === 'true';
    const sku = document.getElementById('prod-sku').value;
    const uploadedUrl = document.getElementById('prod-image-url') ? document.getElementById('prod-image-url').value.trim() : '';
    const uploadedBase64 = document.getElementById('prod-image-base64') ? document.getElementById('prod-image-base64').value : '';

    // Cek jika produk yang diedit sudah punya foto sebelumnya
    let finalImageUrl = uploadedUrl;
    let fallbackImage = uploadedBase64 || '';
    if (isEdit) {
      const existing = window.DimzzDB.findById('products', sku, 'sku');
      if (existing) {
        if (!finalImageUrl && !uploadedBase64) {
          // Jika tidak ada foto baru diupload dan field dibiarkan kosong, tetap gunakan foto lama atau kosongkan
          finalImageUrl = existing.image_url || '';
          fallbackImage = existing.fallback_image || '';
        }
      }
    }

    // Jika user memilih tidak upload foto (opsional), beri placeholder elegan
    if (!finalImageUrl) {
      finalImageUrl = `https://lh3.googleusercontent.com/d/product_${sku.toLowerCase()}`;
      if (!fallbackImage) {
        fallbackImage = 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=300&auto=format&fit=crop&q=80';
      }
    }

    const prodData = {
      isEdit,
      sku: sku,
      name: document.getElementById('prod-name').value.trim(),
      category: (document.getElementById('prod-category').value || 'Bahan Baku').trim(),
      unit: document.getElementById('prod-unit').value.trim() || 'Pcs',
      stock: Number(document.getElementById('prod-stock').value) || 0,
      min_stock: Number(document.getElementById('prod-min-stock').value) || 0,
      buy_price: Number(document.getElementById('prod-buy-price').value) || 0,
      hpp: Number(document.getElementById('prod-hpp').value) || Number(document.getElementById('prod-buy-price').value) || 0,
      sell_price: Number(document.getElementById('prod-sell-price').value) || 0,
      barcode: document.getElementById('prod-barcode').value.trim(),
      image_url: finalImageUrl,
      fallback_image: fallbackImage,
      card_color: document.getElementById('prod-card-color') ? document.getElementById('prod-card-color').value : 'crypto-card-1',
      tag: document.getElementById('prod-tag') ? document.getElementById('prod-tag').value.trim() : 'Menu Pilihan',
      desc: document.getElementById('prod-desc') ? document.getElementById('prod-desc').value.trim() : ''
    };

    try {
      window.ProductManager.saveProduct(prodData);
      alert('Data produk & foto berhasil disimpan!');
      this.closeModal('modal-product');
      this.render();
    } catch (e) {
      alert(e.message);
    }
  }

  deleteProduct(sku) {
    if (confirm(`Yakin ingin menghapus produk SKU: ${sku}?`)) {
      try {
        window.ProductManager.deleteProduct(sku);
        alert('Produk berhasil dihapus.');
        this.render();
      } catch (e) {
        alert(e.message);
      }
    }
  }

  // --- STOK OPNAME MODAL ---
  openStockOpnameModal(sku) {
    const prod = window.DimzzDB.findById('products', sku, 'sku');
    if (!prod) return;

    const modal = document.getElementById('modal-stock-opname');
    document.getElementById('opname-sku').value = prod.sku;
    document.getElementById('opname-name').textContent = prod.name;
    document.getElementById('opname-system-stock').textContent = `${prod.stock} ${prod.unit}`;
    document.getElementById('opname-physical-count').value = prod.stock;
    document.getElementById('opname-reason').value = 'Koreksi Stok Fisik Rutin';
    document.getElementById('opname-notes').value = '';

    this.calcOpnameDiff(prod.stock, prod.stock, prod.hpp);

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  calcOpnameDiff(systemStock, physicalCount, hpp) {
    const diff = Number(physicalCount) - Number(systemStock);
    const diffEl = document.getElementById('opname-diff-display');
    const valEl = document.getElementById('opname-diff-value');

    if (!diffEl || !valEl) return;

    if (diff === 0) {
      diffEl.textContent = '0 (Cocok / Sesuai)';
      diffEl.className = 'font-bold text-emerald-600 font-mono';
      valEl.textContent = 'Rp 0';
    } else if (diff > 0) {
      diffEl.textContent = `+${diff} (Lebih Fisik)`;
      diffEl.className = 'font-bold text-blue-600 font-mono';
      valEl.textContent = formatRupiah(diff * hpp);
    } else {
      diffEl.textContent = `${diff} (Hilang / Rusak)`;
      diffEl.className = 'font-bold text-red-600 font-mono';
      valEl.textContent = `-${formatRupiah(Math.abs(diff) * hpp)} (Dicatat sbg Kerugian)`;
    }
  }

  submitStockOpnameFromForm() {
    const sku = document.getElementById('opname-sku').value;
    const physical = document.getElementById('opname-physical-count').value;
    const reason = document.getElementById('opname-reason').value;
    const notes = document.getElementById('opname-notes').value;

    try {
      window.ProductManager.submitStockOpname(sku, physical, reason, notes);
      alert('Stok Opname berhasil dicatat dan stok gudang telah diperbarui!');
      this.closeModal('modal-stock-opname');
      this.render();
    } catch (e) {
      alert(e.message);
    }
  }

  // ==========================================
  // PURCHASES (PEMBELIAN BARANG) VIEW
  // ==========================================
  renderPurchases() {
    const container = document.getElementById('purchases-table-tbody');
    if (!container) return;

    const purchases = window.PurchaseManager.getPurchases();
    if (purchases.length === 0) {
      container.innerHTML = `<tr><td colspan="7" class="text-center py-8 text-gray-400">Belum ada catatan pembelian barang.</td></tr>`;
      return;
    }

    container.innerHTML = purchases.map(po => {
      const itemsList = (po.items || []).map(i => `${i.name} (${i.qty}x)`).join(', ');
      return `
        <tr>
          <td class="font-mono font-bold text-amber-600">${po.id}</td>
          <td>${po.date}</td>
          <td class="font-bold">${po.supplier}</td>
          <td class="text-xs text-gray-600 max-w-xs truncate">${itemsList}</td>
          <td class="text-right font-bold font-mono">${formatRupiah(po.total)}</td>
          <td><span class="badge ${po.payment_status === 'Lunas' ? 'badge-success' : 'badge-warning'}">${po.payment_status}</span></td>
          <td class="text-xs text-gray-500">${po.created_by}</td>
        </tr>
      `;
    }).join('');
  }

  openPurchaseModalForSKU(sku = null) {
    const modal = document.getElementById('modal-purchase');
    const form = document.getElementById('form-purchase');
    if (!modal || !form) return;

    form.reset();
    document.getElementById('po-id').value = window.PurchaseManager.generatePOId();
    document.getElementById('po-date').value = new Date().toISOString().split('T')[0];

    // Populate product dropdown
    const select = document.getElementById('po-item-sku');
    const products = window.DimzzDB.get('products');
    select.innerHTML = products.map(p => `
      <option value="${p.sku}" data-price="${p.buy_price}" data-name="${p.name}" ${sku === p.sku ? 'selected' : ''}>
        ${p.name} (Beli: ${formatRupiah(p.buy_price)})
      </option>
    `).join('');

    this.updatePOItemPrice();

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  updatePOItemPrice() {
    const select = document.getElementById('po-item-sku');
    const priceInput = document.getElementById('po-item-price');
    if (select && priceInput) {
      const opt = select.selectedOptions[0];
      if (opt) {
        priceInput.value = opt.getAttribute('data-price') || 0;
      }
    }
  }

  submitPurchaseFromForm() {
    const poId = document.getElementById('po-id').value;
    const date = document.getElementById('po-date').value;
    const supplier = document.getElementById('po-supplier').value;
    const status = document.getElementById('po-payment-status').value;
    const notes = document.getElementById('po-notes').value;

    const select = document.getElementById('po-item-sku');
    const opt = select.selectedOptions[0];
    const sku = select.value;
    const name = opt ? opt.getAttribute('data-name') : '';
    const qty = Number(document.getElementById('po-item-qty').value) || 1;
    const price = Number(document.getElementById('po-item-price').value) || 0;

    try {
      window.PurchaseManager.createPurchase({
        id: poId,
        date,
        supplier,
        payment_status: status,
        notes,
        items: [{ sku, name, qty, price, subtotal: qty * price }]
      });

      alert('Pembelian berhasil dicatat! Stok bertambah dan HPP otomatis dihitung ulang.');
      this.closeModal('modal-purchase');
      this.render();
    } catch (e) {
      alert(e.message);
    }
  }

  // ==========================================
  // FINANCIAL REPORTS (LABA RUGI & NERACA) VIEW
  // ==========================================
  renderReports() {
    const income = window.ReportManager.calculateIncomeStatement();
    const balance = window.ReportManager.calculateBalanceSheet();

    // 1. Laba Rugi
    const elRevGross = document.getElementById('rep-rev-gross');
    const elRevDisc = document.getElementById('rep-rev-discount');
    const elRevNet = document.getElementById('rep-rev-net');
    const elHPP = document.getElementById('rep-hpp');
    const elGrossProfit = document.getElementById('rep-gross-profit');
    const elGrossMargin = document.getElementById('rep-gross-margin');
    const elNetProfit = document.getElementById('rep-net-profit');
    const elNetMargin = document.getElementById('rep-net-margin');
    const elExpensesList = document.getElementById('rep-expenses-list');
    const elTotalExpenses = document.getElementById('rep-total-expenses');

    if (elRevGross) elRevGross.textContent = formatRupiah(income.grossSales);
    if (elRevDisc) elRevDisc.textContent = `-${formatRupiah(income.totalDiscount)}`;
    if (elRevNet) elRevNet.textContent = formatRupiah(income.netSales);
    if (elHPP) elHPP.textContent = `(${formatRupiah(income.totalHPP)})`;
    if (elGrossProfit) elGrossProfit.textContent = formatRupiah(income.grossProfit);
    if (elGrossMargin) elGrossMargin.textContent = `Margin Kotor: ${income.grossMargin}%`;
    if (elNetProfit) elNetProfit.textContent = formatRupiah(income.netProfit);
    if (elNetMargin) elNetMargin.textContent = `Margin Bersih: ${income.netMargin}%`;
    if (elTotalExpenses) elTotalExpenses.textContent = `(${formatRupiah(income.totalOperatingExpenses)})`;

    if (elExpensesList) {
      const keys = Object.keys(income.expenseBreakdown);
      if (keys.length === 0) {
        elExpensesList.innerHTML = `<div class="text-xs text-gray-400 py-1">Tidak ada beban tercatat pada periode ini.</div>`;
      } else {
        elExpensesList.innerHTML = keys.map(k => `
          <div class="flex justify-between py-1 text-xs text-gray-600 dark:text-gray-300">
            <span>• Beban ${k}</span>
            <span class="font-mono font-medium">${formatRupiah(income.expenseBreakdown[k])}</span>
          </div>
        `).join('');
      }
    }

    // 2. Neraca
    const elAsetKas = document.getElementById('rep-bs-kas');
    const elAsetPiutang = document.getElementById('rep-bs-piutang');
    const elAsetPersediaan = document.getElementById('rep-bs-persediaan');
    const elTotalAsetLancar = document.getElementById('rep-bs-total-lancar');
    const elAsetTetap = document.getElementById('rep-bs-aset-tetap');
    const elTotalAset = document.getElementById('rep-bs-total-aset');

    const elKewajibanHutang = document.getElementById('rep-bs-hutang');
    const elEkuitasModal = document.getElementById('rep-bs-modal');
    const elEkuitasLaba = document.getElementById('rep-bs-laba-berjalan');
    const elTotalPasiva = document.getElementById('rep-bs-total-pasiva');
    const elBalanceStatus = document.getElementById('rep-bs-balance-badge');

    if (elAsetKas) elAsetKas.textContent = formatRupiah(balance.asetLancar.totalKasBank);
    if (elAsetPiutang) elAsetPiutang.textContent = formatRupiah(balance.asetLancar.piutangUsaha);
    if (elAsetPersediaan) elAsetPersediaan.textContent = formatRupiah(balance.asetLancar.persediaanBarang);
    if (elTotalAsetLancar) elTotalAsetLancar.textContent = formatRupiah(balance.asetLancar.total);
    if (elAsetTetap) elAsetTetap.textContent = formatRupiah(balance.asetTetap.total);
    if (elTotalAset) elTotalAset.textContent = formatRupiah(balance.totalAset);

    if (elKewajibanHutang) elKewajibanHutang.textContent = formatRupiah(balance.kewajiban.hutangUsaha);
    if (elEkuitasModal) elEkuitasModal.textContent = formatRupiah(balance.ekuitas.modalAwal);
    if (elEkuitasLaba) elEkuitasLaba.textContent = formatRupiah(balance.ekuitas.labaBerjalan);
    if (elTotalPasiva) elTotalPasiva.textContent = formatRupiah(balance.totalLiabilitasDanEkuitas);

    if (elBalanceStatus) {
      if (balance.isBalanced) {
        elBalanceStatus.innerHTML = `<span class="badge badge-success">✓ NERACA SEIMBANG (BALANCE)</span>`;
      } else {
        elBalanceStatus.innerHTML = `<span class="badge badge-danger">! BELUM SEIMBANG</span>`;
      }
    }
  }

  setReportPeriod(preset) {
    window.ReportManager.setPresetPeriod(preset);
    // Update active button state
    document.querySelectorAll('.report-period-btn').forEach(btn => {
      if (btn.getAttribute('data-period') === preset) {
        btn.classList.add('bg-blue-600', 'text-white');
        btn.classList.remove('bg-gray-100', 'text-gray-700');
      } else {
        btn.classList.remove('bg-blue-600', 'text-white');
        btn.classList.add('bg-gray-100', 'text-gray-700');
      }
    });
    this.renderReports();
  }

  openAddExpenseModal() {
    const modal = document.getElementById('modal-expense');
    const form = document.getElementById('form-expense');
    if (!modal || !form) return;
    form.reset();
    document.getElementById('exp-date').value = new Date().toISOString().split('T')[0];
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  submitExpenseFromForm() {
    const category = document.getElementById('exp-category').value;
    const description = document.getElementById('exp-desc').value;
    const amount = Number(document.getElementById('exp-amount').value) || 0;
    const date = document.getElementById('exp-date').value;

    try {
      window.ReportManager.addExpense({ category, description, amount, date });
      alert('Beban operasional berhasil dicatat ke laporan laba rugi!');
      this.closeModal('modal-expense');
      this.render();
    } catch (e) {
      alert(e.message);
    }
  }

  // ==========================================
  // CRM (PELANGGAN) VIEW
  // ==========================================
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

  // ==========================================
  // USERS MANAGEMENT VIEW (OWNER ONLY)
  // ==========================================
  renderUsers() {
    const container = document.getElementById('users-table-tbody');
    if (!container) return;

    const users = window.DimzzDB.get('users');
    container.innerHTML = users.map(u => `
      <tr>
        <td class="font-mono font-bold">${u.id}</td>
        <td>
          <div class="font-bold text-gray-900 dark:text-white">${u.name}</div>
          <div class="text-xs text-gray-400">${u.email}</div>
        </td>
        <td><span class="badge ${u.role === 'owner' ? 'badge-purple' : 'badge-info'}">${u.role.toUpperCase()}</span></td>
        <td class="font-mono text-xs">${u.phone || '-'}</td>
        <td><span class="badge ${u.status === 'active' ? 'badge-success' : 'badge-danger'}">${u.status}</span></td>
        <td class="text-center">
          ${u.id !== 'USR-001' ? `
            <button onclick="window.DimzzApp.toggleUserStatus('${u.id}')" class="px-2.5 py-1 text-xs bg-gray-100 hover:bg-gray-200 rounded font-semibold">
              ${u.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
            </button>
          ` : '<span class="text-xs text-gray-400">Master Owner</span>'}
        </td>
      </tr>
    `).join('');
  }

  toggleUserStatus(userId) {
    const user = window.DimzzDB.findById('users', userId, 'id');
    if (!user) return;
    const newStatus = user.status === 'active' ? 'inactive' : 'active';
    window.DimzzDB.update('users', userId, { status: newStatus }, 'id');
    this.renderUsers();
  }

  openAddUserModal() {
    const modal = document.getElementById('modal-user');
    const form = document.getElementById('form-user');
    if (!modal || !form) return;
    form.reset();
    document.getElementById('user-new-id').value = 'USR-' + String(window.DimzzDB.get('users').length + 1).padStart(3, '0');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  submitUserFromForm() {
    const newUser = {
      id: document.getElementById('user-new-id').value,
      name: document.getElementById('user-new-name').value,
      email: document.getElementById('user-new-email').value,
      password: document.getElementById('user-new-password').value,
      role: document.getElementById('user-new-role').value,
      phone: document.getElementById('user-new-phone').value,
      status: 'active',
      created_at: new Date().toISOString()
    };

    window.DimzzDB.insert('users', newUser);
    alert('User berhasil ditambahkan ke database!');
    this.closeModal('modal-user');
    this.renderUsers();
  }

  // ==========================================
  // SETTINGS & GOOGLE SHEETS VIEW (OWNER ONLY)
  // ==========================================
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
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    };

    setVal('set-company-name', settings.company_name);
    setVal('set-company-address', settings.company_address);
    setVal('set-company-phone', settings.company_phone);
    setVal('set-company-email', settings.company_email);
    setVal('set-invoice-footer', settings.invoice_footer);
    setVal('set-sheets-url', settings.google_sheets_url);

    const syncStatusEl = document.getElementById('settings-sheets-status');
    if (syncStatusEl) {
      if (settings.google_sheets_connected) {
        syncStatusEl.innerHTML = `
          <span class="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full font-bold text-xs">
            ✓ Terhubung dengan Google Sheets
          </span>
          <span class="text-xs text-gray-400 ml-2">Terakhir sinkron: ${settings.last_sync ? new Date(settings.last_sync).toLocaleString('id-ID') : '-'}</span>
        `;
      } else {
        syncStatusEl.innerHTML = `
          <span class="inline-flex items-center gap-1.5 px-3 py-1 bg-gray-100 text-gray-700 rounded-full font-bold text-xs">
            ○ Menggunakan Database Lokal (Offline)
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
    try {
      const res = await window.SheetsSync.testConnection(url);
      alert('Sukses! ' + res.message);
      this.render();
    } catch (e) {
      alert('Gagal: ' + e.message);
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

  // ==========================================
  // AUTH & LOGIN MODAL
  // ==========================================
  showLoginModal() {
    const modal = document.getElementById('modal-login');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  hideLoginModal() {
    const modal = document.getElementById('modal-login');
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
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const remember = document.getElementById('login-remember').checked;

    const res = window.DimzzAuth.login(email, password, remember);
    if (res.success) {
      this.hideLoginModal();
      this.applyUserRoleUI();
      this.navigate('dashboard');
    } else {
      alert(res.message);
    }
  }

  closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) {
      el.classList.add('hidden');
      el.classList.remove('flex');
    }
  }
}

// Instantiate App when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.DimzzApp = new DimzzApp();
});
