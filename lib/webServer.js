import http from 'http';
import fs from 'fs';
import path from 'path';
import chalk from 'chalk';
import { getPlatformInfo } from './platformDetect.js';
import * as db from './database.js';
import * as auth from './webAuth.js';
import { getConnectState, createPairToken, hasValidToken, readPairingStatus, claimDashboard } from './webConnect.js';

let _server = null;
const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');

/* ─────────────────────────────────────────────────────────
   LOG BUFFER  (ring buffer, max 300 lines, persists across
   hot-reloads via globalThis so lines aren't lost)
───────────────────────────────────────────────────────── */
const LOG_MAX = 300;
if (!globalThis._logBuffer)           globalThis._logBuffer           = [];
if (!globalThis._logSseClients)       globalThis._logSseClients       = new Set();
if (!globalThis._consolePatchedByWS)  globalThis._consolePatchedByWS  = false;

function _pushLog(level, args) {
  const text = args
    .map(a => (a instanceof Error ? (a.stack || a.message) : typeof a === 'object' ? JSON.stringify(a) : String(a)))
    .join(' ');
  const entry = { ts: Date.now(), level, text };
  globalThis._logBuffer.push(entry);
  if (globalThis._logBuffer.length > LOG_MAX) globalThis._logBuffer.shift();
  const payload = `data: ${JSON.stringify(entry)}\n\n`;
  for (const res of globalThis._logSseClients) {
    try { res.write(payload); } catch { globalThis._logSseClients.delete(res); }
  }
}

function _patchConsole() {
  if (globalThis._consolePatchedByWS) return;
  globalThis._consolePatchedByWS = true;
  const _orig = {
    log:   console.log.bind(console),
    error: console.error.bind(console),
    warn:  console.warn.bind(console),
    info:  console.info.bind(console),
  };
  for (const level of ['log', 'error', 'warn', 'info']) {
    console[level] = (...args) => {
      _orig[level](...args);
      _pushLog(level, args);
    };
  }
}

/* ─────────────────────────────────────────────────────────
   STATUS HELPERS
───────────────────────────────────────────────────────── */
function getStatus() {
  const s = globalThis._webStatus || {};
  const uptime = process.uptime();
  const h   = Math.floor(uptime / 3600);
  const m   = Math.floor((uptime % 3600) / 60);
  const sec = Math.floor(uptime % 60);

  const platform = getPlatformInfo();
  const mem = process.memoryUsage();

  const antilink     = !!(globalThis._antilinkConfig?.enabled);
  const antispam     = !!(globalThis._antispamConfig?.enabled);
  const antibug      = !!(globalThis._antibugConfig?.enabled);
  const antidelete   = !!(globalThis._antideleteEnabled  ?? s.antidelete  ?? false);
  const antiviewonce = !!(globalThis._antiviewonceEnabled ?? s.antiviewonce ?? false);
  const autoread     = !!(globalThis._autoreadEnabled     ?? s.autoread    ?? false);

  return {
    status:          (s.connected ?? false) ? 'ok' : 'degraded',
    botName:         s.botName       || global.BOT_NAME || 'KAZUKI MXD',
    version:         s.version       || global.VERSION  || '1.0.0',
    connected:       s.connected     ?? false,
    connectionState: s.connectionState || (s.connected ? 'connected' : 'idle'),
    phone:           s.phone         || null,
    uptime:          `${h}h ${m}m ${sec}s`,
    uptimeSecs:      Math.floor(uptime),
    platform:        `${platform.name}`,
    commands:        s.commands      || 0,
    prefix:          s.prefix        || '.',
    botMode:         s.botMode       || 'public',
    owner:           s.owner         || 'Unknown',
    antispam, antibug, antilink, antidelete, antiviewonce, autoread,
    memoryMB:        parseFloat((mem.heapUsed  / 1024 / 1024).toFixed(1)),
    memoryTotalMB:   parseFloat((mem.heapTotal / 1024 / 1024).toFixed(1)),
    nodeVersion:     process.version,
    timestamp:       new Date().toISOString(),
  };
}

