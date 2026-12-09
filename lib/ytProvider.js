// YouTube download provider.
// Primary: gendownload.com — returns direct MP3 (320 kbps) and MP4 stream URLs.
// Fallback: freeapi.pro — returns direct video URLs when the primary fails.
// Both were tested live on 2026-12-09.

import axios from 'axios';

const EXTRACT_URL = 'https://gendownload.com/api/extract';
const FALLBACK_URL = 'https://freeapi.pro/api/alldl';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const YT_ID_RE = /(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/;

export function youTubeId(url) {
  const m = String(url || '').match(YT_ID_RE);
  return m ? m[1] : null;
}

function asYouTubeUrl(input) {
  if (/^https?:\/\//i.test(input)) return input;
  const id = String(input || '').match(/^[A-Za-z0-9_-]{11}$/);
  return id ? `https://www.youtube.com/watch?v=${input}` : null;
}

// Returns { title, thumbnail, formats: [{label,type,ext,filesize,url}] } or null.
export async function getYouTubeFormats(input) {
  const url = asYouTubeUrl(input);
  if (!url) return null;
  try {
    const res = await axios.post(EXTRACT_URL, { url }, {
      timeout: 30000,
      headers: { 'User-Agent': UA, 'Content-Type': 'application/json' },
    });
    const d = res.data;
    if (!d || !Array.isArray(d.formats) || !d.formats.length) return null;
    return {
      title: d.title || '',
      thumbnail: d.thumbnail || '',
      duration: d.duration || 0,
      author: d.author || '',
      formats: d.formats.filter(f => f && f.url),
    };
  } catch {
    return null;
  }
}

async function fetchMedia(url, timeout) {
  const res = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout,
    maxRedirects: 5,
    maxContentLength: 300 * 1024 * 1024,
    headers: { 'User-Agent': UA },
  });
  const buf = Buffer.from(res.data);
  if (!buf || buf.length < 20_000) return null;
  const head = buf.slice(0, 80).toString('utf8').toLowerCase();
  if (head.includes('<!doctype') || head.includes('<html')) return null;
  return buf;
}

// Downloads YouTube audio. Returns { buf, title, thumbnail, quality } or null.
export async function downloadYouTubeAudio(input, timeout = 180000) {
  const meta = await getYouTubeFormats(input);
  if (meta) {
    const audio = meta.formats
      .filter(f => f.type === 'audio')
      .sort((a, b) => (b.filesize || 0) - (a.filesize || 0))[0];
    if (audio?.url) {
      try {
        const buf = await fetchMedia(audio.url, timeout);
        if (buf) {
          buf._meta = { title: meta.title, thumbnail: meta.thumbnail, quality: audio.label || 'audio' };
          return { buf, title: meta.title, thumbnail: meta.thumbnail, quality: audio.label || 'audio' };
        }
      } catch {}
    }
  }
  return null;
}

// Downloads YouTube video (MP4). Prefers 480p, then 360p, then 720p.
export async function downloadYouTubeVideo(input, timeout = 240000) {
  const meta = await getYouTubeFormats(input);
  if (meta) {
    const videos = meta.formats.filter(f => f.type === 'video' && f.ext === 'mp4');
    videos.sort((a, b) => (b.filesize || 0) - (a.filesize || 0));
    const pick = videos.find(f => f.label === '480p')
      || videos.find(f => f.label === '360p')
      || videos.find(f => f.label === '720p')
      || videos[videos.length - 1];
    if (pick?.url) {
      try {
        const buf = await fetchMedia(pick.url, timeout);
        const sig = buf ? buf.slice(4, 8).toString('ascii') : '';
        if (buf && ['ftyp', 'free', 'moov', 'mdat', 'wide'].includes(sig)) {
          buf._meta = { title: meta.title, thumbnail: meta.thumbnail, quality: pick.label };
          return { buf, title: meta.title, thumbnail: meta.thumbnail, quality: pick.label };
        }
      } catch {}
    }
  }
  return null;
}

// Metadata-only fallback. Returns { title, videoUrl, thumbnail } or null.
export async function getYouTubeFallbackLink(input) {
  const url = asYouTubeUrl(input);
  if (!url) return null;
  try {
    const res = await axios.get(FALLBACK_URL, {
      params: { url },
      timeout: 30000,
      headers: { 'User-Agent': UA },
    });
    const d = res.data;
    const direct = d?.mediaInfo?.videoUrl || (Array.isArray(d?.links) ? d.links[0] : null);
    if (!direct) return null;
    return {
      title: d?.mediaInfo?.title || '',
      thumbnail: d?.mediaInfo?.thumbnail || '',
      videoUrl: direct,
    };
  } catch {
    return null;
  }
}
