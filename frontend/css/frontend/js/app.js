const API_BASE = '/api';

const api = {
  async request(method, endpoint, data = null, isFormData = false) {
    const token = localStorage.getItem('clf_token');
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (!isFormData) headers['Content-Type'] = 'application/json';
    const config = { method, headers };
    if (data) config.body = isFormData ? data : JSON.stringify(data);
    try {
      const res = await fetch(`${API_BASE}${endpoint}`, config);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Request failed');
      return json;
    } catch (err) { throw err; }
  },
  get: (ep) => api.request('GET', ep),
  post: (ep, data, isForm = false) => api.request('POST', ep, data, isForm),
  put: (ep, data) => api.request('PUT', ep, data),
  patch: (ep, data) => api.request('PATCH', ep, data),
  delete: (ep) => api.request('DELETE', ep)
};

const Auth = {
  getToken: () => localStorage.getItem('clf_token'),
  getUser: () => { const u = localStorage.getItem('clf_user'); return u ? JSON.parse(u) : null; },
  setSession: (token, user) => { localStorage.setItem('clf_token', token); localStorage.setItem('clf_user', JSON.stringify(user)); },
  clearSession: () => { localStorage.removeItem('clf_token'); localStorage.removeItem('clf_user'); },
  isLoggedIn: () => !!localStorage.getItem('clf_token'),
  requireAuth: () => { if (!Auth.isLoggedIn()) { window.location.href = '/pages/login.html'; return false; } return true; }
};

const Toast = {
  container: null,
  init() {
    if (!document.getElementById('toast-container')) {
      this.container = document.createElement('div');
      this.container.id = 'toast-container';
      this.container.className = 'toast-container';
      document.body.appendChild(this.container);
    } else { this.container = document.getElementById('toast-container'); }
  },
  show(message, type = 'info', duration = 3500) {
    if (!this.container) this.init();
    const icons = { success: '✅', error: '❌', info: '💡' };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span class="toast-icon">${icons[type]}</span><span class="toast-msg">${message}</span>`;
    this.container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(100%)'; toast.style.transition = 'all 0.3s ease'; setTimeout(() => toast.remove(), 300); }, duration);
  },
  success: (msg) => Toast.show(msg, 'success'),
  error: (msg) => Toast.show(msg, 'error'),
  info: (msg) => Toast.show(msg, 'info')
};

const Modal = {
  open(id) { const el = document.getElementById(id); if (el) { el.classList.add('active'); document.body.style.overflow = 'hidden'; } },
  close(id) { const el = document.getElementById(id); if (el) { el.classList.remove('active'); document.body.style.overflow = ''; } },
  closeAll() { document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active')); document.body.style.overflow = ''; }
};

document.addEventListener('click', (e) => { if (e.target.classList.contains('modal-overlay')) Modal.closeAll(); });

function renderNavbar() {
  const nav = document.getElementById('navbar');
  if (!nav) return;
  const user = Auth.getUser();
  const page = window.location.pathname;
  const isActive = (href) => page.includes(href) ? 'active' : '';
  nav.innerHTML = `
    <nav class="navbar">
      <div class="nav-inner">
        <a href="/pages/index.html" class="nav-logo">
          <div class="logo-icon">🔍</div>
          Campus L&F
        </a>
        <div class="nav-links" id="navLinks">
          <a href="/pages/index.html" class="${isActive('index')}">Home</a>
          <a href="/pages/view-items.html" class="${isActive('view-items')}">Browse Items</a>
          ${user ? `
            <a href="/pages/post-lost.html" class="${isActive('post-lost')}">Report Lost</a>
            <a href="/pages/post-found.html" class="${isActive('post-found')}">Report Found</a>
            <a href="/pages/dashboard.html" class="${isActive('dashboard')}">Dashboard</a>
            <a href="#" onclick="logout()">Logout</a>
          ` : `<a href="/pages/login.html" class="btn btn-primary btn-sm">Login</a>`}
        </div>
        <div class="hamburger" id="hamburger" onclick="toggleNav()">
          <span></span><span></span><span></span>
        </div>
      </div>
    </nav>`;
}

function toggleNav() { document.getElementById('navLinks')?.classList.toggle('open'); }

function logout() {
  Auth.clearSession();
  Toast.success('Logged out successfully');
  setTimeout(() => window.location.href = '/pages/index.html', 1000);
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(dateStr);
}

function categoryIcon(cat) {
  const icons = { 'Electronics': '💻', 'Clothing': '👕', 'Accessories': '👜', 'Books/Stationery': '📚', 'ID/Cards': '🪪', 'Keys': '🔑', 'Bag/Backpack': '🎒', 'Sports Equipment': '⚽', 'Jewelry': '💍', 'Other': '📦' };
  return icons[cat] || '📦';
}

function buildItemCard(item, onClick) {
  const hasImage = item.images && item.images.length > 0;
  const card = document.createElement('div');
  card.className = 'item-card card-hover';
  card.innerHTML = `
    <div class="item-img">
      ${hasImage ? `<img src="${item.images[0]}" alt="${item.title}" onerror="this.parentElement.innerHTML='${categoryIcon(item.category)}'">` : categoryIcon(item.category)}
    </div>
    <div class="item-body">
      <div class="item-meta">
        <span class="badge badge-${item.type}">${item.type === 'lost' ? '🔴 Lost' : '🟢 Found'}</span>
        <span class="badge" style="background:var(--bg-secondary);color:var(--text-muted)">${item.category}</span>
      </div>
      <div class="item-title">${item.title}</div>
      <div class="item-desc">${item.description}</div>
    </div>
    <div class="item-footer">
      <span>📍 ${item.location}</span>
      <span>${timeAgo(item.createdAt)}</span>
    </div>`;
  if (onClick) card.addEventListener('click', () => onClick(item));
  return card;
}

document.addEventListener('DOMContentLoaded', () => { Toast.init(); renderNavbar(); });