export function getPublicUrl() {
  const explicit = process.env.PUBLIC_URL;
  if (explicit) return explicit.replace(/\/+$/, '');
  const domain = process.env.RAILWAY_PUBLIC_DOMAIN;
  if (domain) return `https://${domain.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  return '';
}

function getPort() {
  if (process.env.PORT)        return parseInt(process.env.PORT);
  if (process.env.SERVER_PORT) return parseInt(process.env.SERVER_PORT);
  if (process.env.APP_PORT)    return parseInt(process.env.APP_PORT);
  return 3000;
}

function logAuthOk(req) {
  const pw = process.env.LOG_PASSWORD;
  if (auth.getSessionFromRequest(req)) return true;
  if (!pw) return true;
  try {
    const qs = new URL(req.url, 'http://localhost').searchParams;
    return qs.get('key') === pw;
  } catch { return false; }
}

/* ─────────────────────────────────────────────────────────
   MEMORY SAMPLING (for the analytics sparkline)
───────────────────────────────────────────────────────── */
if (!globalThis._memSamples) globalThis._memSamples = [];
function sampleMemory() {
  const mem = process.memoryUsage();
  globalThis._memSamples.push(parseFloat((mem.heapUsed / 1024 / 1024).toFixed(1)));
  if (globalThis._memSamples.length > 30) globalThis._memSamples.shift();
}
setInterval(sampleMemory, 60000);
sampleMemory();

/* ─────────────────────────────────────────────────────────
   STATIC FILE SERVING (public/ — plain CSS/JS, no build step)
───────────────────────────────────────────────────────── */
const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js':  'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function serveStatic(req, res, urlPath) {
  const rel = urlPath.replace(/^\/(css|js)\//, '$1/');
  const filePath = path.join(PUBLIC_DIR, rel);
  const normalized = path.normalize(filePath);
  if (!normalized.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end(); }
  fs.readFile(normalized, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(normalized);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

/* ─────────────────────────────────────────────────────────
   SHARED PAGE SHELL (sidebar + topbar) — plain server HTML,
   no templating engine, no build tool.
───────────────────────────────────────────────────────── */
const NAV = [
  { href: '/',           icon: 'grid',     label: 'Dashboard' },
  { href: '/files',      icon: 'folder',   label: 'Files' },
  { href: '/messages',   icon: 'message',  label: 'Messages' },
  { href: '/settings',   icon: 'settings', label: 'Settings' },
  { href: '/analytics',  icon: 'chart',    label: 'Analytics' },
];

function headTags(title) {
  return `<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${title}</title>
<link rel="stylesheet" href="/css/style.css"/>
<script src="/js/icons.js"></script>`;
}

function renderShell({ active, title, subtitle, ownerNumber, bodyHtml, pageScript }) {
  const navHtml = NAV.map(n => `
    <a href="${n.href}"><span id="nav-icon-${n.icon}"></span>${n.label}</a>
  `).join('');

  const mobileNavHtml = NAV.map(n => `
    <a href="${n.href}"><span class="m-icon" data-icon="${n.icon}"></span>${n.label}</a>
  `).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
${headTags(title + ' — Kazuki MXD')}
</head>
<body>
<div class="app">
  <aside class="sidebar">
    <div class="brand">
      <div class="mark" id="brand-mark"></div>
      <div>
        <div class="name">KAZUKI MXD</div>
        <div class="sub" id="bot-name-title">Dashboard</div>
      </div>
    </div>
    <nav class="nav">${navHtml}</nav>
    <div class="sidebar-foot">
      <div class="owner-chip"><span class="dot"></span>+${ownerNumber || 'Unknown'}</div>
      <button class="logout-btn" id="logout-btn"><span id="nav-icon-logout"></span>Log out</button>
    </div>
  </aside>
  <main class="main">
    <div class="topbar">
      <div>
        <h1>${title}</h1>
        <div class="page-sub">${subtitle || ''}</div>
      </div>
      <div class="topbar-right">
        <span class="status-pill" id="status-pill"><span class="dot"></span><span class="label">…</span></span>
        <button class="icon-btn" id="refresh-btn" title="Refresh"><span id="nav-icon-refresh"></span></button>
        <a class="icon-btn" href="/logs" title="Live console"><span id="nav-icon-activity"></span></a>
      </div>
    </div>
    <div class="content">
      ${bodyHtml}
    </div>
  </main>
</div>
<nav class="mobile-nav">${mobileNavHtml}</nav>
<script src="/js/shell.js"></script>
${pageScript ? `<script src="${pageScript}"></script>` : ''}
<script>
  document.getElementById('brand-mark').innerHTML = KIcon('snow', 20);
  document.querySelectorAll('.nav a').forEach((a,i) => {
    const iconName = ${JSON.stringify(NAV.map(n => n.icon))}[i];
    const span = a.querySelector('span');
    if (span) span.outerHTML = KIcon(iconName);
  });
  document.getElementById('nav-icon-logout').outerHTML = KIcon('logout');
  document.getElementById('nav-icon-refresh').outerHTML = KIcon('refresh');
  document.getElementById('nav-icon-activity').outerHTML = KIcon('activity');
  document.querySelectorAll('.mobile-nav .m-icon').forEach(el => {
    el.outerHTML = KIcon(el.dataset.icon, 22);
  });
</script>
</body>
</html>`;
}

