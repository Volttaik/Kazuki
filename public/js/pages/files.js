(async function () {
  const list = document.getElementById('files-list');
  const empty = document.getElementById('files-empty');
  const countEl = document.getElementById('files-count');

  function typeIcon(type) {
    if (type === 'image') return 'image';
    if (type === 'video') return 'video';
    if (type === 'audio') return 'audio';
    return 'file';
  }

  function row(f) {
    return `<div class="row-card">
      <div class="row-icon">${KIcon(typeIcon(f.type))}</div>
      <div class="row-main">
        <div class="row-title">${KEsc(f.name)}</div>
        <div class="row-sub">${KEsc(f.chat)} &middot; ${KEsc(f.sender)}</div>
      </div>
      <div class="row-meta">${KTimeAgo(f.timestamp)}<br>${f.sizeLabel || ''}</div>
      <div class="row-actions">
        ${f.available
          ? `<button class="pill-btn primary" data-id="${KEsc(f.id)}" data-download>Download</button>`
          : `<span class="pill-btn" style="opacity:.5;cursor:default">Expired</span>`}
      </div>
    </div>`;
  }

  async function load() {
    const res = await KFetch('/api/files');
    const data = await res.json();
    countEl.textContent = data.files.length;
    if (data.files.length === 0) {
      list.innerHTML = '';
      empty.style.display = 'block';
      return;
    }
    empty.style.display = 'none';
    list.innerHTML = data.files.map(row).join('');
    list.querySelectorAll('[data-download]').forEach(btn => {
      btn.addEventListener('click', () => {
        window.location.href = '/api/files/download?id=' + encodeURIComponent(btn.dataset.id);
      });
    });
  }

  load();
  document.getElementById('refresh-btn')?.addEventListener('click', load);
})();
