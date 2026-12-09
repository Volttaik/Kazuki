// .vv — open a view-once photo, video or voice note and send it back to the chat.
// Reply with .vv to a view-once message. Reply with .vv to any normal media to copy it too.

import { downloadMediaMessage, normalizeMessageContent, getContentType } from '@whiskeysockets/baileys';
import { getBotName } from '../../lib/botname.js';
import { getFooter } from '../../lib/menuHelper.js';

const MAX_SIZE_MB = 64;

// Baileys calls logger.info() before it asks for a re-upload.
// A logger with only { level } crashes that path, so give it every method.
const silentLogger = {
    level: 'silent',
    trace: () => {}, debug: () => {}, info: () => {},
    warn: () => {}, error: () => {}, fatal: () => {},
    child: () => silentLogger
};

const MEDIA_TYPES = ['imageMessage', 'videoMessage', 'audioMessage', 'documentMessage', 'stickerMessage'];

// The reply may be written on any message type, and the message itself may sit
// inside a disappearing wrapper. Look in every place that can hold contextInfo.
function findContextInfo(msg) {
    const content = normalizeMessageContent(msg?.message) || msg?.message || {};
    for (const value of Object.values(content)) {
        if (value && typeof value === 'object' && value.contextInfo?.quotedMessage) {
            return value.contextInfo;
        }
    }
    return null;
}

function pickMedia(content) {
    if (!content) return null;
    const normalized = normalizeMessageContent(content) || content;
    for (const type of MEDIA_TYPES) {
        if (normalized[type]) {
            return { type, node: normalized[type] };
        }
    }
    return null;
}

function extensionFor(type, mimetype = '') {
    const sub = (mimetype.split('/')[1] || '').split(';')[0].toLowerCase();
    if (sub) {
        if (sub === 'jpeg') return 'jpg';
        if (sub === 'quicktime') return 'mov';
        if (sub === 'mpeg') return type === 'audioMessage' ? 'mp3' : 'mpg';
        return sub.replace(/[^a-z0-9]/g, '');
    }
    return type === 'imageMessage' ? 'jpg'
        : type === 'videoMessage' ? 'mp4'
        : type === 'audioMessage' ? 'ogg'
        : type === 'stickerMessage' ? 'webp'
        : 'bin';
}

