# Kazuki MXD — WhatsApp Bot Framework

**Stack:** Node.js (ESM) · Baileys (WhatsApp Web API) · SQLite (better-sqlite3, with sql.js/WASM fallback) · optional PostgreSQL

---

## Overview

Kazuki MXD is a single-process WhatsApp bot built on [Baileys](https://github.com/WhiskeySockets/Baileys). It dynamically loads every command file placed under `commands/<category>/`, persists WhatsApp auth + bot settings in a local SQLite database (`data/bot.sqlite`), and runs entirely from one command:

```bash
node index.js
```

The `Start application` workflow already runs this — no extra setup needed to deploy or restart.

### Why the codebase looks large

This project originated as an imported repo, then had a full-featured community bot engine (~1,900+ commands across categories: AI, downloaders, economy/games, group tools, moderation, media conversion, owner/admin utilities, etc.) merged in and rebranded. `index.js` and `lib/` are the bot's runtime core; `commands/` holds every feature as an individually loadable file.

### Session / login

The bot auto-reconnects using whatever is already authenticated — no need to re-scan a QR code on every restart. Internally:
- WhatsApp credentials live in SQLite (`session_creds` / `session_keys` tables inside `data/bot.sqlite`), not as loose JSON files — `lib/authState.js` migrates any legacy `session/creds.json` into SQLite automatically, the first time it finds one.
- If no session exists yet (fresh setup, or after logging out), the bot shows an interactive login menu on start: Pairing Code, Clean Session Reset, or ENV Session Injection (`SESSION_ID` secret).

### Configuration

Set via Replit's shared environment variables (Tools → Secrets/Environment):

| Key | Current value | Description |
|---|---|---|
| `BOT_NAME` | `Kazuki MXD` | Display name shown in the menu, footer, and bot replies (also stored in `bot_name.json`, which takes priority) |
| `PREFIX` / `BOT_PREFIX` | `/` | Command prefix |
| `BOT_MODE` | `public` | `public` / `private` / `silent` / `group-only` / `maintenance` |
| `PORT` | `8080` | Local status/web server port |
| `SESSION_ID` | *(secret, optional)* | Only needed for "ENV Session Injection" login — leave unset otherwise |
| `DATABASE_URL`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `PTERODACTYL_KEY/URL`, `PAYSTACK_KEY` | *(optional)* | Only required if you want those specific features (AI chat, cPanel/Pterodactyl control, Paystack payments) working — the bot runs fine without them |

## Adding Commands

Drop a `.js` file into any subfolder of `commands/`. It's auto-loaded at startup. Minimal shape:

```js
export default {
  name: 'mycommand',
  alias: ['mc'],
  description: 'What it does',
  ownerOnly: false,
  async execute(sock, msg, args, prefix, ctx) {
    await sock.sendMessage(msg.key.remoteJid, { text: '👋 Hello from Kazuki MXD!' });
  }
};
```

## Menu design

The main menu ("Style 7", set via `.menustyle <1-9>`) uses a distinct brick-wall border (`❑❒` alternating tiles) instead of plain straight lines — this is the bot's visual signature, defined in `lib/menuHelper.js` (`buildMenuHeader`) and mirrored across `commands/menus/*.js`. The menu banner image is `commands/menus/media/webconbot.jpg`.

## User Preferences

- Bot display name: **Kazuki MXD**
- Menu visual identity: brick-wall unicode borders (❑❒), not plain lines
- Keep deployment to a single `node index.js` process — no Docker/Heroku/Pterodactyl config needed on Replit
