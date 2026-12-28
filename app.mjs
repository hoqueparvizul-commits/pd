// PD v2 preview — in-app official previews + real direct-file download.
// No scraping, no third-party downloader APIs, no login, no API keys.

const PLATFORM_NOTES = {
  YouTube:
    'YouTube apne videos ko dusri apps se download karne nahi deta, isliye yahan sirf preview chalega. Offline dekhna hai to YouTube app mein apne account ka official Download option use karo. Tumhara apna video hai to uski direct MP4/WebM file ka link yahan daalo — phir yahin se save hoga.',
  Pinterest:
    'Pinterest Pin ka video yahan preview hoga, lekin Pinterest dusri apps ko Pin ki file download karne nahi deta. Pin par creator ne download allow kiya hai to woh option Pinterest ke andar milega. Apna video hai to direct MP4/WebM link daalo, phir yahin se save hoga.',
  Instagram:
    'Instagram reel/post yahan preview hoga, lekin Instagram dusri apps ko uski file download karne nahi deta. Apna video hai to direct MP4/WebM link daalo, phir yahin se save hoga.',
  Facebook:
    'Facebook video yahan preview hoga (sirf public videos), lekin Facebook dusri apps ko uski file download karne nahi deta. Apna video hai to direct MP4/WebM link daalo, phir yahin se save hoga.',
  'X / Twitter':
    'X post yahan preview hoga, lekin X dusri apps ko post ki video file download karne nahi deta. Apna video hai to direct MP4/WebM link daalo, phir yahin se save hoga.',
};

