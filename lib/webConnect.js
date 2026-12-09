// ── Web Connect ─────────────────────────────────────────────────────────────
// Holds the state of the browser-driven WhatsApp pairing flow.
//
// Flow:
//   1. The owner opens /connect and types a phone number.
//   2. webServer calls requestWebPairing(phone) (defined in index.js), which
//      starts a Baileys socket in pairing mode.
//   3. index.js calls setConnectState() when the 8-digit code arrives, when
//      the socket opens, or when it fails.
//   4. The page polls /api/connect/status with the one-time token it got in
//      step 2, shows the code, and is logged in when the socket opens.
//
// The token is needed because the pairing code must never be public: anyone
// who has it could link the bot to their own phone.

import crypto from 'crypto';
import * as auth from './webAuth.js';

const TOKEN_TTL_MS = 15 * 60 * 1000;

const state = {
  status: 'idle', // idle | starting | pairing | connected | disconnected | error
  phone: null,
  code: null,
  error: null,
  connected: false,
  updatedAt: Date.now(),
};

const tokens = new Map(); // token -> { createdAt, phone, used }

function pruneTokens() {
  const cutoff = Date.now() - TOKEN_TTL_MS;
  for (const [token, rec] of tokens) {
    if (rec.createdAt < cutoff) tokens.delete(token);
  }
}

export function setConnectState(patch = {}) {
  Object.assign(state, patch, { updatedAt: Date.now() });
}

export function getConnectState() {
  return { ...state };
}

export function createPairToken(phone) {
  pruneTokens();
  const token = crypto.randomBytes(24).toString('base64url');
  tokens.set(token, { createdAt: Date.now(), phone, used: false });
  return token;
}

export function hasValidToken(token) {
  pruneTokens();
  return tokens.has(String(token || ''));
}

// Returns the part of the state the caller may see. Without a valid token the
// pairing code is never included.
export function readPairingStatus(token) {
  const rec = tokens.get(String(token || ''));
  return {
    status: state.status,
    connected: state.connected,
    phone: state.phone,
    code: rec ? state.code : null,
    error: state.error,
    updatedAt: state.updatedAt,
  };
}

// Called once the bot is connected: proves the caller is the browser that
// started the pair, and signs it in to the dashboard.
export function claimDashboard(token) {
  pruneTokens();
  const rec = tokens.get(String(token || ''));
  if (!rec || rec.used) return null;
  if (!state.connected) return null;
  rec.used = true;
  const creds = auth.ensureCredentials();
  const session = auth.createSessionToken(creds.username);
  return {
    username: creds.username,
    // Present only when this call created the credentials.
    password: creds.created ? creds.password : null,
    cookie: auth.buildLoginCookie(session),
  };
}

export function clearPairTokens() {
  tokens.clear();
}
