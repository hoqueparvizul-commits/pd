// PD v4 preview — symbol-first, auto-preview on paste, official previews
// + real direct-file download,
// share-target intake and batch queue.
// No scraping, no third-party downloader APIs, no login, no API keys.

const PLATFORM_NOTES = {
  YouTube:
    'YouTube does not allow other apps to download its videos, so only the preview plays here. For offline viewing, use the official Download option in the YouTube app with your account. If it is your own video, paste its direct MP4/WebM file link here and it will save from this app.',
  Pinterest:
    'The Pin video previews here, but Pinterest does not allow other apps to download the Pin file. If the creator enabled downloads, that option appears inside Pinterest. If it is your own video, paste a direct MP4/WebM link and it will save from this app.',
  Instagram:
    'The Instagram reel or post previews here, but Instagram does not allow other apps to download its file. If it is your own video, paste a direct MP4/WebM link and it will save from this app.',
  Facebook:
    'The Facebook video previews here (public videos only), but Facebook does not allow other apps to download its file. If it is your own video, paste a direct MP4/WebM link and it will save from this app.',
  'X / Twitter':
    'The X post previews here, but X does not allow other apps to download the post video file. If it is your own video, paste a direct MP4/WebM link and it will save from this app.',
};

export function classify(raw) {
  let u;
  try {
    u = new URL(String(raw).trim());
  } catch {
    throw Error('Paste the complete video link, starting with https://.');
  }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) {
    throw Error('Use a regular https:// link without a password or port.');
  }
  const h = u.hostname.toLowerCase().replace(/^www\./, '');
  const path = u.pathname;

  // YouTube
  if (h === 'youtu.be' || h === 'youtube.com' || h === 'm.youtube.com' || h === 'youtube-nocookie.com') {
    let id = null;
    if (h === 'youtu.be') id = path.match(/^\/([A-Za-z0-9_-]{11})\/?$/)?.[1];
    else if (path === '/watch') id = (u.searchParams.get('v') || '').match(/^[A-Za-z0-9_-]{11}$/)?.[0];
    else id = path.match(/^\/(?:shorts|live|embed)\/([A-Za-z0-9_-]{11})\/?$/)?.[1];
    if (id) {
      return {
        kind: 'embed', platform: 'YouTube', id, url: u.href,
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
        embedClass: 'ratio-16x9',
      };
    }
    throw Error('This YouTube link does not point to a single video. Open the video and copy its link.');
  }

  // Pinterest
  const pinHosts = ['pinterest.com', 'in.pinterest.com', 'uk.pinterest.com', 'pinterest.co.uk'];
  if (h === 'pin.it') {
    if (/^\/[A-Za-z0-9_-]+\/?$/.test(path)) {
      return { kind: 'shortlink', platform: 'Pinterest', url: u.href };
    }
    throw Error('This Pinterest short link does not look valid.');
  }
  if (pinHosts.includes(h)) {
    const id = path.match(/^\/pin\/(\d+)\/?$/)?.[1];
    if (id) {
      return {
        kind: 'embed', platform: 'Pinterest', id, url: `https://www.pinterest.com/pin/${id}/`,
        embedUrl: `https://assets.pinterest.com/ext/embed.html?id=${id}`,
        embedClass: 'tall',
      };
    }
    throw Error('Open the Pin on Pinterest and copy that Pin link (pinterest.com/pin/…).');
  }

  // Instagram
  if (h === 'instagram.com' || h === 'm.instagram.com') {
    const m = path.match(/^\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)\/?$/);
    if (m) {
      const type = m[1] === 'reels' ? 'reel' : m[1];
      return {
        kind: 'embed', platform: 'Instagram', id: m[2], url: u.href,
        embedUrl: `https://www.instagram.com/${type}/${m[2]}/embed/`,
        embedClass: 'tall',
      };
    }
    throw Error('Open the reel or post on Instagram and copy its link.');
  }

  // Facebook
  if (['facebook.com', 'm.facebook.com', 'fb.watch'].includes(h)) {
    const ok = h === 'fb.watch'
      ? path.length > 1
      : /^\/(watch|reel|reels|videos|share|[^/]+\/videos)(\/|$)/.test(path) || path === '/watch';
    if (ok) {
      return {
        kind: 'embed', platform: 'Facebook', url: u.href,
        embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u.href)}&show_text=false`,
        embedClass: 'ratio-16x9',
      };
    }
    throw Error('Open the video on Facebook and copy its link.');
  }

  // X / Twitter
  if (['x.com', 'twitter.com', 'm.twitter.com', 'mobile.twitter.com'].includes(h)) {
    const id = path.match(/^\/[^/]+\/status(?:es)?\/(\d+)\/?$/)?.[1]
      || path.match(/^\/i\/status\/(\d+)\/?$/)?.[1];
    if (id) {
      return {
        kind: 'embed', platform: 'X / Twitter', id, url: u.href,
        embedUrl: `https://platform.twitter.com/embed/Tweet.html?id=${id}&theme=light`,
        embedClass: 'tall',
      };
    }
    throw Error('Open the X post containing the video, then copy that post link.');
  }

  // Direct authorized video file
  if (/\.(mp4|webm)$/i.test(path)) {
    if (/^(localhost|\d{1,3}(\.\d{1,3}){3}|\[)/.test(h) || h.endsWith('.local') || !h.includes('.')) {
      throw Error('This link does not point to a public video file.');
    }
    const ext = path.toLowerCase().endsWith('.webm') ? 'webm' : 'mp4';
    const name = decodeURIComponent(path.split('/').pop() || `pd-video.${ext}`);
    return { kind: 'video', platform: 'Direct file', url: u.href, ext, name };
  }

  throw Error('This link was not recognized. Paste a Pinterest, YouTube, Instagram, Facebook, X, or direct MP4/WebM link.');
}

