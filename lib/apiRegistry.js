import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OVERRIDES_FILE = join(__dirname, '..', 'data', 'api_overrides.json');

// paramStyle controls how the full URL is assembled:
//   'gifted'  → <base>/<endpoint>?apikey=gifted&url=<encoded_param>   (giftedtech multi-endpoint)
//   'yturl'   → <base>?url=<encoded_param>                            (url-based, e.g. apiskeith download)
//   'keyword' → <base>?q=<encoded_param>                              (keyword/search query)
//   'raw'     → URL used exactly as stored, no params injected

export const API_REGISTRY = {
    // New keyless provider (verified 2026-12-09): freeapi.pro
    ytmp3:        { label: 'YouTube MP3',           category: 'downloaders', paramStyle: 'yturl', testQuery: 'https://youtu.be/dQw4w9WgXcQ', url: 'https://freeapi.pro/api/alldl' },
    ytmp4:        { label: 'YouTube MP4',           category: 'downloaders', paramStyle: 'yturl', testQuery: 'https://youtu.be/dQw4w9WgXcQ', url: 'https://freeapi.pro/api/alldl' },
    yta3:         { label: 'YouTube Audio 3',       category: 'downloaders', paramStyle: 'yturl', testQuery: 'https://youtu.be/dQw4w9WgXcQ', url: 'https://freeapi.pro/api/alldl' },
    dlmp3:        { label: 'Download MP3',          category: 'downloaders', paramStyle: 'yturl', testQuery: 'https://youtu.be/dQw4w9WgXcQ', url: 'https://freeapi.pro/api/alldl' },
    dlmp4:        { label: 'Download MP4',          category: 'downloaders', paramStyle: 'yturl', testQuery: 'https://youtu.be/dQw4w9WgXcQ', url: 'https://freeapi.pro/api/alldl' },
    mp4:          { label: 'MP4 Download',          category: 'downloaders', paramStyle: 'yturl', testQuery: 'https://youtu.be/dQw4w9WgXcQ', url: 'https://freeapi.pro/api/alldl' },
    song:         { label: 'Song Search & DL',      category: 'music',       paramStyle: 'yturl', testQuery: 'https://youtu.be/dQw4w9WgXcQ', url: 'https://freeapi.pro/api/alldl' },
    play:         { label: 'Play Music',            category: 'music',       paramStyle: 'yturl', testQuery: 'https://youtu.be/dQw4w9WgXcQ', url: 'https://freeapi.pro/api/alldl' },
    songdl:       { label: 'Song Download',         category: 'music',       paramStyle: 'yturl', testQuery: 'https://youtu.be/dQw4w9WgXcQ', url: 'https://freeapi.pro/api/alldl' },
    viddl:        { label: 'Video Download',        category: 'music',       paramStyle: 'yturl', testQuery: 'https://youtu.be/dQw4w9WgXcQ', url: 'https://freeapi.pro/api/alldl' },
    instagram:    { label: 'Instagram Download',    category: 'downloaders', paramStyle: 'yturl', testQuery: 'https://www.instagram.com/p/test/', url: 'https://freeapi.pro/api/alldl' },
    tiktok:       { label: 'TikTok Download',       category: 'downloaders', paramStyle: 'yturl', testQuery: 'https://www.tiktok.com/@tiktok/video/1', url: 'https://freeapi.pro/api/alldl' },
    // Official public APIs, no key needed.
    // Still need a paid or keyed provider: spotify, mediafire, apk,
    // igstalk, tiktokstalk, twitterstalk, wachannel.
    gpt:          { label: 'ChatGPT',               category: 'ai',          paramStyle: 'xwolf',   testQuery: 'hello',                             url: 'https://apis.xwolf.space/api/ai/gpt',      fallbackUrl: 'https://apis-e3qq.onrender.com/api/ai/gpt' },
    gemini:       { label: 'Gemini AI',             category: 'ai',          paramStyle: 'xwolf',   testQuery: 'hello',                             url: 'https://apis.xwolf.space/api/ai/gemini',   fallbackUrl: 'https://apis-e3qq.onrender.com/api/ai/gemini' },
    claude:       { label: 'Claude AI',             category: 'ai',          paramStyle: 'xwolf',   testQuery: 'hello',                             url: 'https://apis.xwolf.space/api/ai/claude',   fallbackUrl: 'https://apis-e3qq.onrender.com/api/ai/claude' },
    deepseek:     { label: 'DeepSeek AI',           category: 'ai',          paramStyle: 'xwolf',   testQuery: 'hello',                             url: 'https://apis.xwolf.space/api/ai/deepseek', fallbackUrl: 'https://apis-e3qq.onrender.com/api/ai/deepseek' },
    mistral:      { label: 'Mistral AI',            category: 'ai',          paramStyle: 'xwolf',   testQuery: 'hello',                             url: 'https://apis.xwolf.space/api/ai/mistral',  fallbackUrl: 'https://apis-e3qq.onrender.com/api/ai/mistral' },
    groq:         { label: 'Groq AI',               category: 'ai',          paramStyle: 'xwolf',   testQuery: 'hello',                             url: 'https://apis.xwolf.space/api/ai/groq',     fallbackUrl: 'https://apis-e3qq.onrender.com/api/ai/groq' },
    grok:         { label: 'Grok AI',               category: 'ai',          paramStyle: 'keyword', testQuery: 'hello',                             url: 'https://apiskeith.vercel.app/ai/grok' },
    blackbox:     { label: 'BlackBox AI',           category: 'ai',          paramStyle: 'keyword', testQuery: 'hello',                             url: 'https://apiskeith.vercel.app/ai/blackbox' },
    copilot:      { label: 'Copilot AI',            category: 'ai',          paramStyle: 'keyword', testQuery: 'hello',                             url: 'https://iamtkm.vercel.app/ai/copilot' },
    flux:         { label: 'Flux Image AI',         category: 'ai',          paramStyle: 'keyword', testQuery: 'a sunset over mountains',            url: 'https://apiskeith.vercel.app/ai/flux' },
    metai:        { label: 'MetAI',                 category: 'ai',          paramStyle: 'keyword', testQuery: 'hello',                             url: 'https://apiskeith.vercel.app/ai/metai' },
    removebg:     { label: 'Remove Background',     category: 'tools',       paramStyle: 'yturl',   testQuery: 'https://example.com/photo.jpg',     url: 'https://apiskeith.vercel.app/ai/removebg' },
    shazam:       { label: 'Shazam Song ID',        category: 'tools',       paramStyle: 'yturl',   testQuery: 'https://example.com/audio.mp3',     url: 'https://api.ryzendesu.vip/api/ai/shazam' },
};