export function classify(raw) {
  let u;
  try {
    u = new URL(String(raw).trim());
  } catch {
    throw Error('Poora video link paste karo, https:// ke saath.');
  }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) {
    throw Error('Sirf normal https:// link chalega, bina password/port ke.');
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
    throw Error('Ye YouTube link kisi ek video ka nahi lag raha. Video khol kar uska link copy karo.');
  }

  // Pinterest
  const pinHosts = ['pinterest.com', 'in.pinterest.com', 'uk.pinterest.com', 'pinterest.co.uk'];
  if (h === 'pin.it') {
    if (/^\/[A-Za-z0-9_-]+\/?$/.test(path)) {
      return { kind: 'shortlink', platform: 'Pinterest', url: u.href };
    }
    throw Error('Ye Pinterest short link sahi nahi lag raha.');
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
    throw Error('Pinterest par Pin kholo aur usi Pin ka link copy karo (pinterest.com/pin/…).');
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
    throw Error('Instagram par reel/post kholo aur usi ka link copy karo.');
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
    throw Error('Facebook par video kholo aur usi video ka link copy karo.');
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
    throw Error('X par woh post kholo jisme video hai, phir usi post ka link copy karo.');
  }

  // Direct authorized video file
  if (/\.(mp4|webm)$/i.test(path)) {
    if (/^(localhost|\d{1,3}(\.\d{1,3}){3}|\[)/.test(h) || h.endsWith('.local') || !h.includes('.')) {
      throw Error('Ye link kisi public video file ka nahi lag raha.');
    }
    const ext = path.toLowerCase().endsWith('.webm') ? 'webm' : 'mp4';
    const name = decodeURIComponent(path.split('/').pop() || `pd-video.${ext}`);
    return { kind: 'video', platform: 'Direct file', url: u.href, ext, name };
  }

  throw Error('Ye link pehchana nahi gaya. Pinterest, YouTube, Instagram, Facebook, X ya direct MP4/WebM link daalo.');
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
    throw Error('File server ne browser ko video nahi diya. Preview chal sakta hai, lekin yahan se direct save nahi hoga.');
  }
  if (!r.ok) throw Error(`Video server ne file nahi di (error ${r.status}). Link phir se check karo.`);
  const type = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!['video/mp4', 'video/webm', 'application/octet-stream', ''].includes(type)) {
    throw Error('Ye link video file nahi hai — ye koi web page lag raha hai.');
  }
  const total = Number(r.headers.get('content-length') || 0);
  if (total > MAX_BYTES) throw Error(`Video bahut bada hai (${formatBytes(total)}). Browser mein 150 MB tak hi save hoga.`);
  const reader = r.body?.getReader();
  if (!reader) throw Error('Video file mili nahi. Dobara try karo.');
  let size = 0;
  const chunks = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) { await reader.cancel(); throw Error('Video 150 MB se bada hai, browser mein save nahi hoga.'); }
      chunks.push(value);
      onProgress?.(size, total);
    }
  } finally {
    reader.releaseLock();
  }
  if (!size) throw Error('Video file khaali mili. Link check karo.');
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
        ? '✓ Direct video file pehchani gayi — download yahin se hoga'
        : `✓ ${c.platform} link pehchana gaya`;
      detect.className = 'detect';
    } catch {
      detect.textContent = 'Ye link abhi pehchana nahi gaya — poora link paste karo';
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
    title.textContent = 'Video yahin chalega';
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
        setStatus('Preview load nahi ho raha. Post private/deleted ho sakta hai, ya platform ne is post ka embed band kiya hai.', 'err');
      }
    }, 12000);
    honest.innerHTML = '';
    const b = document.createElement('b'); b.textContent = 'Download ke baare mein sach baat';
    honest.append(b, document.createTextNode(PLATFORM_NOTES[c.platform] || ''));
    honest.hidden = false;
    openOriginal.href = c.url;
    openOriginal.hidden = false;
    result.hidden = false;
  }

  function showShortlink(c) {
    badge.textContent = c.platform;
    title.textContent = 'Short link hai';
    box.className = 'embed-box';
    box.innerHTML = '';
    honest.innerHTML = '';
    const b = document.createElement('b'); b.textContent = 'Is short link ka preview yahan nahi ban sakta';
    honest.append(b, document.createTextNode(
      'pin.it wala chhota link Pin ka number chhupa deta hai, isliye preview yahan nahi khul sakta. ' +
      'Pinterest mein Pin kholo, phir pinterest.com/pin/… wala poora link copy karke yahan daalo — preview yahin chalega.'));
    honest.hidden = false;
    openOriginal.href = c.url;
    openOriginal.textContent = 'Pin Pinterest mein kholo ↗';
    openOriginal.hidden = false;
    result.hidden = false;
  }

  function showDirect(c) {
    badge.textContent = 'Direct file';
    title.textContent = 'Video mil gaya';
    box.className = 'embed-box';
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.src = c.url;
    box.append(video);
    quality.hidden = false;
    $('quality-name').textContent = 'Original quality';
    $('quality-detail').textContent = 'file jaisi hai waisi hi save hogi';
    downloadBtn.hidden = false;
    $('download-label').textContent = 'Download karo — phone mein save hoga';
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
      setStatus('Preview nahi chal raha — file ka format ya server rok raha ho sakta hai. Download try karke dekho.', 'err');
    });
    // Size check in background (only works if the server allows it).
    fetch(c.url, { method: 'HEAD', credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then((r) => {
        const len = Number(r.headers.get('content-length') || 0);
        if (len) $('quality-detail').textContent = `size lagbhag ${formatBytes(len)}`;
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
            ? `Download ho raha hai… ${formatBytes(done)} / ${formatBytes(total)}`
            : `Download ho raha hai… ${formatBytes(done)}`);
        },
      });
      if (seq !== sequence) throw Error('Link badal gaya, dobara try karo.');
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
      setStatus(`Ho gaya ✓ ${formatBytes(b.size)} ki file save ho gayi. Downloads / Gallery mein check karo. iPhone par Files app mein milegi, ya neeche Share se Save Video karo.`, 'ok');
      const file = new File([b], current.name || `pd-video.${current.ext}`, { type: b.type });
      shareBtn.hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
    } catch (err) {
      setStatus(err.message || 'Download nahi ho paya. Dobara try karo.', 'err');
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
      detect.textContent = 'Box mein der tak dabao, phir Paste choose karo.';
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
