// Bank card look for the economy commands.
// The image comes from the Atlas-MD repo (Assets/card.png).
// It is read once and kept in memory, so each command does not touch the disk.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARD_PATH = path.join(__dirname, 'media', 'economy-card.png');

let cardBuffer = null;

export function getCardBuffer() {
    if (cardBuffer) return cardBuffer;
    try {
        if (fs.existsSync(CARD_PATH)) cardBuffer = fs.readFileSync(CARD_PATH);
    } catch (err) {
        console.error('[ECONOMY] Card image load failed:', err.message);
    }
    return cardBuffer;
}

// Same number for the same user, so the card looks personal.
export function cardNumber(id) {
    const digits = String(id || '').replace(/\D/g, '');
    let seed = 0;
    for (const ch of digits) seed = (seed * 31 + ch.charCodeAt(0)) % 1_000_000_007;
    const block = (n) => String(n % 10000).padStart(4, '0');
    return [block(seed + 5176), block(seed * 3 + 4762), block(seed * 7 + 9161), block(seed * 11 + 1397)].join(' ');
}

export function cardExpiry(id) {
    const digits = String(id || '').replace(/\D/g, '');
    let seed = 0;
    for (const ch of digits) seed = (seed * 17 + ch.charCodeAt(0)) % 9973;
    const month = String((seed % 12) + 1).padStart(2, '0');
    const year = 2027 + (seed % 4);
    return `${month}/${year}`;
}

// Send the card image with a caption. Falls back to plain text if the image is missing.
export async function sendCard(sock, chatId, caption, quoted, extra = {}) {
    const buffer = getCardBuffer();
    if (buffer) {
        return sock.sendMessage(chatId, {
            image: buffer,
            caption,
            mimetype: 'image/png',
            ...extra
        }, quoted ? { quoted } : undefined);
    }
    return sock.sendMessage(chatId, { text: caption, ...extra }, quoted ? { quoted } : undefined);
}
