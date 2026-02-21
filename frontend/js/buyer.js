// Buyer Dashboard JS
let allListings = [];
let marketChart;

document.addEventListener('DOMContentLoaded', async () => {
    const user = requireAuth(['buyer', 'admin']);
    if (!user) return;
    setupNav(user);
    document.getElementById('buyer-name').textContent = user.full_name || user.email.split('@')[0];

    await Promise.all([loadStats(), loadFeatured(), loadTicker(), loadOverviewChart()]);
});

function showSection(name) {
    document.querySelectorAll('[id^="section-"]').forEach(el => el.style.display = 'none');
    document.getElementById('section-' + name).style.display = '';
    document.querySelectorAll('.sidebar-nav a').forEach(a => a.classList.remove('active'));
    document.querySelectorAll('.sidebar-nav a').forEach(a => {
        if (a.getAttribute('onclick') && a.getAttribute('onclick').includes(name)) a.classList.add('active');
    });
    if (name === 'browse') loadAllListings();
    if (name === 'mybids') loadMyBids();
    if (name === 'prices') loadBuyerPrices();
}

async function loadStats() {
    try {
        const stats = await apiFetch('/buyer/stats');
        document.getElementById('stat-available').textContent = stats.total_listings;
        document.getElementById('stat-my-bids').textContent = stats.total_bids;
        document.getElementById('stat-accepted').textContent = stats.accepted_bids;
    } catch (e) { }
}

async function loadTicker() {
    try {
        const data = await apiFetch('/prices/live');
        const prices = data.prices || [];
        if (!prices.length) return;
        const items = prices.map(p => {
            const rand = (Math.random() - 0.45) * 4;
            const dir = rand > 0 ? 'trend-up' : 'trend-down';
            const arr = rand > 0 ? '▲' : '▼';
            return `<span class="ticker-item"><span class="name">${p.commodity}</span><span class="price ${dir}">${fmt(p.modal_price)} ${arr}${Math.abs(rand).toFixed(1)}%</span></span>`;
        });
        const d = [...items, ...items].join('');
        document.getElementById('ticker-inner').innerHTML = d;
    } catch (e) { }
}

async function loadFeatured() {
    try {
        const listings = await apiFetch('/buyer/listings');
        allListings = listings;
        const el = document.getElementById('featured-listings');
        if (!listings.length) { el.innerHTML = '<p style="color:var(--text-muted);">No listings available yet.</p>'; return; }
        el.innerHTML = listings.slice(0, 3).map(l => listingCard(l)).join('');
    } catch (e) { }
}

async function loadAllListings() {
    const grid = document.getElementById('browse-grid');
    grid.innerHTML = '<div class="skeleton" style="height:260px;"></div>'.repeat(3);
    try {
        const listings = await apiFetch('/buyer/listings');
        allListings = listings;
        renderGrid(listings, grid);
    } catch (e) { grid.innerHTML = '<p style="color:var(--danger);">Failed to load</p>'; }
}

function filterListings() {
    const q = document.getElementById('browse-search').value.toLowerCase();
    const sort = document.getElementById('browse-sort').value;
    let filtered = allListings.filter(l => l.crop_name.toLowerCase().includes(q) || l.location.toLowerCase().includes(q));
    if (sort === 'price_asc') filtered.sort((a, b) => a.asking_price - b.asking_price);
    if (sort === 'price_desc') filtered.sort((a, b) => b.asking_price - a.asking_price);
    renderGrid(filtered, document.getElementById('browse-grid'));
}

function renderGrid(listings, grid) {
    if (!listings.length) { grid.innerHTML = '<p style="color:var(--text-muted);grid-column:1/-1;text-align:center;padding:40px;">No listings found</p>'; return; }
    grid.innerHTML = listings.map(l => listingCard(l)).join('');
}

function listingCard(l) {
    return `<div class="listing-card">
    <div class="listing-header">
      <div><span class="crop-icon">${cropIcon(l.crop_name)}</span><h3 style="margin-top:8px;">${l.crop_name}</h3><span class="badge badge-success">Available</span></div>
      <div style="text-align:right;"><div class="listing-price">${fmt(l.asking_price)}</div><div class="listing-unit">per quintal</div></div>
    </div>
    <div class="listing-meta">
      <span>📦 ${fmtQty(l.quantity_kg)} available</span>
      <span>📍 ${l.location}</span>
      <span>👤 ${l.farmer_name}</span>
      ${l.description ? `<span title="${l.description}">📝 ${l.description.substring(0, 40)}${l.description.length > 40 ? '...' : ''}</span>` : ''}
    </div>
    <div style="display:flex;gap:8px;margin-top:16px;">
      <button class="btn btn-accent btn-sm" style="flex:1;" onclick="openBidModal(${l.id})">💬 Place Bid</button>
      ${l.contact ? `<a href="tel:${l.contact}" class="btn btn-ghost btn-sm">📞</a>` : ''}
    </div>
  </div>`;
}

