(async function () {
  const grid = document.getElementById('stat-grid');
  const badges = document.getElementById('toggle-badges');
  const platCard = document.getElementById('platform-value');

  function statCard(icon, label, value, extraClass) {
    return `<div class="card">
      <div class="stat-icon">${KIcon(icon)}</div>
      <div class="stat-label">${label}</div>
      <div class="stat-value ${extraClass || ''}">${value}</div>
    </div>`;
  }

  function renderConnection(d) {
    const title = document.getElementById('connect-title');
    const sub = document.getElementById('connect-sub');
    const action = document.getElementById('connect-action');
    const badge = document.getElementById('connect-badge');
    const badgeText = document.getElementById('connect-badge-text');
    if (!title || !badge) return;
    badge.classList.remove('online');
    if (d.connected) {
      badge.classList.add('online');
      badgeText.textContent = 'LINKED';
      title.textContent = '+' + (d.phone || d.owner || 'your phone');
      sub.textContent = 'Session active · messages, files and settings are live';
      action.style.display = 'none';
    } else {
      badgeText.textContent = 'OFFLINE';
      title.textContent = d.connectionState === 'pairing' ? 'Pairing in progress' : 'Not connected';
      sub.textContent = d.connectionState === 'pairing'
        ? 'Enter the pairing code on your phone to finish linking'
        : 'Pair a phone to start using the bot';
      action.style.display = '';
      action.textContent = 'Connect phone';
    }
  }

  function badge(on, label) {
    return `<span class="tbadge ${on ? 'on' : ''}"><span class="dot"></span>${label}</span>`;
  }

  async function load() {
    try {
      const res = await KFetch('/api/dashboard');
      const d = await res.json();
      grid.innerHTML = [
        statCard('clock', 'Uptime', d.uptime, 'mono'),
        statCard('cpu', 'Commands loaded', d.commands, 'blue'),
        statCard('sliders', 'Prefix', d.prefix === 'none' ? '(none)' : d.prefix, 'blue'),
        statCard('shield', 'Mode', d.botMode.toUpperCase(), 'blue'),
        statCard('user', 'Owner', '+' + d.owner, 'mono'),
        statCard('activity', 'Memory used', d.memoryMB + ' MB', 'mono'),
        statCard('folder', 'Files captured', d.filesCount, 'blue'),
        statCard('message', 'Messages logged', d.messagesCount, 'blue'),
      ].join('');

      badges.innerHTML = [
        badge(d.antispam, 'Anti-Spam'),
        badge(d.antibug, 'Anti-Bug'),
        badge(d.antilink, 'Anti-Link'),
        badge(d.antidelete, 'Anti-Delete'),
        badge(d.antiviewonce, 'Anti-Viewonce'),
        badge(d.autoread, 'Auto-Read'),
      ].join('');

      renderConnection(d);
      platCard.textContent = d.platform;
      document.getElementById('bot-name-title').textContent = d.botName + ' v' + d.version;
    } catch (e) { /* handled by KFetch redirect */ }
  }

  load();
  setInterval(load, 15000);
  document.getElementById('refresh-btn')?.addEventListener('click', load);
})();
