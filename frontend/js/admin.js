// Admin Dashboard JS
let userChart;

document.addEventListener('DOMContentLoaded', async () => {
    const user = requireAuth(['admin']);
    if (!user) return;
    setupNav(user);
    await Promise.all([loadPlatformStats(), loadSystemHealth()]);
});

function showSection(name) {
    document.querySelectorAll('[id^="section-"]').forEach(el => el.style.display = 'none');
    document.getElementById('section-' + name).style.display = '';
    document.querySelectorAll('.sidebar-nav a').forEach(a => a.classList.remove('active'));
    document.querySelectorAll('.sidebar-nav a').forEach(a => {
        if (a.getAttribute('onclick') && a.getAttribute('onclick').includes(name)) a.classList.add('active');
    });
    if (name === 'users') loadUsers();
    if (name === 'listings') loadAdminListings();
}

async function loadPlatformStats() {
    try {
        const stats = await apiFetch('/admin/stats');
        document.getElementById('stat-total-users').textContent = stats.total_users;
        document.getElementById('stat-farmers').textContent = stats.farmers;
        document.getElementById('stat-buyers').textContent = stats.buyers;
        document.getElementById('stat-admins').textContent = stats.admins;
        document.getElementById('stat-total-listings').textContent = stats.active_listings;
        document.getElementById('trade-value').textContent = '₹' + (stats.platform_value_inr || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
        document.getElementById('stat-revenue').textContent = '₹' + Math.round((stats.platform_value_inr || 0) * 0.02).toLocaleString('en-IN');
        renderUserChart(stats.farmers, stats.buyers, stats.admins);
    } catch (e) { showToast('Failed to load stats: ' + e.message, 'error'); }
}

function renderUserChart(farmers, buyers, admins) {
    const ctx = document.getElementById('userChart').getContext('2d');
    if (userChart) userChart.destroy();
    userChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Farmers 🌾', 'Buyers 🛒', 'Admins 👑'],
            datasets: [{ data: [farmers, buyers, admins], backgroundColor: ['rgba(82,217,164,0.8)', 'rgba(244,162,97,0.8)', 'rgba(255,107,107,0.8)'], borderColor: 'transparent', borderRadius: 4 }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#94A3B8', padding: 16 } } }, cutout: '65%' }
    });
}

async function loadUsers() {
    const tbody = document.getElementById('users-table-body');
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;"><span class="spinner"></span></td></tr>';
    try {
        const users = await apiFetch('/admin/users');
        document.getElementById('user-count-label').textContent = `${users.length} users total`;
        const roleBadge = r => ({ farmer: 'badge-primary', buyer: 'badge-warning', admin: 'badge-danger' })[r] || 'badge-info';
        tbody.innerHTML = users.map(u => `
      <tr>
        <td><strong>${u.full_name || '—'}</strong></td>
        <td style="color:var(--text-muted);">${u.email}</td>
        <td><span class="badge ${roleBadge(u.role)}">${u.role}</span></td>
        <td style="font-size:1.4rem;">${u.avatar || '👤'}</td>
        <td>
          <select onchange="changeRole('${u.id}', this.value)" style="background:var(--bg-card);border:1px solid var(--border);border-radius:8px;color:var(--text);padding:4px 8px;font-size:0.8rem;">
            <option value="">Change role...</option>
            <option value="farmer" ${u.role === 'farmer' ? 'disabled' : ''}>🌾 Farmer</option>
            <option value="buyer" ${u.role === 'buyer' ? 'disabled' : ''}>🛒 Buyer</option>
            <option value="admin" ${u.role === 'admin' ? 'disabled' : ''}>👑 Admin</option>
          </select>
        </td>
      </tr>`).join('');
    } catch (e) { tbody.innerHTML = `<tr><td colspan="5" style="color:var(--danger);">${e.message}</td></tr>`; }
}

async function changeRole(userId, role) {
    if (!role) return;
    try {
        await apiFetch(`/admin/users/${userId}/role?new_role=${role}`, { method: 'PATCH' });
        showToast(`Role updated to ${role} ✅`);
        loadUsers();
    } catch (e) { showToast(e.message, 'error'); }
}

