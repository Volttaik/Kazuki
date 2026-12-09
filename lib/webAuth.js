// ── Web Dashboard Auth ──────────────────────────────────────────────────────
// Generates the one-time dashboard login (username + password), hashes the
// password with scrypt, and signs stateless session cookies with
// SESSION_SECRET so no server-side session store is needed.
//
// Credentials live in bot_configs under key 'web_dashboard_creds' as:
//   { username, passwordHash: "salt:hash", createdAt }
// The plaintext password is NEVER stored — only returned once at creation
// time so it can be sent to the owner over WhatsApp.

import crypto from 'crypto';
import * as db from './database.js';

const CRED_KEY   = 'web_dashboard_creds';
const COOKIE_NAME = 'kzk_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

// The signing secret must stay the same across restarts, otherwise every
// owner is logged out. Prefer SESSION_SECRET; otherwise generate one once and
// keep it in the database.
let _cachedSecret = null;
function getSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (_cachedSecret) return _cachedSecret;
  try {
    const rec = db.getConfigSync('web_session_secret', null);
    if (rec && rec.secret) { _cachedSecret = rec.secret; return _cachedSecret; }
    const secret = crypto.randomBytes(32).toString('hex');
    db.setConfigSync('web_session_secret', { secret, createdAt: new Date().toISOString() });
    _cachedSecret = secret;
    return _cachedSecret;
  } catch {
    _cachedSecret = 'kazuki-mxd-fallback-secret-change-me';
    return _cachedSecret;
  }
}

function randomWord(len) {
  return crypto.randomBytes(len).toString('base64url').replace(/[^a-zA-Z0-9]/g, '').slice(0, len);
}

export function generateCredentials() {
  const username = 'kzk_' + randomWord(6).toLowerCase();
  const password = randomWord(10) + Math.floor(Math.random() * 90 + 10);
  return { username, password };
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPasswordHash(password, stored) {
  try {
    const [salt, hash] = String(stored).split(':');
    if (!salt || !hash) return false;
    const check = crypto.scryptSync(password, salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(check, 'hex'));
  } catch { return false; }
}

// Returns existing creds record, or null if never generated.
export function getStoredCreds() {
  const rec = db.getConfigSync(CRED_KEY, null);
  if (!rec || !rec.username || !rec.passwordHash) return null;
  return rec;
}

// Creates brand-new dashboard credentials (overwrites any existing ones) and
// returns the plaintext password ONCE. Call only when you intend to deliver
// the plaintext to the owner immediately (e.g. via WhatsApp DM).
export function createNewCredentials() {
  const { username, password } = generateCredentials();
  const passwordHash = hashPassword(password);
  db.setConfigSync(CRED_KEY, { username, passwordHash, createdAt: new Date().toISOString() });
  return { username, password };
}

// Ensures credentials exist; returns { created, username, password? }.
// `password` is only present when `created` is true (first-time generation).
export function ensureCredentials() {
  const existing = getStoredCreds();
  if (existing) return { created: false, username: existing.username };
  const { username, password } = createNewCredentials();
  return { created: true, username, password };
}

/**
 * Resets the dashboard credentials and returns the new plaintext password.
 * Unlike createNewCredentials, this is intended to be called on every reconnect
 * if the user wants to see their credentials every time.
 */
export function resetAndGetCredentials() {
  return createNewCredentials();
}

export function checkLogin(username, password) {
  const rec = getStoredCreds();
  if (!rec) return false;
  if (rec.username !== username) return false;
  return verifyPasswordHash(password, rec.passwordHash);
}

/* ── Stateless signed session tokens ───────────────────────────────────── */

function sign(payload) {
  return crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
}

export function createSessionToken(username) {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ u: username, exp })).toString('base64url');
  const sig = sign(payload);
  return `${payload}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = sign(payload);
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  } catch { return null; }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.u || !data.exp || Date.now() > data.exp) return null;
    return { username: data.u };
  } catch { return null; }
}

export function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function getSessionFromRequest(req) {
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (!token) return null;
  return verifySessionToken(token);
}

export function buildLoginCookie(token) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

export function buildLogoutCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export { COOKIE_NAME };