export function formatBytes(n) {
  if (!n || !Number.isFinite(n)) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n >= 100 ? Math.round(n) : n.toFixed(1)} ${units[i]}`;
}

export function formatDuration(sec) {
  if (!sec || !Number.isFinite(sec)) return '';
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  const r = String(s % 60).padStart(2, '0');
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

export function qualityLabel(width, height) {
  if (!width || !height) return 'Original quality';
  const p = Math.min(width, height);
  // Label the actual smaller dimension (540 for 960×540), never a lower tier.
  const tag = p >= 2160 ? '4K' : p === 1080 ? '1080p Full HD'
    : p === 720 ? '720p HD' : `${p}p`;
  return `Original · ${tag} (${width}×${height})`;
}

/* ---------------- Share intake and batch (pure, testable) ---------------- */

export function extractFirstUrl(text) {
  const m = String(text || '').match(/https:\/\/[^\s<>"']+/i);
  if (!m) return null;
  // Shared text often wraps the link in punctuation: "(https://…)", "see https://…."
  return m[0].replace(/[)\]}>,.;!?]+$/, '');
}

export function sharedLinkFromParams(params) {
  const get = (k) => (typeof params?.get === 'function' ? params.get(k) : params?.[k]) || '';
  // Android share targets put the link in url, text, or sometimes title.
  for (const key of ['url', 'text', 'title']) {
    const found = extractFirstUrl(get(key));
    if (found) return found;
  }
  return null;
}

export const BATCH_LIMIT = 20;

export function parseBatch(text, limit = BATCH_LIMIT) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const items = lines.slice(0, limit).map((raw) => {
    const input = extractFirstUrl(raw) || raw;
    try {
      const classified = classify(input);
      return { input, ok: true, kind: classified.kind, platform: classified.platform, classified, error: '' };
    } catch (err) {
      return { input, ok: false, kind: 'invalid', platform: 'Invalid', classified: null, error: err.message };
    }
  });
  return { items, total: lines.length, truncated: Math.max(0, lines.length - limit), limit };
}

export function createDownloadQueue(items) {
  const entries = items
    .filter((item) => item.ok && item.kind === 'video')
    .map((item) => ({ item, state: 'waiting', detail: 'Waiting' }));
  let cancelled = false;
  return {
    entries,
    get cancelled() { return cancelled; },
    cancel() {
      cancelled = true;
      for (const e of entries) {
        if (e.state === 'waiting') { e.state = 'cancelled'; e.detail = 'Cancelled'; }
      }
    },
    summary() {
      const count = (s) => entries.filter((e) => e.state === s).length;
      return {
        total: entries.length,
        done: count('done'),
        failed: count('failed'),
        cancelled: count('cancelled'),
        remaining: count('waiting') + count('downloading'),
      };
    },
  };
}

const MAX_BYTES = 150 * 1024 * 1024;

export async function fetchVideoFile(source, { signal, onProgress, fetcher = fetch } = {}) {
  let r;
  try {
    r = await fetcher(source.url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  } catch {
    throw Error('The file server did not give the video to the browser. The preview may play, but direct saving from here is not possible.');
  }
  if (!r.ok) throw Error(`The video server did not return the file (error ${r.status}). Please check the link again.`);
  const type = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!['video/mp4', 'video/webm', 'application/octet-stream', ''].includes(type)) {
    throw Error('This link is not a video file — it looks like a web page.');
  }
  const total = Number(r.headers.get('content-length') || 0);
  if (total > MAX_BYTES) throw Error(`The video is too large (${formatBytes(total)}). The browser can save up to 150 MB.`);
  const reader = r.body?.getReader();
  if (!reader) throw Error('The video file was not found. Please try again.');
  let size = 0;
  const chunks = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) { await reader.cancel(); throw Error('The video is larger than 150 MB and cannot be saved in the browser.'); }
      chunks.push(value);
      onProgress?.(size, total);
    }
  } finally {
    reader.releaseLock();
  }
  if (!size) throw Error('The video file is empty. Please check the link.');
  return new Blob(chunks, { type: source.ext === 'mp4' ? 'video/mp4' : 'video/webm' });
}

/* ---------------- UI (browser only) ---------------- */
if (typeof document !== 'undefined') {
  const $ = (id) => document.getElementById(id);
  const input = $('url'), detect = $('detect'), result = $('result'), box = $('embed-box');
  const badge = $('badge'), meta = $('meta'), infoBtn = $('info-btn');
  const downloadBtn = $('download'), shareBtn = $('share'), honest = $('honest');
  const status = $('status'), openOriginal = $('open-original');
  const progress = $('progress'), progressBar = $('progress-bar');
  const RECENT_KEY = 'pd-recent-v2';
  let current = null, blob = null, blobUrl = null, controller = null, sequence = 0;
  let batchItems = [], batchQueue = null, batchController = null, batchRunning = false;

  function setStatus(text, cls = '') { status.textContent = text; status.className = `status ${cls}`; }

  function resetResult() {
    sequence++;
    controller?.abort(); controller = null;
    current = null; blob = null;
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = null;
    box.innerHTML = ''; box.className = 'embed-box';
    meta.hidden = true; meta.innerHTML = '';
    downloadBtn.hidden = true; downloadBtn.classList.remove('ready');
    shareBtn.hidden = true;
    infoBtn.hidden = true; infoBtn.setAttribute('aria-expanded', 'false');
    honest.hidden = true; honest.innerHTML = '';
    openOriginal.hidden = true;
    progress.hidden = true; progressBar.style.width = '0';
    setStatus('');
    result.hidden = true;
  }

  function highlightPlatform(platform) {
    document.querySelectorAll('.platform').forEach((b) => {
      b.classList.toggle('active', b.dataset.platform === platform);
    });
  }

  function setResultHead(c) {
    badge.textContent = c.platform;
    const src = document.querySelector(`.platform[data-platform="${c.platform}"] svg`);
    $('result-icon').innerHTML = src ? src.outerHTML : '';
    const icon = $('result-icon').querySelector('svg');
    if (icon) { icon.setAttribute('width', '26'); icon.setAttribute('height', '26'); }
    highlightPlatform(c.platform);
  }

  function showDetect() {
    $('clear').hidden = !input.value;
    const v = input.value.trim();
    if (!v) { detect.textContent = ''; detect.className = 'detect'; highlightPlatform(null); return null; }
    try {
      const c = classify(extractFirstUrl(v) || v);
      detect.textContent = c.kind === 'video' ? '✓ MP4 / WebM' : `✓ ${c.platform}`;
      detect.className = 'detect';
      highlightPlatform(c.platform);
      return c;
    } catch {
      detect.textContent = '✕ Link not recognized';
      detect.className = 'detect bad';
      highlightPlatform(null);
      return null;
    }
  }

  function loadRecent() {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch { return []; }
  }
  function saveRecent(entry) {
    const list = [entry, ...loadRecent().filter((e) => e.url !== entry.url)].slice(0, 8);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch { /* private mode */ }
    renderRecent();
  }
  let recentOpen = false;
  function renderRecent() {
    const list = loadRecent();
    $('recent').hidden = !(recentOpen && list.length);
    $('recent-list').innerHTML = '';
    for (const e of list) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      const plat = document.createElement('span'); plat.className = 'plat'; plat.textContent = e.platform;
      const url = document.createElement('span'); url.className = 'url'; url.textContent = e.url;
      b.append(plat, url);
      b.addEventListener('click', () => loadLink(e.url));
      li.append(b);
      $('recent-list').append(li);
    }
  }

  function showEmbed(c) {
    setResultHead(c);
    box.className = `embed-box ${c.embedClass}`;
    const iframe = document.createElement('iframe');
    iframe.src = c.embedUrl;
    iframe.title = `${c.platform} video preview`;
    iframe.loading = 'lazy';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    let loaded = false;
    iframe.addEventListener('load', () => { loaded = true; });
    box.append(iframe);
    const seq = sequence;
    setTimeout(() => {
      if (seq === sequence && !loaded) {
        setStatus('The preview is not loading. The post may be private or deleted, or the platform may have disabled embedding for it.', 'err');
      }
    }, 12000);
    honest.innerHTML = '';
    const b = document.createElement('b'); b.textContent = 'About downloading';
    honest.append(b, document.createTextNode(PLATFORM_NOTES[c.platform] || ''));
    honest.hidden = true;
    infoBtn.hidden = false;
    openOriginal.href = c.url;
    openOriginal.hidden = false;
    $('download-label').textContent = 'Download';
    downloadBtn.hidden = false;
    downloadBtn.classList.add('ready');
    result.hidden = false;
  }

  function showShortlink(c) {
    setResultHead(c);
    box.className = 'embed-box';
    box.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'shortlink';
    wrap.innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#e60023" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 0 0-7.1-7.1L11 5.9"/><path d="M14 10a5 5 0 0 0-7.1 0L4.5 12.4a5 5 0 0 0 7.1 7.1L13 18.1"/></svg>';
    const line = document.createElement('span');
    line.textContent = 'Short link — paste the full Pin link';
    wrap.append(line);
    box.append(wrap);
    honest.innerHTML = '';
    const b = document.createElement('b'); b.textContent = 'About this link';
    honest.append(b, document.createTextNode(
      'A pin.it short link hides the Pin ID, so the preview cannot open here. ' +
      'Open the Pin on Pinterest, copy the full pinterest.com/pin/… link, and paste it here — the preview will play in this app.'));
    honest.hidden = true;
    infoBtn.hidden = false;
    openOriginal.href = c.url;
    openOriginal.hidden = false;
    $('download-label').textContent = 'Download';
    downloadBtn.hidden = false;
    downloadBtn.classList.add('ready');
    result.hidden = false;
  }

  function showDirect(c) {
    setResultHead(c);
    box.className = 'embed-box';
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.src = c.url;
    box.append(video);
    downloadBtn.hidden = false;
    downloadBtn.classList.add('ready');
    $('download-label').textContent = 'Download';
    const qualityChip = document.createElement('li');
    qualityChip.className = 'quality-chip';
    qualityChip.textContent = 'Original';
    const sizeChip = document.createElement('li');
    sizeChip.hidden = true;
    meta.append(qualityChip, sizeChip);
    meta.hidden = false;
    video.addEventListener('loadedmetadata', () => {
      qualityChip.textContent = qualityLabel(video.videoWidth, video.videoHeight)
        .replace(/^Original · /, '').replace(/ \(\d+×\d+\)$/, '');
      const items = [];
      if (video.videoWidth) items.push(`${video.videoWidth}×${video.videoHeight}`);
      if (video.duration) items.push(formatDuration(video.duration));
      for (const t of items) { const li = document.createElement('li'); li.textContent = t; meta.append(li); }
      meta.hidden = false;
    });
    video.addEventListener('error', () => {
      setStatus('The preview is not playing — the file format or server may be blocking it. Try downloading instead.', 'err');
    });
    // Size check in background (only works if the server allows it).
    fetch(c.url, { method: 'HEAD', credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then((r) => {
        const len = Number(r.headers.get('content-length') || 0);
        if (len) { sizeChip.textContent = formatBytes(len); sizeChip.hidden = false; }
      })
      .catch(() => { /* size unknown until download */ });
    result.hidden = false;
  }

  async function getBlob() {
    if (blob) return blob;
    const seq = sequence;
    controller = new AbortController();
    const timer = setTimeout(() => controller?.abort(), 180000);
    progress.hidden = false;
    try {
      const b = await fetchVideoFile(current, {
        signal: controller.signal,
        onProgress: (done, total) => {
          progressBar.style.width = total ? `${Math.round((done / total) * 100)}%` : '40%';
          setStatus(total
            ? `Downloading… ${formatBytes(done)} / ${formatBytes(total)}`
            : `Downloading… ${formatBytes(done)}`);
        },
      });
      if (seq !== sequence) throw Error('The link changed. Please try again.');
      blob = b;
      progressBar.style.width = '100%';
      return b;
    } finally {
      clearTimeout(timer);
      progress.hidden = true;
    }
  }

  downloadBtn.addEventListener('click', async () => {
    if (!current) return;
    if (current.kind !== 'video') {
      honest.hidden = false;
      infoBtn.setAttribute('aria-expanded', 'true');
      setStatus(`Opening ${current.platform} official download options…`);
      window.open(current.url, '_blank', 'noopener,noreferrer');
      return;
    }
    downloadBtn.disabled = true;
    try {
      const b = await getBlob();
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      blobUrl = URL.createObjectURL(b);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = current.name || `pd-video.${current.ext}`;
      document.body.append(a);
      a.click();
      a.remove();
      setStatus(`Done ✓ ${formatBytes(b.size)} saved`, 'ok');
      const file = new File([b], current.name || `pd-video.${current.ext}`, { type: b.type });
      shareBtn.hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
    } catch (err) {
      setStatus(err.message || 'The download did not finish. Please try again.', 'err');
    } finally {
      downloadBtn.disabled = false;
    }
  });

  infoBtn.addEventListener('click', () => {
    honest.hidden = !honest.hidden;
    infoBtn.setAttribute('aria-expanded', String(!honest.hidden));
  });

  shareBtn.addEventListener('click', async () => {
    if (!blob || !current) return;
    try {
      await navigator.share({
        files: [new File([blob], current.name || `pd-video.${current.ext}`, { type: blob.type })],
      });
    } catch { /* user cancelled */ }
  });

  function loadLink(raw) {
    const value = extractFirstUrl(raw) || String(raw || '').trim();
    input.value = value;
    showDetect();
    resetResult();
    let c;
    try {
      c = classify(value);
    } catch (err) {
      detect.textContent = err.message;
      detect.className = 'detect bad';
      input.focus();
      return false;
    }
    current = c;
    saveRecent({ platform: c.platform, url: value });
    if (c.kind === 'embed') showEmbed(c);
    else if (c.kind === 'shortlink') showShortlink(c);
    else showDirect(c);
    result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return true;
  }

  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    loadLink(input.value);
  });

  /* ---------------- Batch links ---------------- */
  const batchCard = $('batch-card'), batchText = $('batch-text'), batchList = $('batch-list');
  const batchMessage = $('batch-message'), batchSummary = $('batch-summary');
  const downloadAllBtn = $('download-all'), cancelQueueBtn = $('cancel-queue');

  $('batch-toggle').addEventListener('click', () => {
    batchCard.hidden = !batchCard.hidden;
    $('batch-toggle').setAttribute('aria-expanded', String(!batchCard.hidden));
    if (!batchCard.hidden) batchText.focus();
  });

  function batchRowStatus(item) {
    if (!item.ok) return item.error;
    if (item.kind === 'video') return 'Ready to download';
    if (item.kind === 'shortlink') return 'Full Pin link needed';
    return 'Preview only';
  }

  function batchStateIcon(item) {
    if (!item.ok) return ['✕', 'invalid'];
    switch (item.queueState) {
      case 'done': return ['✓', 'done'];
      case 'failed': return ['!', 'failed'];
      case 'cancelled': return ['✕', 'invalid'];
      case 'downloading': return ['↓', ''];
      case 'waiting': return ['…', ''];
      default: return item.kind === 'video' ? ['↓', ''] : ['▶', 'preview'];
    }
  }

  function renderBatch() {
    batchList.innerHTML = '';
    batchItems.forEach((item, index) => {
      const li = document.createElement('li');
      li.className = 'batch-row';
      li.dataset.index = String(index);
      const top = document.createElement('div');
      top.className = 'batch-top';
      const [glyph, glyphClass] = batchStateIcon(item);
      const chip = document.createElement('span');
      chip.className = `state-ic ${glyphClass}`;
      chip.textContent = glyph;
      chip.setAttribute('aria-hidden', 'true');
      const url = document.createElement('span');
      url.className = 'url';
      url.textContent = item.input;
      url.title = item.ok ? item.platform : 'Invalid link';
      top.append(chip, url);
      const rowStatus = document.createElement('p');
      rowStatus.className = 'batch-status';
      rowStatus.textContent = item.queueDetail || batchRowStatus(item);
      const bar = document.createElement('div');
      bar.className = 'progress batch-progress';
      bar.hidden = item.queueState !== 'downloading';
      const fill = document.createElement('i');
      fill.style.width = `${item.queuePercent || 0}%`;
      bar.append(fill);
      li.append(top, rowStatus, bar);
      if (item.ok) {
        const preview = document.createElement('button');
        preview.type = 'button';
        preview.className = 'batch-preview';
        preview.setAttribute('aria-label', `Preview ${item.platform} link`);
        preview.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
        preview.addEventListener('click', () => {
          loadLink(item.input);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        li.append(preview);
      }
      batchList.append(li);
    });
    const direct = batchItems.filter((i) => i.ok && i.kind === 'video').length;
    downloadAllBtn.hidden = direct === 0;
    downloadAllBtn.disabled = batchRunning;
    $('download-all-label').textContent = direct
      ? `Download all (${direct})` : 'Download all';
    cancelQueueBtn.hidden = !batchRunning;
    if (batchQueue) {
      const s = batchQueue.summary();
      batchSummary.textContent = s.total
        ? `✓ ${s.done} · ✕ ${s.failed + s.cancelled} · … ${s.remaining} / ${s.total}`
        : '';
    } else {
      batchSummary.textContent = batchItems.length
        ? `✓ ${batchItems.length} checked · ↓ ${direct}`
        : '';
    }
  }

  $('check-batch').addEventListener('click', () => {
    if (batchRunning) return;
    const parsed = parseBatch(batchText.value);
    batchItems = parsed.items;
    batchQueue = null;
    if (!parsed.total) {
      batchMessage.textContent = 'Paste at least one link, one per line.';
    } else if (parsed.truncated) {
      batchMessage.textContent = `Only the first ${parsed.limit} links were checked. ${parsed.truncated} extra link${parsed.truncated === 1 ? ' was' : 's were'} left out — the batch limit is ${parsed.limit}.`;
    } else {
      batchMessage.textContent = '';
    }
    renderBatch();
  });

  cancelQueueBtn.addEventListener('click', () => {
    batchQueue?.cancel();
    batchController?.abort();
    for (const item of batchItems) {
      if (item.queueState === 'waiting') {
        item.queueState = 'cancelled';
        item.queueDetail = 'Cancelled';
      }
    }
    renderBatch();
  });

  downloadAllBtn.addEventListener('click', async () => {
    if (batchRunning) return;
    batchQueue = createDownloadQueue(batchItems);
    if (!batchQueue.entries.length) return;
    batchRunning = true;
    for (const item of batchItems) {
      if (item.ok && item.kind === 'video') {
        item.queueState = 'waiting';
        item.queueDetail = 'Waiting';
        item.queuePercent = 0;
      }
    }
    renderBatch();
    for (const entry of batchQueue.entries) {
      const item = entry.item;
      if (batchQueue.cancelled) {
        entry.state = 'cancelled'; entry.detail = 'Cancelled';
        item.queueState = 'cancelled'; item.queueDetail = 'Cancelled';
        renderBatch();
        continue;
      }
      entry.state = 'downloading'; entry.detail = 'Downloading…';
      item.queueState = 'downloading'; item.queueDetail = 'Downloading…'; item.queuePercent = 0;
      renderBatch();
      batchController = new AbortController();
      const timer = setTimeout(() => batchController?.abort(), 180000);
      try {
        const b = await fetchVideoFile(item.classified, {
          signal: batchController.signal,
          onProgress: (done, total) => {
            item.queuePercent = total ? Math.round((done / total) * 100) : 40;
            item.queueDetail = total
              ? `Downloading… ${formatBytes(done)} / ${formatBytes(total)}`
              : `Downloading… ${formatBytes(done)}`;
            entry.detail = item.queueDetail;
            renderBatch();
          },
        });
        const objectUrl = URL.createObjectURL(b);
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = item.classified.name || `pd-video.${item.classified.ext}`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
        entry.state = 'done'; entry.detail = `Done ✓ Saved ${formatBytes(b.size)}`;
        item.queueState = 'done'; item.queueDetail = entry.detail; item.queuePercent = 100;
      } catch (err) {
        const wasCancelled = batchQueue.cancelled;
        entry.state = wasCancelled ? 'cancelled' : 'failed';
        entry.detail = wasCancelled ? 'Cancelled' : `Failed — ${err.message}`;
        item.queueState = entry.state; item.queueDetail = entry.detail;
      } finally {
        clearTimeout(timer);
        batchController = null;
        renderBatch();
      }
      // Give the browser a moment to start each save before the next file.
      await new Promise((r) => setTimeout(r, 450));
    }
    batchRunning = false;
    renderBatch();
  });

  // Auto-preview: a valid pasted/typed link loads by itself, no button tap.
  let autoTimer = null, lastAutoValue = '';
  function maybeAutoLoad() {
    const c = showDetect();
    if (!c) return;
    const value = extractFirstUrl(input.value) || input.value.trim();
    if (value === lastAutoValue) return;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => { lastAutoValue = value; loadLink(value); }, 450);
  }
  input.addEventListener('input', maybeAutoLoad);
  input.addEventListener('paste', () => setTimeout(maybeAutoLoad, 0));
  $('clear').addEventListener('click', () => {
    input.value = ''; lastAutoValue = ''; clearTimeout(autoTimer);
    resetResult(); showDetect(); input.focus();
  });
  $('paste').addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) { lastAutoValue = ''; loadLink(text); }
      else input.focus();
    } catch {
      input.focus();
      detect.textContent = 'Touch and hold the box, then tap Paste';
      detect.className = 'detect bad';
    }
  });
  document.querySelectorAll('.platform').forEach((b) => {
    b.addEventListener('click', () => {
      highlightPlatform(b.dataset.platform);
      detect.textContent = `${b.dataset.platform} — paste link`;
      detect.className = 'detect';
      input.focus();
    });
  });
  $('recent-toggle').addEventListener('click', () => {
    recentOpen = !recentOpen;
    $('recent-toggle').setAttribute('aria-expanded', String(recentOpen));
    renderRecent();
    if (recentOpen && $('recent').hidden) {
      detect.textContent = 'No recent links yet';
      detect.className = 'detect';
    }
  });
  $('how-toggle').addEventListener('click', () => {
    const how = $('how');
    how.hidden = !how.hidden;
    $('how-toggle').setAttribute('aria-expanded', String(!how.hidden));
  });
  $('clear-history').addEventListener('click', () => {
    try { localStorage.removeItem(RECENT_KEY); } catch { /* ignore */ }
    renderRecent();
  });

  renderRecent();

  // Share target (Android/Chrome): ?title=&text=&url= from the system share sheet.
  // Deep link: #link=<encoded url> fills and previews.
  const sharedLink = sharedLinkFromParams(new URLSearchParams(location.search));
  const hashLink = new URLSearchParams(location.hash.slice(1)).get('link');
  const incomingLink = sharedLink || hashLink;
  if (incomingLink) {
    if (sharedLink) {
      // Clean the share parameters so a refresh does not re-open the same link.
      history.replaceState(null, '', location.pathname + location.hash);
    }
    loadLink(incomingLink);
  }

  // PWA install
  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    $('install').hidden = false;
  });
  $('install').addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    $('install').hidden = true;
  });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* preview without SW is fine */ });
  }
}
