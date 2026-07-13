// Shared shell behavior: logout, status pill polling, toasts, sidebar active state.
(function () {
  const path = window.location.pathname;
  document.querySelectorAll('.nav a').forEach(a => {
    if (a.getAttribute('href') === path) a.classList.add('active');
  });

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await fetch('/api/logout', { method: 'POST' }).catch(() => {});
      window.location.href = '/login';
    });
  }

  function toast(message, type) {
    let wrap = document.querySelector('.toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'toast-wrap';
      document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }
  window.KToast = toast;

  async function refreshStatusPill() {
    const pill = document.getElementById('status-pill');
    if (!pill) return;
    try {
      const res = await fetch('/api/status');
      const st = await res.json();
      pill.classList.remove('online', 'offline');
      pill.classList.add(st.connected ? 'online' : 'offline');
      pill.querySelector('.label').textContent = st.connected ? 'ONLINE' : 'OFFLINE';
    } catch {}
  }
  window.KRefreshStatusPill = refreshStatusPill;
  refreshStatusPill();
  setInterval(refreshStatusPill, 20000);

  window.KFetch = async function (url, opts) {
    const res = await fetch(url, opts);
    if (res.status === 401) {
      window.location.href = '/login';
      throw new Error('Unauthorized');
    }
    return res;
  };

  window.KEsc = function (s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  };

  window.KTimeAgo = function (ts) {
    if (!ts) return '—';
    const diff = Date.now() - ts;
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + 'm ago';
    const h = Math.floor(m / 60);
    if (h < 24) return h + 'h ago';
    const d = Math.floor(h / 24);
    return d + 'd ago';
  };
})();
