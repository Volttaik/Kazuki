// ====== lib/remoteUrls.js ======
// Central place to manage all remote JSON URLs used by the bot.
// Edit the URLs here — no other file needs to be touched.
//
// Each entry has:
//   primary  — the main URL the bot fetches from
//   fallback — used automatically if the primary fails or returns bad data
//
// GitHub tip: use raw.githubusercontent.com, NOT the normal github.com link.
//   ❌  https://github.com/twi-webcon/7-w/blob/main/devnumbers.json
//   ✅  https://raw.githubusercontent.com/twi-webcon/7-w/main/devnumbers.json
//
// The JSON structure for each URL must match exactly — see comments below.

export const REMOTE_URLS = {

    // ── Developer numbers (auto-react feature) ───────────────────────────────
    // JSON structure: { "emoji": "❄️", "developers": [{ "number": "2547...", "name": "Dev" }] }
    devNumbers: {
        primary:  'https://7-w.vercel.app/devnumbers.json',
        fallback: 'https://raw.githubusercontent.com/twi-webcon/7-w/main/devnumbers.json',
    },

    // Channels and groups are intentionally absent: the bot never follows a
    // channel or joins a group automatically.

    // ── Channel React Whitelist (only react to these newsletter JIDs) ─────────
    // JSON structure: { "allowedJids": ["1234567890@newsletter", ...] }
    // Bot will ONLY react to channels listed here; all others are ignored.
    webconReacts: {
        primary:  'https://7-w.vercel.app/webconreacts.json',
        fallback: 'https://raw.githubusercontent.com/twi-webcon/7-w/main/webconreacts.json',
    },

};