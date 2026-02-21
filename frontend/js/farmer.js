// Farmer Dashboard JS
let priceChart, forecastChart;
let markets = [], crops = [];

document.addEventListener('DOMContentLoaded', async () => {
    const user = requireAuth(['farmer', 'admin']);
    if (!user) return;
    setupNav(user);
    document.getElementById('farmer-name').textContent = user.full_name || user.email.split('@')[0];

    await Promise.all([loadMarkets(), loadCrops(), loadStats(), loadRecentListings(), loadTicker()]);
    initializeSectionFromHash();
});

function showSection(name) {
    document.querySelectorAll('[id^="section-"]').forEach(el => el.style.display = 'none');
    document.getElementById('section-' + name).style.display = '';
    document.querySelectorAll('.sidebar-nav a').forEach(a => a.classList.remove('active'));
    document.querySelectorAll('.sidebar-nav a').forEach(a => {
        if (a.getAttribute('onclick') && a.getAttribute('onclick').includes(name)) a.classList.add('active');
    });

    if (name === 'prices') loadLivePrices();
    if (name === 'listings') loadMyListings();
    if (name === 'alerts') loadAlerts();
}

function initializeSectionFromHash() { showSection('overview'); }

async function loadMarkets() {
    markets = await apiFetch('/forecast/markets');
    const selects = ['quick-market-select', 'f-market-select'];
    selects.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.innerHTML = markets.map(m => `<option value="${m.id}">${m.name} — ${m.location}</option>`).join('');
    });
}

async function loadCrops() {
    crops = await apiFetch('/forecast/crops');
    const selects = ['quick-crop-select', 'f-crop-select'];
    selects.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.innerHTML = crops.map(c => `<option value="${c.id}">${cropIcon(c.name)} ${c.name}</option>`).join('');
    });
}

async function loadStats() {
    try {
        const stats = await apiFetch('/farmer/stats');
        document.getElementById('stat-listings').textContent = stats.active_listings;
        document.getElementById('stat-qty').textContent = stats.total_quantity_kg.toLocaleString();
    } catch (e) { }
}

async function loadTicker() {
    try {
        const data = await apiFetch('/prices/live');
        const prices = data.prices || [];
        if (prices.length === 0) return;
        const items = prices.map((p, i) => {
            const rand = (Math.random() - 0.45) * 4;
            const dir = rand > 0 ? 'trend-up' : 'trend-down';
            const arr = rand > 0 ? '▲' : '▼';
            return `<span class="ticker-item"><span class="name">${p.commodity} / ${p.market.split(' ')[0]}</span><span class="price ${dir}">${fmt(p.modal_price)} ${arr}${Math.abs(rand).toFixed(1)}%</span></span>`;
        });
        const doubled = [...items, ...items].join('');
        document.getElementById('ticker-inner').innerHTML = doubled;
    } catch (e) { }
}

async function loadRecentListings() {
    try {
        const listings = await apiFetch('/farmer/listings/my');
        const el = document.getElementById('recent-listings-list');
        if (!listings.length) {
            el.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:20px 0;">No listings yet. <a href="#" onclick="showSection(\'listings\')" style="color:var(--success);">Post your first listing →</a></p>';
            return;
        }
        el.innerHTML = listings.slice(0, 3).map(l => listingRowHTML(l)).join('');
    } catch (e) { document.getElementById('recent-listings-list').innerHTML = '<p style="color:var(--danger);">Failed to load listings</p>'; }
}

function listingRowHTML(l) {
    return `<div style="display:flex;align-items:center;justify-content:space-between;padding:14px 0;border-bottom:1px solid var(--border);">
    <div style="display:flex;align-items:center;gap:12px;">
      <span style="font-size:1.6rem;">${cropIcon(l.crop_name)}</span>
      <div><div style="font-weight:600;">${l.crop_name}</div><div style="font-size:0.8rem;color:var(--text-muted);">${fmtQty(l.quantity_kg)} · ${l.location}</div></div>
    </div>
    <div style="text-align:right;">
      <div style="font-weight:700;color:var(--success);">${fmt(l.asking_price)}</div>
      <span class="badge badge-success">${l.status}</span>
    </div>
  </div>`;
}

async function loadMyListings() {
    const grid = document.getElementById('listings-grid');
    grid.innerHTML = '<div class="skeleton" style="height:200px;"></div>'.repeat(3);
    try {
        const listings = await apiFetch('/farmer/listings/my');
        if (!listings.length) {
            grid.innerHTML = '<div class="glass-card" style="grid-column:1/-1;text-align:center;padding:48px;"><div style="font-size:3rem;margin-bottom:16px;">🌾</div><h3>No listings yet</h3><p style="color:var(--text-muted);">Post your first crop listing to connect with buyers.</p></div>';
            return;
        }
        grid.innerHTML = listings.map(l => listingCardHTML(l)).join('');
    } catch (e) { grid.innerHTML = '<p style="color:var(--danger);">Failed to load</p>'; }
}

