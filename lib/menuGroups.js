// Group menus for the .menu command.
// .menu            → the normal full menu
// .menu economy    → only the economy commands
// .menu groups     → list every group
// Command names come from the commands/ folders, so a deleted or added command
// shows up in its group menu with no extra work.

import fs from 'fs';
import path from 'path';
import { sendSubMenu } from './menuHelper.js';

const COMMANDS_DIR = path.join(process.cwd(), 'commands');
const CACHE_TTL = 5 * 60 * 1000;
const MAX_PER_GROUP = 80;

// Folder name → label, emoji and extra names the user may type.
const META = {
  economy: { label: 'Economy', emoji: '💰', aliases: ['eco', 'money', 'bank', 'wallet'] },
  games: { label: 'Games', emoji: '🎮', aliases: ['game', 'play'] },
  fun: { label: 'Fun', emoji: '🎉', aliases: ['funny'] },
  anime: { label: 'Anime', emoji: '🌸', aliases: ['weeb'] },
  ai: { label: 'AI', emoji: '🤖', aliases: ['chat', 'gpt', 'intelligence'] },
  AIVideos: { label: 'AI Videos', emoji: '🎬', aliases: ['aivideo'] },
  downloaders: { label: 'Downloaders', emoji: '⬇️', aliases: ['download', 'dl', 'downloads'] },
  'music media': { label: 'Music', emoji: '🎵', aliases: ['music', 'audio', 'song'] },
  'media conversion': { label: 'Media Convert', emoji: '🔄', aliases: ['convert', 'conversion', 'media'] },
  group: { label: 'Group', emoji: '👥', aliases: ['groups', 'gc', 'admin'] },
  owner: { label: 'Owner', emoji: '👑', aliases: ['adminowner', 'own'] },
  utility: { label: 'Utility', emoji: '🛠️', aliases: ['general', 'util', 'utils'] },
  tools: { label: 'Tools', emoji: '🧰', aliases: ['tool'] },
  sports: { label: 'Sports', emoji: '🏆', aliases: ['sport'] },
  'ethical hacking': { label: 'Security', emoji: '🛡️', aliases: ['hacking', 'security', 'hack', 'ethical'] },
  design: { label: 'Design', emoji: '🎨', aliases: ['logo', 'logos'] },
  ephoto: { label: 'Ephoto', emoji: '🖼️', aliases: ['effects', 'photo'] },
  photofunia: { label: 'Photofunia', emoji: '📸', aliases: ['photo'] },
  imagegen: { label: 'Image Gen', emoji: '🖌️', aliases: ['imagegen', 'imagine'] },
  images: { label: 'Images', emoji: '📷', aliases: ['image', 'pics'] },
  greetings: { label: 'Greetings', emoji: '👋', aliases: ['greet'] },
  notes: { label: 'Notes', emoji: '📝', aliases: ['note'] },
  news: { label: 'News', emoji: '📰', aliases: ['newspaper'] },
  automation: { label: 'Automation', emoji: '⚙️', aliases: ['auto'] },
  cpanel: { label: 'CPanel', emoji: '🖥️', aliases: ['panel'] },
  paystack: { label: 'Paystack', emoji: '💳', aliases: ['payment', 'pay'] },
  speed: { label: 'Speed', emoji: '⚡', aliases: ['fast'] },
  valentine: { label: 'Valentine', emoji: '💝', aliases: ['love'] },
  channel: { label: 'Channel', emoji: '📡', aliases: ['status'] },
  emergency: { label: 'Emergency', emoji: '🚨', aliases: ['panic'] },
  github: { label: 'GitHub', emoji: '🐙', aliases: ['git'] },
  menus: { label: 'Menus', emoji: '📋', aliases: ['menu', 'settings'] }
};

let cache = null;
let cacheTime = 0;

