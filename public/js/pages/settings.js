(async function () {
  const groupsEl = document.getElementById('settings-groups');
  const advancedEl = document.getElementById('advanced-list');

  function switchRow(item) {
    return `<div class="setting-row">
      <div>
        <div class="setting-name">${KEsc(item.label)}</div>
        <div class="setting-desc">${KEsc(item.desc || '')}</div>
      </div>
      <label class="switch">
        <input type="checkbox" data-toggle="${KEsc(item.key)}" data-table="${KEsc(item.table)}" ${item.value ? 'checked' : ''}>
        <span class="track"><span class="thumb"></span></span>
      </label>
    </div>`;
  }

  function textRow(item) {
    return `<div class="setting-row" style="flex-direction:column;align-items:stretch;gap:8px">
      <div class="setting-name">${KEsc(item.label)}</div>
      <div style="display:flex;gap:8px">
        <input class="input" data-text="${KEsc(item.key)}" data-table="${KEsc(item.table)}" value="${KEsc(item.value)}">
        <button class="pill-btn primary" data-save-text="${KEsc(item.key)}" data-table="${KEsc(item.table)}">Save</button>
      </div>
    </div>`;
  }

  async function saveKey(table, key, value) {
    try {
      await KFetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ table, key, value }),
      });
      KToast('Saved: ' + key, 'success');
    } catch (e) {
      KToast('Failed to save ' + key, 'error');
    }
  }

  async function load() {
    const res = await KFetch('/api/settings');
    const data = await res.json();

    groupsEl.innerHTML = data.groups.map(g => `
      <div class="card" style="margin-bottom:16px">
        <div style="font-weight:800;font-size:13.5px;margin-bottom:6px">${KEsc(g.title)}</div>
        ${g.items.map(item => item.type === 'text' ? textRow(item) : switchRow(item)).join('')}
      </div>
    `).join('');

    groupsEl.querySelectorAll('[data-toggle]').forEach(input => {
      input.addEventListener('change', () => {
        saveKey(input.dataset.table, input.dataset.toggle, input.checked);
      });
    });
    groupsEl.querySelectorAll('[data-save-text]').forEach(btn => {
      btn.addEventListener('click', () => {
        const wrap = btn.closest('div').querySelector('[data-text]');
        saveKey(btn.dataset.table, btn.dataset.saveText, wrap.value);
      });
    });

    advancedEl.innerHTML = data.advanced.map(row => `
      <div class="kv-row">
        <div class="kv-key">${KEsc(row.key)}</div>
        <input class="input" style="flex:1" data-adv="${KEsc(row.key)}" data-table="${KEsc(row.table)}" value='${KEsc(typeof row.value === 'string' ? row.value : JSON.stringify(row.value))}'>
        <button class="pill-btn primary" data-adv-save="${KEsc(row.key)}" data-table="${KEsc(row.table)}">Save</button>
      </div>
    `).join('') || '<div class="empty-state"><div class="t">No extra settings found</div></div>';

    advancedEl.querySelectorAll('[data-adv-save]').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = advancedEl.querySelector(`[data-adv="${btn.dataset.advSave}"]`);
        let val = input.value;
        try { val = JSON.parse(val); } catch {}
        saveKey(btn.dataset.table, btn.dataset.advSave, val);
      });
    });
  }

  document.querySelectorAll('.tab-btn').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(tab.dataset.tab).classList.add('active');
    });
  });

  load();
})();