function listingCardHTML(l) {
    return `<div class="listing-card">
    <div class="listing-header">
      <div><span class="crop-icon">${cropIcon(l.crop_name)}</span><h3 style="margin-top:8px;">${l.crop_name}</h3><span class="badge badge-success">${l.status}</span></div>
      <div style="text-align:right;"><div class="listing-price">${fmt(l.asking_price)}</div><div class="listing-unit">per quintal</div></div>
    </div>
    <div class="listing-meta">
      <span>📦 ${fmtQty(l.quantity_kg)}</span>
      <span>📍 ${l.location}</span>
      ${l.description ? `<span>📝 ${l.description}</span>` : ''}
    </div>
    <button class="btn btn-danger btn-sm btn-full" style="margin-top:16px;" onclick="deleteListing(${l.id})">Remove Listing</button>
  </div>`;
}

async function deleteListing(id) {
    if (!confirm('Remove this listing?')) return;
    try {
        await apiFetch(`/farmer/listings/${id}`, { method: 'DELETE' });
        showToast('Listing removed');
        loadMyListings();
        loadStats();
    } catch (e) { showToast(e.message, 'error'); }
}

function openListingModal() {
    document.getElementById('listing-modal').classList.add('open');
    document.getElementById('post-listing-btn').onclick = async () => {
        const crop_name = document.getElementById('l-crop').value.trim();
        const quantity_kg = parseFloat(document.getElementById('l-qty').value);
        const asking_price = parseFloat(document.getElementById('l-price').value);
        const location = document.getElementById('l-location').value.trim();
        const description = document.getElementById('l-desc').value.trim();
        const contact = document.getElementById('l-contact').value.trim();
        if (!crop_name || !quantity_kg || !asking_price || !location) { showToast('Please fill all required fields', 'error'); return; }
        try {
            await apiFetch('/farmer/listings', { method: 'POST', body: JSON.stringify({ crop_name, quantity_kg, asking_price, location, description, contact }) });
            showToast('Listing posted successfully! 🎉');
            closeModal('listing-modal');
            loadMyListings();
            loadStats();
            loadRecentListings();
        } catch (e) { showToast(e.message, 'error'); }
    };
}

function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// Forecast
async function runForecast(marketId, cropId, priceEl, trendEl, confEl, adviceEl) {
    const cropName = crops.find(c => c.id == cropId)?.name || 'Crop';
    const marketName = markets.find(m => m.id == marketId)?.name || 'Market';
    try {
        const histData = await apiFetch(`/forecast/historical/${marketId}/${cropId}`);
        const prices = histData.map(h => h.price);
        const result = await apiFetch('/forecast/predict', { method: 'POST', body: JSON.stringify({ prices, market_id: parseInt(marketId), crop_id: parseInt(cropId) }) });
        priceEl.textContent = fmt(result.predicted_price);
        const dir = result.trend_direction;
        trendEl.className = 'badge ' + (dir > 0 ? 'badge-success' : dir < 0 ? 'badge-danger' : 'badge-warning');
        trendEl.textContent = dir > 0 ? '▲ Rising' : dir < 0 ? '▼ Falling' : '→ Stable';
        confEl.textContent = `Confidence: ${(result.confidence_score * 100).toFixed(0)}%`;
        const adj = dir > 0 ? 'Wait, prices are rising! Best to sell tomorrow.' : dir < 0 ? 'Prices falling. Consider selling soon.' : 'Prices stable — good time to sell now.';
        adviceEl.textContent = (dir > 0 ? '📈' : dir < 0 ? '📉' : '📊') + ' ' + adj;
        return { histData, result };
    } catch (e) { showToast(e.message, 'error'); return null; }
}