function renderConnectPage(publicUrl) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
${headTags('Connect WhatsApp — Kazuki MXD')}
</head>
<body>
<div class="login-wrap">
  <div class="login-card connect-card">
    <div class="login-mark" id="connect-mark"></div>
    <h1>Connect WhatsApp</h1>
    <p class="sub">Link your phone to Kazuki. No QR scan needed.</p>

    <div class="step-row" id="steps">
      <div class="step active" data-step="1"><span>1</span>Phone</div>
      <div class="step" data-step="2"><span>2</span>Code</div>
      <div class="step" data-step="3"><span>3</span>Done</div>
    </div>

    <div class="login-error" id="connect-error"></div>

    <form id="connect-form">
      <div class="login-field">
        <label class="field-label">Phone number with country code</label>
        <input class="input" id="phone" name="phone" inputmode="tel" autocomplete="tel"
               placeholder="254712345678" required/>
        <div class="field-hint">Digits only, no + or spaces. Example: 254712345678</div>
      </div>
      <button class="login-btn" type="submit" id="connect-submit">Get pairing code</button>
    </form>

    <div id="code-panel" style="display:none">
      <div class="code-label">Enter this code in WhatsApp</div>
      <div class="code-box" id="pair-code">————-————</div>
      <button class="pill-btn" id="copy-code" type="button">Copy code</button>
      <ol class="steps-list">
        <li>Open WhatsApp on your phone.</li>
        <li>Go to <b>Settings</b> &rarr; <b>Linked devices</b>.</li>
        <li>Tap <b>Link a device</b>.</li>
        <li>Tap <b>Link with phone number</b> and enter the code.</li>
      </ol>
      <div class="connect-note" id="connect-hint">Waiting for confirmation&hellip;</div>
    </div>

    <div id="done-panel" style="display:none">
      <div class="connect-done"><span class="dot"></span>WhatsApp is connected</div>
      <div class="connect-note" id="login-saved" style="display:none;margin-bottom:14px"></div>
      <button class="login-btn" id="open-dashboard" type="button">Open dashboard</button>
    </div>

    <div class="connect-foot">
      <a href="/login">Sign in with a password instead</a>
      ${publicUrl ? `<span>&middot;</span><a href="/health" target="_blank" rel="noreferrer">Status</a>` : ''}
    </div>
  </div>
</div>
<script src="/js/icons.js"></script>
<script>document.getElementById('connect-mark').innerHTML = KIcon('snow', 26);</script>
<script src="/js/pages/connect.js"></script>
</body>
</html>`;
}

function renderLoginPage() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
${headTags('Sign in — Kazuki MXD')}
</head>
<body>
<div class="login-wrap">
  <div class="login-card">
    <div class="login-mark" id="login-mark"></div>
    <h1>Kazuki MXD</h1>
    <p class="sub">Sign in with the credentials sent to the owner's WhatsApp</p>
    <div class="login-error" id="login-error"></div>
    <form id="login-form">
      <div class="login-field">
        <label class="field-label">Username</label>
        <input class="input" id="username" name="username" autocomplete="username" required/>
      </div>
      <div class="login-field">
        <label class="field-label">Password</label>
        <input class="input" id="password" name="password" type="password" autocomplete="current-password" required/>
      </div>
      <button class="login-btn" type="submit">Sign in</button>
    </form>
  </div>
</div>
<script src="/js/icons.js"></script>
<script>document.getElementById('login-mark').innerHTML = KIcon('shield', 26);</script>
<script src="/js/pages/login.js"></script>
</body>
</html>`;
}

/* ─────────────────────────────────────────────────────────
   DASHBOARD PAGE BODIES (server just emits containers —
   client JS fetches JSON and fills them in)
───────────────────────────────────────────────────────── */
function dashboardBody() {
  return `
    <div class="hero">
      <div style="min-width:0">
        <div class="hero-eyebrow">WhatsApp</div>
        <div class="hero-title" id="connect-title">Checking connection&hellip;</div>
        <div class="hero-sub" id="connect-sub">&nbsp;</div>
      </div>
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <div class="hero-badge" id="connect-badge"><span class="dot"></span><span id="connect-badge-text">&hellip;</span></div>
        <a class="hero-btn" href="/connect" id="connect-action">Connect phone</a>
      </div>
    </div>
    <div class="section-title">Overview</div>
    <div class="grid grid-4" id="stat-grid"></div>
    <div class="section-title">Protection status</div>
    <div class="badge-row" id="toggle-badges"></div>
    <div class="section-title">Runtime environment</div>
    <div class="card card-tight"><div class="stat-value blue" id="platform-value">…</div></div>
  `;
}