export default {
    name: 'vv',
    aliases: ['viewonce', 'openonce'],
    description: 'Open a view-once photo, video, voice note or document in the chat.',
    category: 'utility',

    async execute(sock, msg, args, PREFIX) {
        const chatId = msg.key.remoteJid;
        const footer = getFooter(msg.key.participant || chatId);
        const prefix = PREFIX || global.prefix || '.';
        const help =
            `╭─⌈ 📥 *VIEW ONCE* ⌋\n` +
            `├─⊷ Reply to a view-once message with *${prefix}vv*\n` +
            `├─⊷ Works for photo, video, voice note and document\n` +
            `├─⊷ Also copies a normal photo or video\n` +
            `╰⊷ ${footer}`;

        const contextInfo = findContextInfo(msg);
        if (!contextInfo?.quotedMessage) {
            return sock.sendMessage(chatId, { text: help }, { quoted: msg });
        }

        const quoted = contextInfo.quotedMessage;
        const media = pickMedia(quoted);
        if (!media) {
            return sock.sendMessage(chatId, {
                text: `╭─⌈ ❌ *NO MEDIA* ⌋\n├─⊷ That message has no photo, video or audio\n├─⊷ Reply to the media itself\n╰⊷ ${footer}`
            }, { quoted: msg });
        }

        const node = media.node;
        const mimetype = node.mimetype || '';
        const fileName = node.fileName
            || `vv_${Date.now()}.${extensionFor(media.type, mimetype)}`;
        const content = normalizeMessageContent(quoted) || quoted;
        const type = getContentType(content) || media.type;

        // The original message key. The re-upload request needs a real chat JID,
        // a stanza id and the sender, or WhatsApp refuses to send a fresh URL.
        const originalKey = {
            remoteJid: chatId,
            id: contextInfo.stanzaId,
            participant: contextInfo.participant || undefined,
            fromMe: contextInfo.fromMe || false
        };

        const fakeMsg = {
            key: originalKey,
            message: { [type]: node }
        };

        // Ask the phone for a fresh media link. Old view-once media often has a
        // dead URL, and Baileys only retries on a 404/410 by itself.
        const askForNewLink = async () => {
            if (typeof sock.updateMediaMessage !== 'function') return false;
            try {
                await Promise.race([
                    sock.updateMediaMessage(fakeMsg),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('media retry timeout')), 15000))
                ]);
                return true;
            } catch (err) {
                console.error('[VV] Media retry failed:', err?.message || err);
                return false;
            }
        };

        const tryDownload = () => downloadMediaMessage(
            fakeMsg,
            'buffer',
            {},
            {
                logger: silentLogger,
                reuploadRequest: sock.updateMediaMessage
            }
        );

        let buffer;
        try {
            buffer = await tryDownload();
        } catch (firstError) {
            const refreshed = await askForNewLink();
            if (refreshed) {
                try {
                    buffer = await tryDownload();
                } catch (secondError) {
                    return await fail(secondError);
                }
            } else {
                return await fail(firstError);
            }
        }

        async function fail(error) {
            console.error('[VV] Download failed:', error?.message || error);
            return sock.sendMessage(chatId, {
                text:
                    `╭─⌈ ❌ *DOWNLOAD FAILED* ⌋\n` +
                    `├─⊷ ${String(error?.message || error).slice(0, 120)}\n` +
                    `├─⊷ Open the media in WhatsApp once, then try again\n` +
                    `╰⊷ ${footer}`
            }, { quoted: msg });
        }

        if (!buffer || buffer.length === 0) {
            return sock.sendMessage(chatId, {
                text: `╭─⌈ ❌ *EMPTY FILE* ⌋\n├─⊷ WhatsApp returned no data\n╰⊷ ${footer}`
            }, { quoted: msg });
        }

        const sizeMB = buffer.length / (1024 * 1024);
        if (sizeMB > MAX_SIZE_MB) {
            return sock.sendMessage(chatId, {
                text: `╭─⌈ ❌ *TOO LARGE* ⌋\n├─⊷ ${sizeMB.toFixed(1)}MB (max ${MAX_SIZE_MB}MB)\n╰⊷ ${footer}`
            }, { quoted: msg });
        }

        const caption = `*Retrieved by ${getBotName()}* ❄️`;

        try {
            if (media.type === 'imageMessage') {
                await sock.sendMessage(chatId, { image: buffer, caption }, { quoted: msg });
            } else if (media.type === 'videoMessage') {
                await sock.sendMessage(chatId, {
                    video: buffer,
                    caption,
                    mimetype: mimetype || 'video/mp4',
                    seconds: node.seconds || undefined
                }, { quoted: msg });
            } else if (media.type === 'audioMessage') {
                await sock.sendMessage(chatId, {
                    audio: buffer,
                    mimetype: mimetype || 'audio/ogg; codecs=opus',
                    ptt: node.ptt === true
                }, { quoted: msg });
            } else if (media.type === 'stickerMessage') {
                await sock.sendMessage(chatId, { sticker: buffer }, { quoted: msg });
            } else {
                await sock.sendMessage(chatId, {
                    document: buffer,
                    mimetype: mimetype || 'application/octet-stream',
                    fileName,
                    caption
                }, { quoted: msg });
            }
        } catch (error) {
            console.error('[VV] Send failed:', error?.message || error);
            await sock.sendMessage(chatId, {
                text: `╭─⌈ ❌ *SEND FAILED* ⌋\n├─⊷ ${String(error?.message || error).slice(0, 120)}\n╰⊷ ${footer}`
            }, { quoted: msg });
        }
    }
};