export function normalize(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function labelFor(folder) {
  const meta = META[folder];
  if (meta) return meta;
  const words = folder.replace(/[_-]+/g, ' ').split(' ').filter(Boolean);
  return {
    label: words.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
    emoji: '📁',
    aliases: []
  };
}

function scanGroups() {
  if (cache && Date.now() - cacheTime < CACHE_TTL) return cache;

  const groups = [];
  let folders = [];
  try {
    folders = fs.readdirSync(COMMANDS_DIR, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name);
  } catch (err) {
    console.error('[MENU GROUPS] Cannot read commands folder:', err.message);
    return [];
  }

  for (const folder of folders.sort()) {
    const dir = path.join(COMMANDS_DIR, folder);
    let commands = [];
    try {
      commands = fs.readdirSync(dir)
        .filter(f => f.endsWith('.js') && !f.startsWith('_') && !f.includes('.test.') && !f.includes('.disabled.'))
        .map(f => f.replace(/\.js$/, ''))
        .sort((a, b) => a.localeCompare(b));
    } catch {
      continue;
    }
    // Deeper folders (e.g. commands/utility/xyz.js inside a sub-folder) are skipped on purpose.
    if (commands.length === 0) continue;

    const meta = labelFor(folder);
    groups.push({
      key: folder,
      label: meta.label,
      emoji: meta.emoji,
      aliases: meta.aliases || [],
      commands
    });
  }

  cache = groups;
  cacheTime = Date.now();
  return groups;
}

export function listGroups() {
  return scanGroups();
}

export function resolveGroup(input) {
  const needle = normalize(input);
  if (!needle) return null;
  const groups = scanGroups();

  const exact = groups.find(g => normalize(g.key) === needle || normalize(g.label) === needle);
  if (exact) return exact;

  const alias = groups.find(g => g.aliases.some(a => normalize(a) === needle));
  if (alias) return alias;

  const partial = groups.find(g =>
    normalize(g.key).startsWith(needle) ||
    normalize(g.label).startsWith(needle) ||
    g.aliases.some(a => normalize(a).startsWith(needle))
  );
  if (partial) return partial;

  return groups.find(g => normalize(g.key).includes(needle) || normalize(g.label).includes(needle)) || null;
}

function prefixOf(prefix) {
  return typeof prefix === 'string' && prefix.length > 0 ? prefix : (global.prefix || process.env.PREFIX || '.');
}

export function buildGroupText(group, prefix) {
  const p = prefixOf(prefix);
  const shown = group.commands.slice(0, MAX_PER_GROUP);
  const lines = shown.map(cmd => `❑  • ${cmd}`);
  const more = group.commands.length - shown.length;
  if (more > 0) lines.push(`❑  • … and ${more} more`);

  return (
    `╭─⊷ *${group.emoji} ${group.label.toUpperCase()}*\n` +
    `│\n` +
    lines.join('\n') + '\n' +
    `│\n` +
    `├─⊷ Total: ${group.commands.length} command(s)\n` +
    `├─⊷ All groups: *${p}menu groups*\n` +
    `╰─⊷`
  );
}

export function buildGroupsText(prefix) {
  const p = prefixOf(prefix);
  const groups = scanGroups();
  const lines = groups.map(g => `❑  • ${p}menu ${normalize(g.label) || normalize(g.key)} — ${g.emoji} ${g.label} (${g.commands.length})`);
  return (
    `╭─⊷ *📋 MENU GROUPS*\n` +
    `│\n` +
    lines.join('\n') + '\n' +
    `│\n` +
    `├─⊷ Example: *${p}menu economy*\n` +
    `├─⊷ Full menu: *${p}menu*\n` +
    `╰─⊷`
  );
}

// Sends the requested group menu. Returns true when it answered the message.
export async function sendGroupMenu(sock, m, arg, prefix) {
  const jid = m.key.remoteJid;
  const p = prefixOf(prefix);
  const name = normalize(arg);

  if (!name) return false;
  // .menu 1 / .menu 5 pick a menu style, not a group.
  if (/^\d+$/.test(name)) return false;

  if (['groups', 'list', 'all', 'grouplist'].includes(name)) {
    await sendSubMenu(sock, jid, 'Menu Groups', buildGroupsText(p), m, p);
    return true;
  }

  const group = resolveGroup(arg);
  if (!group) {
    await sendSubMenu(
      sock,
      jid,
      'Menu Groups',
      `╭─⊷ *❌ UNKNOWN GROUP*\n│\n├─⊷ No group called *${arg}*\n│\n${buildGroupsText(p).split('\n').slice(2).join('\n')}`,
      m,
      p
    );
    return true;
  }

  await sendSubMenu(sock, jid, `${group.emoji} ${group.label}`, buildGroupText(group, p), m, p);
  return true;
}