// ─── URL builder ────────────────────────────────────────────────────────────
// Assembles the full testable/callable URL from a base + param + style.
// Commands and fetchapi both call this for consistency.
export function buildApiUrl(cmdName, param) {
    const cmd      = cmdName.toLowerCase();
    const fullOvs  = globalThis._apiOverridesFull || loadOverrides();
    const override = fullOvs[cmd];
    const entry    = API_REGISTRY[cmd];
    if (!entry && !override) return null;

    const ovUrl = override ? (typeof override === 'string' ? override : override.url) : null;
    const base  = ovUrl || entry?.url || '';
    const style = (override && typeof override !== 'string' ? override.paramStyle : null)
                  || entry?.paramStyle || 'raw';
    const query = param || entry?.testQuery || '';

    return assembleUrl(base, style, query);
}

// Pure helper — no registry reads
export function assembleUrl(base, style, param) {
    if (!base) return null;
    const encoded = encodeURIComponent(param || '');
    switch (style) {
        case 'gifted':
            // giftedtech: base?apikey=gifted&url=<encoded>
            return `${base}?apikey=gifted&url=${encoded}`;
        case 'yturl':
            // url-param style: base?url=<encoded>
            return `${base}?url=${encoded}`;
        case 'keyword':
            // keyword/search: base?q=<encoded>
            return `${base}?q=${encoded}`;
        case 'path':
            // path style (GitHub, npm, ipwhois): base/<encoded>
            return `${base.replace(/\/$/, '')}/${encoded}`;
        case 'xwolf': {
            // xwolf API: base?q=<encoded>&key=<api_key>
            const _xkey = process.env.XWOLF_API_KEY || process.env.XWOLF_BOT_KEY || 'wxa_u_xwk7sch6xj';
            return `${base}?q=${encoded}&key=${_xkey}`;
        }
        case 'raw':
        default:
            return base;
    }
}