let currentListingId = null;
async function openBidModal(listingId) {
    currentListingId = listingId;
    const listing = allListings.find(l => l.id === listingId);
    if (listing) {
        document.getElementById('bid-listing-info').innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;">
        <span style="font-size:2rem;">${cropIcon(listing.crop_name)}</span>
        <div><strong>${listing.crop_name}</strong> — ${listing.farmer_name}<br>
        <span style="font-size:0.85rem;color:var(--text-muted);">Asking: <strong style="color:var(--success);">${fmt(listing.asking_price)}/Q</strong> · ${fmtQty(listing.quantity_kg)} · ${listing.location}</span></div>
      </div>`;
        document.getElementById('bid-price').value = Math.round(listing.asking_price * 0.95);
    }
    document.getElementById('bid-modal').classList.add('open');
    document.getElementById('submit-bid-btn').onclick = async () => {
        const bid_price = parseFloat(document.getElementById('bid-price').value);
        const message = document.getElementById('bid-message').value.trim();
        if (!bid_price) { showToast('Enter a bid price', 'error'); return; }
        try {
            await apiFetch(`/buyer/bid/${listingId}`, { method: 'POST', body: JSON.stringify({ listing_id: listingId, bid_price, message }) });
            showToast('Bid placed! Farmer will be notified. 🎉');
            closeBidModal();
            loadStats();
        } catch (e) { showToast(e.message, 'error'); }
    };
}

function closeBidModal() { document.getElementById('bid-modal').classList.remove('open'); }

async function loadMyBids() {
    const tbody = document.getElementById('bids-table-body');
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;"><span class="spinner"></span></td></tr>';
    try {
        const bids = await apiFetch('/buyer/bids/my');
        if (!bids.length) { tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:32px;">No bids placed yet.</td></tr>'; return; }
        const listings = await apiFetch('/buyer/listings');
        tbody.innerHTML = bids.map(b => {
            const listing = listings.find(l => l.id === b.listing_id);
            const date = b.created_at ? new Date(b.created_at).toLocaleDateString('en-IN') : '—';
            return `<tr>
        <td><span>${cropIcon(listing?.crop_name || '')} ${listing?.crop_name || 'Unknown'}</span></td>
        <td>${listing?.farmer_name || '—'}</td>
        <td><strong style="color:var(--accent);">${fmt(b.bid_price)}</strong></td>
        <td>${listing ? fmt(listing.asking_price) : '—'}</td>
        <td><span class="badge ${b.status === 'accepted' ? 'badge-success' : b.status === 'rejected' ? 'badge-danger' : 'badge-warning'}">${b.status}</span></td>
        <td style="color:var(--text-muted);font-size:0.8rem;">${date}</td>
      </tr>`;
        }).join('');
    } catch (e) { tbody.innerHTML = '<tr><td colspan="6" style="color:var(--danger);">Failed to load</td></tr>'; }
}

async function loadBuyerPrices() {
    const q = document.getElementById('price-search')?.value?.trim() || '';
    const tbody = document.getElementById('buyer-prices-tbody');
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;"><span class="spinner"></span></td></tr>';
    try {
        const data = await apiFetch(`/prices/live${q ? '?commodity=' + encodeURIComponent(q) : ''}`);
        tbody.innerHTML = data.prices.map(p =>
            `<tr><td><strong>${p.commodity}</strong></td><td>${p.market}</td><td>${p.state}</td><td>${fmt(p.min_price)}</td><td>${fmt(p.max_price)}</td><td><strong style="color:var(--success);">${fmt(p.modal_price)}</strong></td></tr>`
        ).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">No results</td></tr>';
    } catch (e) { }
}

async function loadOverviewChart() {
    const commodities = ['Wheat', 'Rice', 'Onion', 'Tomato', 'Potato'];
    const prices = [2210, 1840, 980, 620, 890];
    const ctx = document.getElementById('marketChart').getContext('2d');
    if (marketChart) marketChart.destroy();
    marketChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: commodities,
            datasets: [{ label: 'Modal Price (₹/Q)', data: prices, backgroundColor: ['rgba(82,217,164,0.7)', 'rgba(64,145,108,0.7)', 'rgba(244,162,97,0.7)', 'rgba(255,107,107,0.7)', 'rgba(71,181,255,0.7)'], borderRadius: 8 }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#94A3B8' } } }, scales: { x: { ticks: { color: '#94A3B8' }, grid: { display: false } }, y: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } } } }
    });
}