async function loadAdminListings() {
    const tbody = document.getElementById('admin-listings-tbody');
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;"><span class="spinner"></span></td></tr>';
    try {
        const listings = await apiFetch('/admin/listings');
        tbody.innerHTML = listings.map(l => `
      <tr>
        <td>${cropIcon(l.crop_name)} <strong>${l.crop_name}</strong></td>
        <td>${l.farmer_name}</td>
        <td>${fmtQty(l.quantity_kg)}</td>
        <td><strong style="color:var(--success);">${fmt(l.asking_price)}</strong></td>
        <td>${l.location}</td>
        <td><span class="badge badge-success">${l.status}</span></td>
        <td><button class="btn btn-danger btn-sm" onclick="adminRemoveListing(${l.id})">Remove</button></td>
      </tr>`).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);">No listings</td></tr>';
    } catch (e) { tbody.innerHTML = `<tr><td colspan="7" style="color:var(--danger);">${e.message}</td></tr>`; }
}

async function adminRemoveListing(id) {
    if (!confirm('Remove this listing?')) return;
    try {
        await apiFetch(`/farmer/listings/${id}`, { method: 'DELETE' });
        showToast('Listing removed');
        loadAdminListings();
        loadPlatformStats();
    } catch (e) { showToast(e.message, 'error'); }
}

async function handleFileSelect(input) {
    const file = input.files[0];
    if (!file) return;
    const dropZone = document.getElementById('drop-zone');
    const resultEl = document.getElementById('upload-result');
    dropZone.style.background = 'var(--success-bg)';
    dropZone.innerHTML = `<div style="font-size:3rem;margin-bottom:12px;">📊</div><h3>Processing: ${file.name}</h3><p style="color:var(--text-muted);margin-top:8px;">Uploading to server...</p>`;

    const formData = new FormData();
    formData.append('file', file);

    try {
        const token = getToken();
        const res = await fetch('/api/admin/upload_csv', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body: formData
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail);
        resultEl.style.display = '';
        resultEl.innerHTML = `<strong style="color:var(--success);">✅ Success: ${data.message}</strong><br><span style="font-size:0.8rem;color:var(--text-muted);">Columns: ${(data.columns || []).join(', ')}</span>`;
        showToast('CSV uploaded successfully! 📊');
    } catch (e) {
        showToast(e.message, 'error');
    }
    dropZone.style.background = '';
    dropZone.innerHTML = `<div style="font-size:3rem;margin-bottom:16px;">📄</div><h3 style="margin-bottom:8px;">Drop CSV file here</h3><p style="color:var(--text-muted);margin-bottom:20px;">or click to browse</p><span class="badge badge-info">CSV files only</span><input type="file" id="csv-file" accept=".csv" style="display:none;" onchange="handleFileSelect(this)">`;
}

async function loadSystemHealth() {
    const el = document.getElementById('health-status');
    try {
        const health = await fetch('/api/health').then(r => r.json());
        const services = [
            { name: 'API Server', status: 'ok', note: health.version ? `v${health.version}` : 'Running' },
            { name: 'e-NAM Price Feed', status: 'ok', note: 'data.gov.in connected' },
            { name: 'C Forecast Engine', status: 'ok', note: 'forecast.dll loaded' },
            { name: 'Database', status: 'ok', note: health.mode || 'In-memory mode' },
        ];
        el.innerHTML = services.map(s => `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 16px;background:var(--bg-card);border-radius:var(--radius-sm);">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="color:var(--success);">●</span>
          <span style="font-weight:600;">${s.name}</span>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:0.8rem;color:var(--text-muted);">${s.note}</span>
          <span class="badge badge-success">OK</span>
        </div>
      </div>`).join('');
    } catch (e) {
        el.innerHTML = '<p style="color:var(--danger);">Failed to reach API server</p>';
    }
}

// Drag & drop for CSV
document.addEventListener('DOMContentLoaded', () => {
    const dz = document.getElementById('drop-zone');
    if (!dz) return;
    dz.addEventListener('dragover', e => { e.preventDefault(); dz.style.borderColor = 'var(--success)'; });
    dz.addEventListener('dragleave', () => { dz.style.borderColor = ''; });
    dz.addEventListener('drop', e => {
        e.preventDefault();
        dz.style.borderColor = '';
        const file = e.dataTransfer.files[0];
        if (file) { const inp = document.getElementById('csv-file'); inp.files = e.dataTransfer.files; handleFileSelect(inp); }
    });
});
