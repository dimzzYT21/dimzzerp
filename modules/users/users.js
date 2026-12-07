/**
 * DimzzERP Module: Manajemen User & Karyawan
 * Folder: modules/users/
 */

window.DimzzApp.registerModule('users', class {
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
    const updated = window.DimzzDB.update('users', userId, { status: newStatus, updated_at: new Date().toISOString() }, 'id');
    if (updated && window.SheetsSync && window.SheetsSync.isConnected()) {
      window.SheetsSync.saveUser(updated).catch(console.warn);
    }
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
    if (window.SheetsSync && window.SheetsSync.isConnected()) {
      window.SheetsSync.saveUser(newUser).catch(console.warn);
    }
    alert('User berhasil ditambahkan ke database!');
    this.closeModal('modal-user');
    this.renderUsers();
  }
});
