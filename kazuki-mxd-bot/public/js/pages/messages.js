(async function () {
  const list = document.getElementById('messages-list');
  const empty = document.getElementById('messages-empty');
  const countEl = document.getElementById('messages-count');

  function row(m) {
    return `<div class="row-card">
      <div class="row-icon">${KIcon('message')}</div>
      <div class="row-main">
        <div class="row-title">${KEsc(m.preview || '(no text — media only)')}</div>
        <div class="row-sub">${KEsc(m.chat)} &middot; from ${KEsc(m.sender)}</div>
      </div>
      <div class="row-meta">${KTimeAgo(m.timestamp)}${m.hasMedia ? '<br><span style="color:var(--blue-bright)">has media</span>' : ''}</div>
      <div class="row-actions">
        <button class="pill-btn" data-view="${KEsc(m.id)}">View</button>
      </div>
    </div>`;
  }

  let cache = [];

  async function load() {
    const res = await KFetch('/api/messages');
    const data = await res.json();
    cache = data.messages;
    countEl.textContent = cache.length;
    if (cache.length === 0) {
      list.innerHTML = '';
      empty.style.display = 'block';
      return;
    }
    empty.style.display = 'none';
    list.innerHTML = cache.map(row).join('');
    list.querySelectorAll('[data-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = cache.find(x => x.id === btn.dataset.view);
        if (!m) return;
        document.getElementById('modal-body').textContent = JSON.stringify(m.raw, null, 2);
        document.getElementById('message-modal').classList.add('open');
      });
    });
  }

  document.getElementById('modal-close')?.addEventListener('click', () => {
    document.getElementById('message-modal').classList.remove('open');
  });
  document.getElementById('message-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'message-modal') e.target.classList.remove('open');
  });

  load();
  document.getElementById('refresh-btn')?.addEventListener('click', load);
})();
