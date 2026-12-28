// PD v2 preview — in-app official previews + real direct-file download.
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
  const tag = p >= 2160 ? '4K' : p >= 1440 ? '1440p' : p >= 1080 ? '1080p Full HD'
    : p >= 720 ? '720p HD' : p >= 480 ? '480p' : p >= 360 ? '360p' : `${p}p`;
  return `Original · ${tag} (${width}×${height})`;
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
  const badge = $('badge'), title = $('title'), meta = $('meta'), quality = $('quality');
  const downloadBtn = $('download'), shareBtn = $('share'), honest = $('honest');
  const status = $('status'), openOriginal = $('open-original');
  const progress = $('progress'), progressBar = $('progress-bar');
  const RECENT_KEY = 'pd-recent-v2';
  let current = null, blob = null, blobUrl = null, controller = null, sequence = 0;

  function setStatus(text, cls = '') { status.textContent = text; status.className = `status ${cls}`; }

  function resetResult() {
    sequence++;
    controller?.abort(); controller = null;
    current = null; blob = null;
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = null;
    box.innerHTML = ''; box.className = 'embed-box';
    meta.hidden = true; meta.innerHTML = '';
    quality.hidden = true;
    downloadBtn.hidden = true; shareBtn.hidden = true;
    honest.hidden = true; honest.innerHTML = '';
    openOriginal.hidden = true;
    progress.hidden = true; progressBar.style.width = '0';
    setStatus('');
    result.hidden = true;
  }

  function showDetect() {
    $('clear').hidden = !input.value;
    const v = input.value.trim();
    if (!v) { detect.textContent = ''; detect.className = 'detect'; return; }
    try {
      const c = classify(v);
      detect.textContent = c.kind === 'video'
        ? '✓ Direct video file recognized — it can download from here'
        : `✓ ${c.platform} link recognized`;
      detect.className = 'detect';
    } catch {
      detect.textContent = 'This link is not recognized yet — paste the complete link';
      detect.className = 'detect bad';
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
  function renderRecent() {
    const list = loadRecent();
    $('recent').hidden = list.length === 0;
    $('recent-list').innerHTML = '';
    for (const e of list) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      const plat = document.createElement('span'); plat.className = 'plat'; plat.textContent = e.platform;
      const url = document.createElement('span'); url.className = 'url'; url.textContent = e.url;
      b.append(plat, url);
      b.addEventListener('click', () => { input.value = e.url; showDetect(); $('form').requestSubmit(); });
      li.append(b);
      $('recent-list').append(li);
    }
  }

  function showEmbed(c) {
    badge.textContent = c.platform;
    title.textContent = 'Watch the video here';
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
    const b = document.createElement('b'); b.textContent = 'The truth about downloading';
    honest.append(b, document.createTextNode(PLATFORM_NOTES[c.platform] || ''));
    honest.hidden = false;
    openOriginal.href = c.url;
    openOriginal.hidden = false;
    result.hidden = false;
  }

  function showShortlink(c) {
    badge.textContent = c.platform;
    title.textContent = 'Short link';
    box.className = 'embed-box';
    box.innerHTML = '';
    honest.innerHTML = '';
    const b = document.createElement('b'); b.textContent = 'This short link cannot preview here';
    honest.append(b, document.createTextNode(
      'A pin.it short link hides the Pin ID, so the preview cannot open here. ' +
      'Open the Pin on Pinterest, copy the full pinterest.com/pin/… link, and paste it here — the preview will play in this app.'));
    honest.hidden = false;
    openOriginal.href = c.url;
    openOriginal.textContent = 'Open Pin on Pinterest ↗';
    openOriginal.hidden = false;
    result.hidden = false;
  }

  function showDirect(c) {
    badge.textContent = 'Direct file';
    title.textContent = 'Video found';
    box.className = 'embed-box';
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.src = c.url;
    box.append(video);
    quality.hidden = false;
    $('quality-name').textContent = 'Original quality';
    $('quality-detail').textContent = 'saved exactly as the original file';
    downloadBtn.hidden = false;
    $('download-label').textContent = 'Download — saves to your phone';
    video.addEventListener('loadedmetadata', () => {
      const items = [];
      if (video.videoWidth) items.push(`${video.videoWidth}×${video.videoHeight}`);
      if (video.duration) items.push(`⏱ ${formatDuration(video.duration)}`);
      items.push(c.ext.toUpperCase());
      meta.innerHTML = '';
      for (const t of items) { const li = document.createElement('li'); li.textContent = t; meta.append(li); }
      meta.hidden = items.length === 0;
      $('quality-name').textContent = qualityLabel(video.videoWidth, video.videoHeight);
    });
    video.addEventListener('error', () => {
      setStatus('The preview is not playing — the file format or server may be blocking it. Try downloading instead.', 'err');
    });
    // Size check in background (only works if the server allows it).
    fetch(c.url, { method: 'HEAD', credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then((r) => {
        const len = Number(r.headers.get('content-length') || 0);
        if (len) $('quality-detail').textContent = `about ${formatBytes(len)}`;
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
    if (!current || current.kind !== 'video') return;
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
      setStatus(`Done ✓ Saved a ${formatBytes(b.size)} file. Check Downloads or Gallery. On iPhone, look in the Files app, or use Share below to Save Video.`, 'ok');
      const file = new File([b], current.name || `pd-video.${current.ext}`, { type: b.type });
      shareBtn.hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
    } catch (err) {
      setStatus(err.message || 'The download did not finish. Please try again.', 'err');
    } finally {
      downloadBtn.disabled = false;
    }
  });

  shareBtn.addEventListener('click', async () => {
    if (!blob || !current) return;
    try {
      await navigator.share({
        files: [new File([blob], current.name || `pd-video.${current.ext}`, { type: blob.type })],
      });
    } catch { /* user cancelled */ }
  });

  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    resetResult();
    let c;
    try {
      c = classify(input.value);
    } catch (err) {
      detect.textContent = err.message;
      detect.className = 'detect bad';
      input.focus();
      return;
    }
    current = c;
    saveRecent({ platform: c.platform, url: input.value.trim() });
    if (c.kind === 'embed') showEmbed(c);
    else if (c.kind === 'shortlink') showShortlink(c);
    else showDirect(c);
    result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  input.addEventListener('input', showDetect);
  $('clear').addEventListener('click', () => { input.value = ''; resetResult(); showDetect(); input.focus(); });
  $('paste').addEventListener('click', async () => {
    try {
      input.value = await navigator.clipboard.readText();
      showDetect();
      if (input.value.trim()) $('form').requestSubmit();
    } catch {
      input.focus();
      detect.textContent = 'Touch and hold inside the box, then choose Paste.';
      detect.className = 'detect bad';
    }
  });
  $('clear-history').addEventListener('click', () => {
    try { localStorage.removeItem(RECENT_KEY); } catch { /* ignore */ }
    renderRecent();
  });

  // Deep link: #link=<encoded url> fills and previews (also used for share targets).
  const hashLink = new URLSearchParams(location.hash.slice(1)).get('link');
  if (hashLink) {
    input.value = hashLink;
    showDetect();
    $('form').requestSubmit();
  }
  renderRecent();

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