// Auto-detect paramStyle from a URL string
export function detectParamStyle(url) {
    if (!url) return 'raw';
    if (/apikey=gifted/i.test(url))                        return 'gifted';
    if (/[?&]url=/i.test(url))                             return 'yturl';
    if (/[?&]q=/i.test(url))                               return 'keyword';
    return 'raw';
}

export const PARAM_STYLE_LABELS = {
    gifted:  'gifted  → ?apikey=gifted&url=<encoded_url>',
    yturl:   'yturl   → ?url=<encoded_url>',
    keyword: 'keyword → ?q=<encoded_keyword>',
    path:    'path    → <base>/<encoded_keyword>',
    raw:     'raw     → URL used as-is (no params)',
};

// ─── Persistence ────────────────────────────────────────────────────────────
function loadOverrides() {
    try {
        if (existsSync(OVERRIDES_FILE)) {
            const raw = JSON.parse(readFileSync(OVERRIDES_FILE, 'utf8'));
            // Migrate old format (plain string) to new format ({ url, paramStyle })
            const migrated = {};
            for (const [k, v] of Object.entries(raw)) {
                if (typeof v === 'string') {
                    migrated[k] = { url: v, paramStyle: detectParamStyle(v) };
                } else {
                    migrated[k] = v;
                }
            }
            return migrated;
        }
    } catch {}
    return {};
}

function saveOverrides(overrides) {
    try {
        const dir = join(__dirname, '..', 'data');
        if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
        writeFileSync(OVERRIDES_FILE, JSON.stringify(overrides, null, 2));
        // Full format for the smart URL builder
        globalThis._apiOverridesFull = overrides;
        // Flat URL-string format for backward compat (commands read this directly)
        const flat = {};
        for (const [k, v] of Object.entries(overrides)) {
            flat[k] = typeof v === 'string' ? v : v.url;
        }
        globalThis._apiOverrides = flat;
        return true;
    } catch {
        return false;
    }
}

// ─── Public API ─────────────────────────────────────────────────────────────
export function getApiUrl(cmdName) {
    const cmd = cmdName.toLowerCase();
    const overrides = globalThis._apiOverrides || loadOverrides();
    const ov = overrides[cmd];
    if (ov) return (typeof ov === 'string') ? ov : ov.url;
    return API_REGISTRY[cmd]?.url || null;
}

export function getCommandInfo(cmdName) {
    const cmd   = cmdName.toLowerCase();
    const entry = API_REGISTRY[cmd];
    if (!entry) return null;
    const fullOvs = globalThis._apiOverridesFull || loadOverrides();
    const ov      = fullOvs[cmd] || null;
    const ovUrl   = ov ? (typeof ov === 'string' ? ov : ov.url) : null;
    const ovStyle = ov ? (typeof ov === 'string' ? detectParamStyle(ov) : ov.paramStyle) : null;
    return {
        cmd,
        label:        entry.label,
        category:     entry.category,
        defaultUrl:   entry.url,
        currentUrl:   ovUrl || entry.url,
        paramStyle:   ovStyle || entry.paramStyle || 'raw',
        testQuery:    entry.testQuery || '',
        isOverridden: !!ov,
    };
}

export function setCommandApi(cmdName, newUrl, paramStyle) {
    const cmd = cmdName.toLowerCase();
    if (!API_REGISTRY[cmd]) return false;
    const overrides = loadOverrides();
    const style = paramStyle || detectParamStyle(newUrl);
    overrides[cmd] = { url: newUrl, paramStyle: style };
    return saveOverrides(overrides);
}

export function resetCommandApi(cmdName) {
    const cmd = cmdName.toLowerCase();
    const overrides = loadOverrides();
    delete overrides[cmd];
    return saveOverrides(overrides);
}

export function getAllApiCommands() {
    return Object.entries(API_REGISTRY).map(([cmd, info]) => ({
        cmd,
        label:    info.label,
        category: info.category,
    }));
}

// Populate both globals on module load
(function _initApiOverrides() {
    const full = loadOverrides();
    globalThis._apiOverridesFull = full;
    const flat = {};
    for (const [k, v] of Object.entries(full)) {
        flat[k] = typeof v === 'string' ? v : v.url;
    }
    globalThis._apiOverrides = flat;
})();