function filesBody() {
  return `
    <div class="section-title">Captured files <span class="badge-count" id="files-count">0</span></div>
    <div class="list" id="files-list"></div>
    <div class="empty-state" id="files-empty" style="display:none">
      ${''}<div class="t">No files captured yet</div>
      <div class="s">Media the bot recovers via anti-delete will show up here.</div>
    </div>
    <script>document.querySelector('#files-empty').insertAdjacentHTML('afterbegin', KIcon('folder', 40));</script>
  `;
}

function messagesBody() {
  return `
    <div class="section-title">Recovered messages <span class="badge-count" id="messages-count">0</span></div>
    <div class="list" id="messages-list"></div>
    <div class="empty-state" id="messages-empty" style="display:none">
      <div class="t">No messages logged yet</div>
      <div class="s">Deleted messages the bot intercepts will show up here.</div>
    </div>
    <div class="modal-backdrop" id="message-modal">
      <div class="modal-box">
        <h3>Message detail</h3>
        <div class="mono-block" id="modal-body"></div>
        <div style="margin-top:16px;text-align:right"><button class="pill-btn" id="modal-close">Close</button></div>
      </div>
    </div>
  `;
}

function settingsBody() {
  return `
    <div class="tabs">
      <button class="tab-btn active" data-tab="tab-general">General</button>
      <button class="tab-btn" data-tab="tab-advanced">Advanced (all keys)</button>
    </div>
    <div class="tab-panel active" id="tab-general">
      <div id="settings-groups"></div>
    </div>
    <div class="tab-panel" id="tab-advanced">
      <div class="card">
        <div style="font-weight:800;font-size:13.5px;margin-bottom:6px">Every stored setting</div>
        <div class="row-sub" style="margin-bottom:14px">Edit any raw key. Values are JSON — leave as plain text for simple strings.</div>
        <div id="advanced-list"></div>
      </div>
    </div>
  `;
}

function analyticsBody() {
  return `
    <div class="grid grid-3" id="analytics-grid"></div>
    <div class="section-title">Memory trend</div>
    <div class="card" id="analytics-platform"></div>
  `;
}

/* ─────────────────────────────────────────────────────────
   API HELPERS
───────────────────────────────────────────────────────── */
function readJsonBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; if (body.length > 1e6) req.destroy(); });
    req.on('end', () => {
      try { resolve(JSON.parse(body || '{}')); } catch { resolve({}); }
    });
  });
}

function sendJson(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(obj));
}

function requireAuthApi(req, res) {
  const session = auth.getSessionFromRequest(req);
  if (!session) { sendJson(res, 401, { error: 'Unauthorized' }); return null; }
  return session;
}

function ownerNumberFromStatus(st) { return st.owner; }

function extMime(mimetype) {
  return (mimetype || '').split('/')[1]?.split(';')[0] || 'bin';
}

async function collectFiles() {
  const files = [];
  const msgRows = (await db.getAll('antidelete_messages', {})) || [];
  for (const row of msgRows) {
    let data = row.message_data;
    if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = null; } }
    if (!data || !data.hasMedia) continue;
    const ext = extMime(data.mimetype);
    const storagePath = `messages/${row.message_id}.${ext}`;
    const buf = await db.downloadMedia(storagePath);
    files.push({
      id: `msg:${row.message_id}`,
      name: `${data.type || 'media'}-${row.message_id}.${ext}`,
      type: (data.mimetype || '').split('/')[0] || 'file',
      chat: data.chatName || data.chatJid || 'Unknown chat',
      sender: data.pushName || data.realNumber || 'Unknown',
      timestamp: data.timestamp ? data.timestamp * (String(data.timestamp).length <= 10 ? 1000 : 1) : row.timestamp,
      sizeLabel: buf ? `${(buf.length / 1024).toFixed(0)} KB` : '',
      available: !!buf,
    });
  }
  const statusRows = (await db.getAll('antidelete_statuses', {})) || [];
  for (const row of statusRows) {
    if (!row.has_media) continue;
    let meta = row.media_meta;
    if (typeof meta === 'string') { try { meta = JSON.parse(meta); } catch { meta = {}; } }
    const ext = extMime(meta?.mimetype);
    const storagePath = `statuses/${row.status_id}.${ext}`;
    const buf = await db.downloadMedia(storagePath);
    files.push({
      id: `status:${row.status_id}`,
      name: `status-${row.status_id}.${ext}`,
      type: (meta?.mimetype || '').split('/')[0] || 'file',
      chat: 'WhatsApp Status',
      sender: row.push_name || row.sender_number || 'Unknown',
      timestamp: row.timestamp,
      sizeLabel: buf ? `${(buf.length / 1024).toFixed(0)} KB` : '',
      available: !!buf,
    });
  }
  files.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  return files;
}