// Quick forecast widget
document.addEventListener('click', async (e) => {
    if (e.target && e.target.id === 'quick-forecast-btn') {
        const marketId = document.getElementById('quick-market-select').value;
        const cropId = document.getElementById('quick-crop-select').value;
        if (!marketId || !cropId) return;
        const resultDiv = document.getElementById('quick-result');
        resultDiv.style.display = 'block';
        document.getElementById('quick-price').textContent = '...';
        const r = await runForecast(marketId, cropId,
            document.getElementById('quick-price'),
            document.getElementById('quick-trend'),
            document.getElementById('quick-confidence'),
            document.getElementById('sell-advice')
        );
        if (r && r.histData) renderOverviewChart(r.histData);
    }

    if (e.target && e.target.id === 'forecast-btn') {
        const marketId = document.getElementById('f-market-select').value;
        const cropId = document.getElementById('f-crop-select').value;
        if (!marketId || !cropId) return;
        document.getElementById('forecast-result-card').style.display = '';
        const r = await runForecast(marketId, cropId,
            document.getElementById('fr-price'),
            document.getElementById('fr-trend'),
            document.getElementById('fr-confidence'),
            document.getElementById('fr-advice')
        );
        if (r && r.histData) renderForecastChart(r.histData, r.result.predicted_price);
    }

    if (e.target && e.target.id === 'create-alert-btn') {
        const crop_name = document.getElementById('alert-crop').value.trim();
        const target_price = parseFloat(document.getElementById('alert-price').value);
        const condition = document.getElementById('alert-condition').value;
        if (!crop_name || !target_price) { showToast('Fill all fields', 'error'); return; }
        try {
            await apiFetch('/farmer/alerts', { method: 'POST', body: JSON.stringify({ crop_name, target_price, condition }) });
            showToast('Alert set! 🔔');
            ['alert-crop', 'alert-price'].forEach(id => document.getElementById(id).value = '');
            loadAlerts();
        } catch (e) { showToast(e.message, 'error'); }
    }
});

async function loadAlerts() {
    const el = document.getElementById('alerts-list');
    try {
        const alerts = await apiFetch('/farmer/alerts');
        document.getElementById('stat-alerts').textContent = alerts.length;
        if (!alerts.length) { el.innerHTML = '<p style="color:var(--text-muted);">No alerts set yet.</p>'; return; }
        el.innerHTML = '<div class="glass-card"><div class="table-wrap"><table><thead><tr><th>Commodity</th><th>Condition</th><th>Target</th><th>Status</th></tr></thead><tbody>' +
            alerts.map(a => `<tr><td>${a.crop_name}</td><td>${a.condition === 'above' ? '▲ Above' : '▼ Below'}</td><td>${fmt(a.target_price)}</td><td><span class="badge ${a.triggered ? 'badge-success' : 'badge-warning'}">${a.triggered ? '✅ Triggered' : '⏳ Watching'}</span></td></tr>`).join('') +
            '</tbody></table></div></div>';
    } catch (e) { }
}

async function loadLivePrices() {
    const q = document.getElementById('price-search-commodity')?.value?.trim() || '';
    const tbody = document.getElementById('prices-table-body');
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;"><span class="spinner"></span></td></tr>';
    try {
        const data = await apiFetch(`/prices/live${q ? '?commodity=' + encodeURIComponent(q) : ''}`);
        const prices = data.prices;
        const rows = prices.map(p => {
            const range = p.max_price - p.min_price;
            const trend = Math.random() > 0.5 ? 'trend-up' : 'trend-down';
            const arr = trend === 'trend-up' ? '▲' : '▼';
            const pct = (Math.random() * 5).toFixed(1);
            return `<tr><td><strong>${p.commodity}</strong></td><td>${p.market}</td><td>${p.state}</td><td>${fmt(p.min_price)}</td><td>${fmt(p.max_price)}</td><td><strong>${fmt(p.modal_price)}</strong></td><td class="${trend}">${arr} ${pct}%</td></tr>`;
        }).join('');
        tbody.innerHTML = rows || '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);">No data found</td></tr>';
    } catch (e) { tbody.innerHTML = '<tr><td colspan="7" style="color:var(--danger);">Failed to load prices</td></tr>'; }
}

function renderOverviewChart(histData) {
    const ctx = document.getElementById('priceChart').getContext('2d');
    if (priceChart) priceChart.destroy();
    priceChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: histData.map(d => d.date || ''),
            datasets: [{ label: 'Price (₹/Q)', data: histData.map(d => d.price), borderColor: '#52D9A4', backgroundColor: 'rgba(82,217,164,0.1)', fill: true, tension: 0.4, pointRadius: 3 }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#94A3B8' } } }, scales: { x: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } }, y: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } } } }
    });
}

function renderForecastChart(histData, predicted) {
    const ctx = document.getElementById('forecastChart').getContext('2d');
    if (forecastChart) forecastChart.destroy();
    const labels = histData.map(d => d.date || '');
    labels.push('Forecast ▶');
    const histPrices = histData.map(d => d.price);
    const forecastData = [...histPrices.map(() => null), predicted];
    forecastChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [
                { label: 'Historical', data: histPrices, borderColor: '#40916C', backgroundColor: 'rgba(64,145,108,0.1)', fill: true, tension: 0.4 },
                { label: 'Forecast', data: forecastData, borderColor: '#F4A261', backgroundColor: 'rgba(244,162,97,0.15)', fill: false, borderDash: [6, 4], pointRadius: [0, 0, 0, 0, 0, 0, 0, 8], pointBackgroundColor: '#F4A261', tension: 0.4 },
            ]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#94A3B8' } } }, scales: { x: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } }, y: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } } } }
    });
}
