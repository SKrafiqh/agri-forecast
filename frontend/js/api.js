// AgriForecast — Central API client
const API_BASE = '/api';

function getToken() { return localStorage.getItem('af_token'); }
function getUser() { return JSON.parse(localStorage.getItem('af_user') || 'null'); }
function setAuth(token, user) {
    localStorage.setItem('af_token', token);
    localStorage.setItem('af_user', JSON.stringify(user));
}
function clearAuth() {
    localStorage.removeItem('af_token');
    localStorage.removeItem('af_user');
}

function requireAuth(allowedRoles = []) {
    const token = getToken();
    const user = getUser();
    if (!token || !user) { window.location.href = 'login.html'; return null; }
    if (allowedRoles.length && !allowedRoles.includes(user.role)) {
        window.location.href = redirectByRole(user.role);
        return null;
    }
    return user;
}

function redirectByRole(role) {
    const map = { farmer: 'farmer.html', buyer: 'buyer.html', admin: 'admin.html' };
    return map[role] || 'login.html';
}

function logout() { clearAuth(); window.location.href = 'index.html'; }

async function apiFetch(path, opts = {}) {
    const token = getToken();
    const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(API_BASE + path, { ...opts, headers });
    if (res.status === 401) { clearAuth(); window.location.href = 'login.html'; return null; }
    if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: 'Request failed' }));
        throw new Error(err.detail || 'Request failed');
    }
    return res.json();
}

// Toast notifications
function showToast(msg, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'}</span> ${msg}`;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
}

// Setup common nav
function setupNav(user) {
    const emailEl = document.getElementById('nav-user-name');
    if (emailEl) emailEl.textContent = user.full_name || user.email;
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', logout);
}

// Format currency
function fmt(n) { return '₹' + Number(n).toLocaleString('en-IN'); }
function fmtQty(kg) { return kg >= 100 ? (kg / 100).toFixed(1) + ' Q' : kg + ' kg'; }

const CROP_ICONS = { Wheat: '🌾', Rice: '🍚', Onion: '🧅', Tomato: '🍅', Potato: '🥔', Maize: '🌽', Soybean: '🫘', Cotton: '☁️', Sugarcane: '🎋', Mango: '🥭', Chilli: '🌶️', Groundnut: '🥜', Turmeric: '🟡' };
function cropIcon(name) { return CROP_ICONS[name] || '🌿'; }