async function collectMessages(limit = 80) {
  const rows = (await db.getAll('antidelete_messages', {})) || [];
  const out = rows.map(row => {
    let data = row.message_data;
    if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = {}; } }
    return {
      id: row.message_id,
      preview: (data.text || '').slice(0, 140),
      chat: data.chatName || data.chatJid || 'Unknown chat',
      sender: data.pushName || data.realNumber || 'Unknown',
      hasMedia: !!data.hasMedia,
      timestamp: data.timestamp ? data.timestamp * (String(data.timestamp).length <= 10 ? 1000 : 1) : row.timestamp,
      raw: { ...data, rawMessage: data.rawMessage ? '(omitted — binary/thumbnail data)' : undefined },
    };
  });
  out.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  return out.slice(0, limit);
}

/* Curated settings map — reads/writes via the same DB helpers the bot's
   own commands use, so the dashboard always reflects real state. */
function readBool(table, key) {
  const fn = table === 'auto_configs' ? db.getAutoConfigSync : db.getConfigSync;
  const v = fn(key, {});
  if (typeof v === 'boolean') return v;
  if (v && typeof v === 'object') return !!(v.enabled ?? v.on ?? v.status === 'on');
  return false;
}

function writeBool(table, key, value) {
  const fn = table === 'auto_configs' ? db.getAutoConfigSync : db.getConfigSync;
  const setFn = table === 'auto_configs' ? db.setAutoConfigSync : db.setConfigSync;
  const current = fn(key, {});
  if (current && typeof current === 'object' && !Array.isArray(current)) {
    setFn(key, { ...current, enabled: value });
  } else {
    setFn(key, { enabled: value });
  }
}

function buildSettingsGroups() {
  return [
    {
      title: 'Security',
      items: [
        { key: 'antilink_config', table: 'bot_configs', label: 'Anti-Link', desc: 'Remove messages containing links', type: 'toggle', value: readBool('bot_configs', 'antilink_config') },
        { key: 'antispam_config', table: 'bot_configs', label: 'Anti-Spam', desc: 'Block rapid repeated messages', type: 'toggle', value: readBool('bot_configs', 'antispam_config') },
        { key: 'antibug_config', table: 'bot_configs', label: 'Anti-Bug', desc: 'Block known crash/exploit payloads', type: 'toggle', value: readBool('bot_configs', 'antibug_config') },
        { key: 'antidelete_settings', table: 'bot_configs', label: 'Anti-Delete (messages)', desc: 'Recover deleted messages', type: 'toggle', value: readBool('bot_configs', 'antidelete_settings') },
        { key: 'antidelete_status_settings', table: 'bot_configs', label: 'Anti-Delete (status)', desc: 'Recover deleted statuses', type: 'toggle', value: readBool('bot_configs', 'antidelete_status_settings') },
      ],
    },
    {
      title: 'Automation',
      items: [
        { key: 'autoread', table: 'auto_configs', label: 'Auto-Read', desc: 'Mark incoming messages as read', type: 'toggle', value: readBool('auto_configs', 'autoread') },
        { key: 'autotyping', table: 'auto_configs', label: 'Auto-Typing', desc: 'Show typing indicator when replying', type: 'toggle', value: readBool('auto_configs', 'autotyping') },
        { key: 'autoreact', table: 'auto_configs', label: 'Auto-React', desc: 'React automatically to messages', type: 'toggle', value: readBool('auto_configs', 'autoreact') },
        { key: 'autorecord', table: 'auto_configs', label: 'Auto-Recording', desc: 'Show recording indicator when replying', type: 'toggle', value: readBool('auto_configs', 'autorecord') },
      ],
    },
    {
      title: 'General',
      items: [
        { key: 'prefix', table: 'bot_configs', label: 'Command prefix', type: 'text', value: db.getConfigSync('prefix', '.') },
        { key: 'botname', table: 'bot_configs', label: 'Bot name', type: 'text', value: db.getConfigSync('botname', 'KAZUKI MXD') },
      ],
    },
  ];
}

