import axios from 'axios';
import { keithAudio } from './keithApi.js';
import { xwolfDownloadAudio } from './xwolfApi.js';
import { downloadYouTubeAudio } from './ytProvider.js';
import { sigLog } from './sigLog.js';

const DL_TIMEOUT = 180000;

// ── Validate a downloaded buffer is real audio ───────────────────────────────
function validateBuffer(buf, minBytes = 50000) {
    if (!buf || buf.length < minBytes) throw new Error(`file too small (${buf?.length ?? 0} bytes)`);
    const hdr = buf.slice(0, 60).toString('utf8').toLowerCase();
    if (hdr.includes('<!doctype') || hdr.includes('<html') || hdr.includes('bad gateway')) {
        throw new Error('server returned HTML instead of audio');
    }
    return buf;
}

// ── Generic buffer downloader ─────────────────────────────────────────────────
async function downloadBuffer(url) {
    const res = await axios({
        url, method: 'GET', responseType: 'arraybuffer',
        timeout: DL_TIMEOUT, maxRedirects: 10,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
        validateStatus: s => s >= 200 && s < 400
    });
    return validateBuffer(Buffer.from(res.data));
}

// ── Source 1: gendownload (no key needed, verified working) ─────────────────
async function fromYtProvider(ytUrl) {
    const r = await downloadYouTubeAudio(ytUrl);
    if (!r?.buf) throw new Error('ytProvider returned null');
    return validateBuffer(r.buf);
}

// ── Source 2: xwolf (iterates all audio endpoints internally) ───────────────
async function fromXwolf(ytUrl) {
    const buf = await xwolfDownloadAudio(ytUrl);
    if (!buf) throw new Error('xwolf returned null');
    return validateBuffer(buf);
}

// ── Source 1: Keith dlmp3 ─────────────────────────────────────────────────────
async function fromKeith(ytUrl) {
    const buf = await keithAudio(ytUrl);
    if (!buf) throw new Error('Keith returned null');
    return buf;
}

// ── Source 2: GiftedTech ytmp3v2 (has thumbnail + metadata) ──────────────────

// ── Source 3: GiftedTech ytmp3 ────────────────────────────────────────────────

// ── Source 4: XCasper yt-audio (320kbps) ─────────────────────────────────────

// ── Main export: 4-source fallback chain ─────────────────────────────────────
export async function downloadAudioWithFallback(ytUrl) {
    // Dead providers (giftedtech .co.ke, xcasper.space) were removed on purpose.
    const sources = [
        { name: 'gendownload',     fn: () => fromYtProvider(ytUrl) },
        { name: 'xwolf',           fn: () => fromXwolf(ytUrl)      },
        { name: 'Keith dlmp3',     fn: () => fromKeith(ytUrl)      },
    ];

    for (const { name, fn } of sources) {
        try {
            sigLog('🔁', 'audioDownloader', `Trying ${name}…`);
            const buf = await fn();
            sigLog('✅', 'audioDownloader', `${name} succeeded`, {
                Size: `${(buf.length / 1024 / 1024).toFixed(1)}MB`,
            });
            return buf;
        } catch (e) {
            sigLog('⚠️', 'audioDownloader', `${name} failed`, { Error: e.message }, 'yellow');
        }
    }

    sigLog('❌', 'audioDownloader', 'All sources exhausted', null, 'red');
    return null;
}
