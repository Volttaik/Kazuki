(async function () {
  const grid = document.getElementById('analytics-grid');
  const platBox = document.getElementById('analytics-platform');

  function statCard(icon, label, value) {
    return `<div class="card">
      <div class="stat-icon">${KIcon(icon)}</div>
      <div class="stat-label">${label}</div>
      <div class="stat-value blue">${value}</div>
    </div>`;
  }

  function sparkline(values) {
    if (!values || values.length < 2) return '';
    const max = Math.max(...values, 1);
    const w = 260, h = 46, step = w / (values.length - 1);
    const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - (v / max) * h).toFixed(1)}`).join(' ');
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <polyline points="${pts}" fill="none" stroke="#60a5fa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }

  async function load() {
    const res = await KFetch('/api/analytics');
    const d = await res.json();
    grid.innerHTML = [
      statCard('folder', 'Total files captured', d.totalFiles),
      statCard('message', 'Total messages logged', d.totalMessages),
      statCard('cpu', 'Memory (heap used)', d.memoryMB + ' MB'),
      statCard('clock', 'Bot uptime', d.uptime),
      statCard('activity', 'Commands loaded', d.commands),
      statCard('shield', 'Node version', d.nodeVersion),
    ].join('');

    platBox.innerHTML = `
      <div class="stat-label">Memory usage (heap, recent samples)</div>
      ${sparkline(d.memorySamples)}
      <div class="row-sub" style="margin-top:10px">${KEsc(d.platform)}</div>
    `;
  }

  load();
  setInterval(load, 20000);
  document.getElementById('refresh-btn')?.addEventListener('click', load);
})();
