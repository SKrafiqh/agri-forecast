// Auth page logic
document.addEventListener('DOMContentLoaded', () => {
    // Redirect if already logged in
    const token = localStorage.getItem('af_token');
    const user = JSON.parse(localStorage.getItem('af_user') || 'null');
    if (token && user) {
        const map = { farmer: 'farmer.html', buyer: 'buyer.html', admin: 'admin.html' };
        window.location.href = map[user.role] || 'farmer.html';
        return;
    }

    // Login form
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;
            const btn = document.getElementById('submit-btn');
            const errEl = document.getElementById('error-msg');

            btn.disabled = true;
            btn.innerHTML = '<span class="spinner"></span> Signing in...';
            errEl.style.display = 'none';

            try {
                const res = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.detail || 'Login failed');

                localStorage.setItem('af_token', data.access_token);
                localStorage.setItem('af_user', JSON.stringify(data.user));

                const role = data.user.role;
                const map = { farmer: 'farmer.html', buyer: 'buyer.html', admin: 'admin.html' };
                window.location.href = map[role] || 'farmer.html';
            } catch (err) {
                errEl.textContent = err.message;
                errEl.style.display = 'block';
                btn.disabled = false;
                btn.textContent = 'Sign In';
            }
        });
    }

    // Register form
    const regForm = document.getElementById('register-form');
    if (regForm) {
        regForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const full_name = document.getElementById('reg-name').value.trim();
            const email = document.getElementById('reg-email').value.trim();
            const password = document.getElementById('reg-password').value;
            const role = document.getElementById('reg-role').value;
            const errEl = document.getElementById('reg-error');

            errEl.style.display = 'none';
            try {
                const res = await fetch('/api/auth/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ full_name, email, password, role })
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.detail || 'Registration failed');

                localStorage.setItem('af_token', data.access_token);
                localStorage.setItem('af_user', JSON.stringify(data.user));

                const map = { farmer: 'farmer.html', buyer: 'buyer.html', admin: 'admin.html' };
                window.location.href = map[role] || 'farmer.html';
            } catch (err) {
                errEl.textContent = err.message;
                errEl.style.display = 'block';
            }
        });
    }
});