function buildAdvancedList() {
  const botConfigs = db.listConfigKeysSync('bot_configs').map(r => ({ ...r, table: 'bot_configs' }));
  const autoConfigs = db.listConfigKeysSync('auto_configs').map(r => ({ ...r, table: 'auto_configs' }));
  return [...botConfigs, ...autoConfigs];
}

/* ─────────────────────────────────────────────────────────
   HTTP SERVER
───────────────────────────────────────────────────────── */
export function setupWebServer() {
  if (_server) return Promise.resolve();
  _patchConsole();
  const PORT = getPort();

  _server = http.createServer(async (req, res) => {
    const url = req.url.split('?')[0];
    const st  = getStatus();

    /* ── Static assets ── */
    if (url.startsWith('/css/') || url.startsWith('/js/')) {
      return serveStatic(req, res, url);
    }

    /* ── Public JSON endpoints ── */
    if (url === '/health') {
      return sendJson(res, 200, {
        status: st.status, connected: st.connected, botName: st.botName, version: st.version,
        uptime: st.uptime, uptimeSecs: st.uptimeSecs, memoryMB: st.memoryMB, memoryTotalMB: st.memoryTotalMB,
        platform: st.platform, nodeVersion: st.nodeVersion, timestamp: st.timestamp,
      });
    }
    if (url === '/api/status') return sendJson(res, 200, st);

    /* ── Public connect flow (phone → pairing code → dashboard) ── */
    if (url === '/connect') {
      if (auth.getSessionFromRequest(req)) { res.writeHead(302, { Location: '/' }); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(renderConnectPage(getPublicUrl()));
    }

    if (url === '/api/connect/start' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const phone = String(body.phone || '').replace(/[^0-9]/g, '');
      if (phone.length < 8 || phone.length > 15) {
        return sendJson(res, 400, { error: 'Enter a phone number with country code, digits only.' });
      }
      if (st.connected) {
        return sendJson(res, 409, { error: 'This bot is already connected to WhatsApp.' });
      }
      if (typeof globalThis.requestWebPairing !== 'function') {
        return sendJson(res, 503, { error: 'The bot is still starting. Try again in a few seconds.' });
      }
      const cs = getConnectState();
      const busy = (cs.status === 'starting' || cs.status === 'pairing')
        && Date.now() - cs.updatedAt < 120000;
      if (busy && cs.phone !== phone) {
        return sendJson(res, 429, { error: `A pairing is already running for another number. Wait for it to expire.` });
      }
      const token = createPairToken(phone);
      res.setHeader('Set-Cookie', `kzk_pair=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=900`);
      Promise.resolve()
        .then(() => globalThis.requestWebPairing(phone))
        .catch((err) => {
          globalThis.console?.error?.('connect: pairing failed', err?.message || err);
        });
      return sendJson(res, 200, { ok: true, token });
    }

    if (url === '/api/connect/status') {
      const qs = new URL(req.url, 'http://localhost').searchParams;
      const token = qs.get('token') || auth.parseCookies(req).kzk_pair || '';
      if (!token || !hasValidToken(token)) {
        return sendJson(res, 200, {
          status: st.connectionState || 'idle',
          connected: !!st.connected,
          phone: st.phone,
          code: null,
          error: null,
        });
      }
      const data = readPairingStatus(token);
      const claim = data.connected ? claimDashboard(token) : null;
      if (claim) res.setHeader('Set-Cookie', claim.cookie);
      return sendJson(res, 200, {
        ...data,
        claimed: !!claim,
        login: claim ? { username: claim.username, password: claim.password } : null,
      });
    }

    /* ── Auth API ── */
    if (url === '/api/login' && req.method === 'POST') {
      const { username, password } = await readJsonBody(req);
      if (!username || !password || !auth.checkLogin(String(username), String(password))) {
        return sendJson(res, 401, { error: 'Invalid username or password' });
      }
      const token = auth.createSessionToken(username);
      res.setHeader('Set-Cookie', auth.buildLoginCookie(token));
      return sendJson(res, 200, { ok: true });
    }
    if (url === '/api/logout' && req.method === 'POST') {
      res.setHeader('Set-Cookie', auth.buildLogoutCookie());
      return sendJson(res, 200, { ok: true });
    }

    /* ── Login page ── */
    if (url === '/login') {
      if (auth.getSessionFromRequest(req)) { res.writeHead(302, { Location: '/' }); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(renderLoginPage());
    }

    /* ── Protected dashboard API ── */
    if (url === '/api/dashboard') {
      if (!requireAuthApi(req, res)) return;
      const msgCount = await db.count('antidelete_messages', {});
      const files = await collectFiles();
      return sendJson(res, 200, { ...st, filesCount: files.length, messagesCount: msgCount ?? 0 });
    }

    if (url === '/api/files') {
      if (!requireAuthApi(req, res)) return;
      const files = await collectFiles();
      return sendJson(res, 200, { files });
    }

    if (url === '/api/files/download') {
      if (!requireAuthApi(req, res)) return;
      const qs = new URL(req.url, 'http://localhost').searchParams;
      const id = qs.get('id') || '';
      const [kind, rawId] = id.split(':');
      try {
        if (kind === 'msg') {
          const rows = await db.getAll('antidelete_messages', { message_id: rawId });
          const row = rows?.[0];
          let data = row?.message_data;
          if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = null; } }
          if (!row || !data?.hasMedia) { res.writeHead(404); return res.end('Not found'); }
          const ext = extMime(data.mimetype);
          const buf = await db.downloadMedia(`messages/${rawId}.${ext}`);
          if (!buf) { res.writeHead(404); return res.end('Media expired from cache'); }
          res.writeHead(200, { 'Content-Type': data.mimetype || 'application/octet-stream', 'Content-Disposition': `attachment; filename="${rawId}.${ext}"` });
          return res.end(buf);
        }
        if (kind === 'status') {
          const rows = await db.getAll('antidelete_statuses', { status_id: rawId });
          const row = rows?.[0];
          let meta = row?.media_meta;
          if (typeof meta === 'string') { try { meta = JSON.parse(meta); } catch { meta = {}; } }
          if (!row || !row.has_media) { res.writeHead(404); return res.end('Not found'); }
          const ext = extMime(meta?.mimetype);
          const buf = await db.downloadMedia(`statuses/${rawId}.${ext}`);
          if (!buf) { res.writeHead(404); return res.end('Media expired from cache'); }
          res.writeHead(200, { 'Content-Type': meta?.mimetype || 'application/octet-stream', 'Content-Disposition': `attachment; filename="${rawId}.${ext}"` });
          return res.end(buf);
        }
      } catch (e) { res.writeHead(500); return res.end('Download failed'); }
      res.writeHead(400); return res.end('Bad request');
    }

    if (url === '/api/messages') {
      if (!requireAuthApi(req, res)) return;
      const messages = await collectMessages();
      return sendJson(res, 200, { messages });
    }

    if (url === '/api/settings' && req.method === 'GET') {
      if (!requireAuthApi(req, res)) return;
      return sendJson(res, 200, { groups: buildSettingsGroups(), advanced: buildAdvancedList() });
    }

    if (url === '/api/settings' && req.method === 'POST') {
      if (!requireAuthApi(req, res)) return;
      const { table, key, value } = await readJsonBody(req);
      if (!key || (table !== 'bot_configs' && table !== 'auto_configs')) {
        return sendJson(res, 400, { error: 'Invalid table/key' });
      }
      if (typeof value === 'boolean') {
        writeBool(table, key, value);
      } else {
        const setFn = table === 'auto_configs' ? db.setAutoConfigSync : db.setConfigSync;
        setFn(key, value);
      }
      return sendJson(res, 200, { ok: true });
    }

    if (url === '/api/analytics') {
      if (!requireAuthApi(req, res)) return;
      const totalFiles = (await collectFiles()).length;
      const totalMessages = await db.count('antidelete_messages', {});
      return sendJson(res, 200, {
        ...st,
        totalFiles,
        totalMessages: totalMessages ?? 0,
        memorySamples: globalThis._memSamples || [],
      });
    }

    /* ── Log endpoints ── */
    if (url === '/api/logs') {
      if (!logAuthOk(req)) return sendJson(res, 403, { error: 'Forbidden' });
      return sendJson(res, 200, globalThis._logBuffer);
    }
    if (url === '/api/logs/stream') {
      if (!logAuthOk(req)) { res.writeHead(403); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive', 'Access-Control-Allow-Origin': '*' });
      res.write(': connected\n\n');
      globalThis._logSseClients.add(res);
      req.on('close', () => globalThis._logSseClients.delete(res));
      return;
    }
    if (url === '/api/logs/clear' && req.method === 'POST') {
      if (!logAuthOk(req)) { res.writeHead(403); return res.end(); }
      globalThis._logBuffer.length = 0;
      return sendJson(res, 200, { ok: true });
    }
    if (url === '/logs') {
      if (!logAuthOk(req)) { res.writeHead(403, { 'Content-Type': 'text/plain' }); return res.end('403 Forbidden'); }
      const session = auth.getSessionFromRequest(req) || { username: 'log-key' };
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(renderShell({
        active: 'logs', title: 'Live console', subtitle: 'Streaming stdout/stderr in real time',
        ownerNumber: ownerNumberFromStatus(st),
        bodyHtml: `<div class="card"><div id="console" style="height:70vh;overflow:auto;font-family:var(--mono);font-size:12.5px;display:flex;flex-direction:column;gap:2px"></div></div>`,
        pageScript: null,
      }).replace('</body>', `<script>
        const consoleEl = document.getElementById('console');
        const COLORS = { log:'#8fd3ff', error:'#f2545b', warn:'#fbbf58', info:'#60a5fa' };
        function fmt(ts){ const d=new Date(ts); return d.toTimeString().slice(0,8); }
        function esc(s){ return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
        function appendLine(entry){
          const div=document.createElement('div');
          div.style.color = COLORS[entry.level] || '#8fd3ff';
          div.textContent = '[' + fmt(entry.ts) + '] ' + entry.text;
          consoleEl.appendChild(div);
          consoleEl.scrollTop = consoleEl.scrollHeight;
        }
        fetch('/api/logs').then(r=>r.json()).then(rows => rows.forEach(appendLine));
        function connect(){
          const es = new EventSource('/api/logs/stream');
          es.onmessage = e => { try { appendLine(JSON.parse(e.data)); } catch {} };
          es.onerror = () => { es.close(); setTimeout(connect, 3000); };
        }
        connect();
      </script></body>`));
    }

    /* ── Protected dashboard pages ── */
    const pageMap = {
      '/':           { title: 'Dashboard', subtitle: 'Live status and recent activity', body: dashboardBody(), script: '/js/pages/dashboard.js' },
      '/files':      { title: 'Files',     subtitle: 'Media recovered by anti-delete', body: filesBody(),     script: '/js/pages/files.js' },
      '/messages':   { title: 'Messages',  subtitle: 'Deleted messages recovered by the bot', body: messagesBody(), script: '/js/pages/messages.js' },
      '/settings':   { title: 'Settings',  subtitle: 'Every configurable bot behaviour', body: settingsBody(), script: '/js/pages/settings.js' },
      '/analytics':  { title: 'Analytics', subtitle: 'Usage and performance at a glance', body: analyticsBody(), script: '/js/pages/analytics.js' },
    };
    if (pageMap[url]) {
      if (!auth.getSessionFromRequest(req)) {
        // Fresh deploy: send the owner to the pairing page instead of a dead login screen.
        res.writeHead(302, { Location: (url === '/' && !st.connected) ? '/connect' : '/login' });
        return res.end();
      }
      const p = pageMap[url];
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(renderShell({ active: url, title: p.title, subtitle: p.subtitle, ownerNumber: ownerNumberFromStatus(st), bodyHtml: p.body, pageScript: p.script }));
    }

    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('404 Not found');
  });

  return new Promise((resolve) => {
    let finalPort = PORT;

    _server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        finalPort = PORT + 1;
        _server.listen(finalPort, '0.0.0.0');
      }
    });

    _server.listen(PORT, '0.0.0.0', () => {
      const { name } = getPlatformInfo();
      const N  = '\x1b[38;2;96;165;250m';
      const NB = '\x1b[1m\x1b[38;2;96;165;250m';
      const D  = '\x1b[2m\x1b[38;2;100;120;130m';
      const W  = '\x1b[38;2;200;215;225m';
      const R  = '\x1b[0m';
      const sep = `${D}·${R}`;
      process.stdout.write(`\n${NB}╭─⌈ KAZUKI MXD DASHBOARD ⌋${R}\n`);
      process.stdout.write(`${NB}» ${R}${W}${name}${R}  ${sep}  ${N}port${R} ${W}${finalPort}${R}  ${sep}  ${N}login${R} ${W}/login${R}\n`);
      process.stdout.write(`${NB}╰⊷${R}\n\n`);
      resolve();
    });
  });
}

export function updateWebStatus(data) {
  globalThis._webStatus = { ...(globalThis._webStatus || {}), ...data };
}

export function ensureDashboardCredentials() {
  return auth.ensureCredentials();
}
