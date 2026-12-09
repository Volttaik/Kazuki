<div align="center">

<img src="https://img.shields.io/badge/KAZUKI%20MXD-WhatsApp%20Bot-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Kazuki MXD"/>

# 🌐 Kazuki MXD — WhatsApp Bot + Dashboard

**A WhatsApp bot with a personal web dashboard.**  
Pair your phone from the browser, then watch every message, file and setting from one page.

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Baileys](https://img.shields.io/badge/Baileys-7.2-128C7E?style=flat-square)](https://github.com/WhiskeySockets/Baileys)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

[Features](#-features) · [Quick Start](#-quick-start) · [Deploy on Railway](#-deploy-on-railway) · [Dashboard](#-dashboard) · [Commands](#-command-system)

</div>

---

## 🌍 What Is Kazuki MXD?

**Kazuki MXD** is a WhatsApp bot built on [Baileys](https://github.com/WhiskeySockets/Baileys). You do not need a terminal to start it: open the web page, type your phone number, and enter the 8-digit code in WhatsApp. After that, the dashboard shows the bot state, recovered messages and media, settings and live logs.

> 🎯 **One phone, one dashboard.**

---

## ✨ Features

- 🔌 **Plug-and-play command system** — drop a `.js` file into the `commands/` folder and it's live
- 📁 **Auto command loader** — scans all subfolders and registers commands automatically at startup
- 🔐 **Browser pairing** — type a phone number at `/connect`, get a code, done
- 🖥️ **Personal dashboard** — status, recovered messages, files, analytics, live console
- 🔐 **Password login and Session ID login** — backup ways to sign in
- 👑 **Owner/JID management** — smart JID resolution including `@lid` (linked devices)
- 🛡️ **Rate limit protection** — built-in cooldown system to prevent spam abuse
- 👥 **Group event detection** — detects new members joining groups in real time
- 👁️ **Status watcher** — auto-view and auto-react to WhatsApp statuses
- 🔄 **Auto-reconnect** — exponential backoff reconnection on disconnect
- 🌐 **Multi-platform** — runs on Local/VPS, Heroku, Render, Replit, Railway, and more
- 📋 **Live message logging** — colour-coded terminal logs for every incoming DM and group message
- 🤖 **Public/Private/Group-only modes** — control who can use your bot
- 💬 **Prefixed & prefixless modes** — supports both `.command` and raw `command` styles
- 🧩 **Category-based commands** — organise commands into folders by category automatically
- 🚫 **No automatic joins** — the bot never joins a group or follows a channel by itself; `.join` and `.addjid` are manual only

---

## 📦 Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20+ (ESM) |
| WhatsApp API | [@whiskeysockets/baileys](https://github.com/WhiskeySockets/Baileys) 7.2 |
| Dashboard | Node `http` server + plain CSS/JS (no build step) |
| Terminal UI | [chalk](https://github.com/chalk/chalk) |
| Environment | [dotenv](https://github.com/motdotla/dotenv) |
| Module system | ES Modules (`import`/`export`) |

---

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org) **v20 or higher**
- A WhatsApp account (personal or dedicated bot number)
- Git

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/webcon-md-bot.git
cd webcon-md-bot
```

### 2. Install dependencies

```bash
pnpm install
```

`pnpm` is the package manager this repo uses (`pnpm-lock.yaml`). `npm install` also works for local testing.

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your settings:

```env
BOT_NAME=KAZUKI MXD
PREFIX=.
```

### 4. Start the bot

```bash
pnpm start
```

Open <http://localhost:3000/connect>, type your phone number with the country code (digits only), then open WhatsApp → **Settings → Linked devices → Link a device → Link with phone number** and enter the code. The page logs you in to the dashboard when the phone connects.

On a server without a browser, the terminal login menu still works (pairing code, clean reset, or Session ID).

---

## 🚀 Deploy on Railway

1. Push this repository to GitHub and create a Railway project from it.
2. Railway reads `railway.json` and builds the `Dockerfile`.
3. Add a **Volume** mounted at `/app/data`. This keeps the SQLite database (settings, messages, dashboard login) across deploys.
4. Optional: add a second Volume at `/app/session`.
5. Set variables:
   - `PUBLIC_URL` — your Railway domain, e.g. `https://kazuki.up.railway.app`
   - `SESSION_SECRET` — any long random string (keeps logins valid after a redeploy)
   - Optional: `XWOLF_API_KEY`, `NVIDIA_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`
6. Open the Railway URL. The app sends you to `/connect`. Enter your phone number and the code.
7. The bot sends your dashboard username and password to your own WhatsApp chat the first time. Keep that message.

Health check: `GET /health`. The service stays up while you pair, so the page does not time out.

> Without a volume, a redeploy deletes the database and the WhatsApp session. You must pair again.

---

## 🖥️ Dashboard

| Page | What it shows |
|---|---|
| `/` | Connection state, uptime, memory, protections, recent counts |
| `/messages` | Messages the bot recovered (anti-delete) |
| `/files` | Media recovered with a download button |
| `/settings` | Toggles for protection and automation, plus raw config keys |
| `/analytics` | Memory trend and totals |
| `/logs` | Live console stream |
| `/connect` | Pair or change the phone number |

---

## 🗂️ Project Structure

```
webcon-md-bot/
├── index.js                  # Main entry point — bot core
├── .env                      # Environment variables
├── .env.example              # Environment variable template
├── owner.json                # Auto-generated — stores owner JID
├── prefix_config.json        # Auto-generated — stores current prefix
│
├── commands/                 # 📁 All commands live here
│   ├── general/              # General-purpose commands
│   │   ├── ping.js
│   │   └── help.js
│   ├── group/                # Group management commands
│   │   ├── ban.js
│   │   ├── add.js
│   │   └── antidemote.js
│   ├── automation/           # Automation commands
│   │   ├── autoreactstatus.js
│   │   └── autoviewstatus.js
│   └── utility/              # Utility commands
│       └── getjid.js
│
├── lib/                      # Shared helpers/utilities
│   └── menuHelper.js
│
├── data/                     # Auto-generated runtime data
│   ├── welcome_data.json
│   └── member_detection.json
│
└── session/                  # Auto-generated — Baileys session files
```

---

## ⚙️ Command System

This is the heart of WEBCON MD. The entire command system is designed so that **adding a new command is as simple as creating a new file**.

### How command loading works

When the bot starts, `loadCommandsFromFolder('./commands')` is called. It:

1. Recursively scans every subfolder inside `commands/`
2. Imports every `.js` file it finds (skipping `.test.js` and `.disabled.js` files)
3. Reads the `name`, `alias`, and `category` from each exported module
4. Registers the command into a global `Map` so it can be looked up in milliseconds
5. Groups commands by their folder name (subfolder = category) for the `help` command

This means **you never have to register a command manually**. Just create the file.

### Command file structure

Every command is a single `.js` file with a default export:

```js
// commands/general/ping.js

export default {
  name: 'ping',                    // command name (how users call it)
  description: 'Check bot speed',  // shown in help menu
  category: 'general',             // auto-set from folder name
  aliases: ['p', 'test'],          // alternative names users can type
  ownerOnly: false,                 // set true to restrict to bot owner

  async execute(sock, msg, args, prefix, context) {
    const chatId = msg.key.remoteJid;

    await sock.sendMessage(chatId, {
      text: `🏓 Pong! Bot is alive.`
    }, { quoted: msg });
  }
};
```

### The `context` object

Every command receives a `context` object as the 5th argument, giving you access to the entire bot state without importing anything:

```js
async execute(sock, msg, args, prefix, context) {
  const {
    OWNER_NUMBER,      // owner's phone number
    OWNER_JID,         // owner's WhatsApp JID
    BOT_NAME,          // bot name from .env
    VERSION,           // bot version string
    isOwner,           // function — call isOwner() → true/false
    jidManager,        // JID resolution & owner management class
    store,             // in-memory message store
    statusDetector,    // status watcher instance
    updatePrefix,      // function to change the prefix live
    getCurrentPrefix,  // function to get the current prefix
    rateLimiter,       // rate limit protection instance
    memberDetector,    // group member detection instance
    isPrefixless,      // boolean — true if bot is in prefixless mode
  } = context;
}
```

### Creating a category

Just create a new subfolder inside `commands/`. It becomes a category automatically:

```
commands/
└── myfeature/
    ├── mycommand.js      # category = 'myfeature'
    └── anothercommand.js
```

### Restricting a command to the owner

```js
export default {
  name: 'restart',
  ownerOnly: true,   // ← non-owners get a rejection message automatically
  async execute(sock, msg, args, prefix, context) {
    // only the bot owner reaches this code
  }
};
```

### Disabling a command without deleting it

Rename the file to include `.disabled.`:

```
commands/general/ping.disabled.js   ← skipped by the loader
```

---

## 🔐 Authentication

WEBCON MD supports two login methods:

### Method 1 — Pairing Code (Recommended)

No QR code. Enter your phone number and WhatsApp gives you an 8-digit code to type in the app under **Settings → Linked Devices**.

### Method 2 — Session ID

If you've previously generated a session using the **WEBCON MD Session Server**, export the `WEBCON-BOT:...` string and set it in your environment:

```env
SESSION_ID=WEBCON-BOT:eyJub2lzZUtleS...
```

The bot will authenticate automatically without any prompts — perfect for cloud deployments on Railway, Render, or Heroku.

---

## 🤖 JID Resolution

WhatsApp JIDs (Jabber IDs) are the unique identifiers for every user, group, and channel. WEBCON MD handles all JID types correctly:

| JID Type | Example | Meaning |
|---|---|---|
| `@s.whatsapp.net` | `254712345678@s.whatsapp.net` | Regular user |
| `@g.us` | `120363xxxxxx@g.us` | Group chat |
| `@lid` | `12345:67@lid` | Linked/companion device |
| `@newsletter` | `xxx@newsletter` | WhatsApp Channel |

`@lid` JIDs are companion device identifiers that don't contain a phone number. WEBCON MD resolves them back to real phone JIDs using a 4-step fallback chain:

1. Group participant metadata (has `phoneNumber` on some builds)
2. Baileys signal repository LID→PN mapping
3. Global `lidPhoneCache` if populated
4. `sock.store.contacts` lookup

---

## 🖥️ Terminal Logging

Every incoming message is printed in a structured, colour-coded log:

**DM (green):**
```
╭─────────────────────────────────────
│ 🌐 WEBCON MD LOG #12
├─────────────────────────────────────
│ 👤 Name   : John Doe
│ ☎️  Number : +254785471416
│ 🆔 JID    : 254785471416@s.whatsapp.net
│ 💬 Msg    : .menu
│ 🕒 Time   : 18:42:11
│ 📩 Type   : DM
╰─────────────────────────────────────
```

**Group message (green):**
```
╭──────────────────────────────────────────
│ 🌐 WEBCON MD LOG #13
├──────────────────────────────────────────
│ 👥 Group  : My Community
│ 👤 Sender : Jane Doe
│ ☎️  Number : +254785471416
│ 🆔 JID    : 120363xxxxxx@g.us
│ 💬 Msg    : Hello everyone
│ 🕒 Time   : 18:44:03
│ 📩 Type   : GROUP
╰──────────────────────────────────────────
```

---

## 🌐 Deployment

### Railway (Recommended)

1. Push the bot folder to a GitHub repo
2. Create a new Railway project from that repo
3. Set environment variables in Railway dashboard:

```env
BOT_NAME=WEBCON MD
PREFIX=.
SESSION_ID=WEBCON-BOT:your_session_string_here
# The bot never joins groups or follows channels automatically.
```

4. Railway auto-detects Node.js and runs `node index.js`

### Local / VPS

```bash
# Install PM2 for process management
npm install -g pm2

# Start with PM2
pm2 start index.js --name webcon-md

# Auto-restart on reboot
pm2 startup
pm2 save
```

### Render / Heroku

Set these environment variables on your platform:

```env
BOT_NAME=WEBCON MD
PREFIX=.
SESSION_ID=WEBCON-BOT:your_session_string_here
```

The platform is auto-detected and shown in the `.connect` command output.

---

## 🛡️ Bot Modes

Control who can use your bot at runtime:

| Mode | Behaviour |
|---|---|
| `public` | Everyone can use commands |
| `private` | Only the owner can use commands |
| `group-only` | Only works in groups |
| `maintenance` | Only `ping`, `help`, `status`, `uptime` work |
| `silent` | No responses at all (stealth mode) |

---

## 🤝 Contributing

Contributions are welcome and appreciated. Here's how to get started:

1. **Fork** the repository
2. **Create** a feature branch: `git checkout -b feature/my-new-command`
3. **Write** your command in the appropriate `commands/` subfolder
4. **Test** it locally
5. **Commit** with a clear message: `git commit -m 'feat: add weather command'`
6. **Push** and open a **Pull Request**

### Contribution ideas

- New commands (games, utilities, group tools, AI integrations)
- Bug fixes and stability improvements
- Platform-specific deployment guides
- Translations / localisation
- Unit tests

---

## ❓ FAQ

**Q: Is this against WhatsApp's Terms of Service?**  
A: Using unofficial APIs carries inherent risk. Use a dedicated bot number, not your personal account. WEBCON MD is provided for educational and development purposes.

**Q: My session keeps disconnecting. What do I do?**  
A: Try option 2 (Clean Session) from the login menu, then re-pair. Persistent disconnects are usually caused by running the same session on multiple devices simultaneously.

**Q: Can I add AI / ChatGPT to my bot?**  
A: Yes — create a command that calls the OpenAI API (or any other) and sends the response back. The command system is completely flexible.

**Q: How do I run multiple bots?**  
A: Clone the repo into separate folders, give each its own `session/` directory and `.env` file, and run them as separate processes.

**Q: Does it work on Windows?**  
A: Yes. Node.js and all dependencies are cross-platform.

---

## 📄 License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE) for details.

You are free to use, modify, and distribute this code for personal or commercial projects. Attribution is appreciated but not required.

---

## ⚠️ Disclaimer

WEBCON MD is an independent open-source project. It is **not affiliated with, endorsed by, or connected to WhatsApp LLC or Meta Platforms Inc.** in any way. Use responsibly and at your own risk.

---

<div align="center">

Made with ❤️ by Devatron

⭐ **Star this repo if it helped you** · 🍴 **Fork it to make it yours** · 🐛 **Open an issue if something breaks**

</div>
