// Run: node test.mjs
import assert from 'node:assert/strict';
import {
  classify, formatBytes, formatDuration, qualityLabel,
  extractFirstUrl, sharedLinkFromParams, parseBatch, createDownloadQueue, BATCH_LIMIT,
} from './app.mjs';

let passed = 0;
function ok(name, fn) { fn(); passed++; console.log(`ok - ${name}`); }
function throws(name, url) {
  ok(name, () => assert.throws(() => classify(url), Error));
}

// YouTube
ok('youtube watch', () => {
  const c = classify('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s');
  assert.equal(c.platform, 'YouTube');
  assert.equal(c.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');
});
ok('youtube shorts', () => assert.equal(classify('https://youtube.com/shorts/dQw4w9WgXcQ').id, 'dQw4w9WgXcQ'));
ok('youtube live', () => assert.equal(classify('https://www.youtube.com/live/dQw4w9WgXcQ').platform, 'YouTube'));
ok('youtu.be', () => assert.equal(classify('https://youtu.be/dQw4w9WgXcQ?si=abc').id, 'dQw4w9WgXcQ'));
throws('youtube channel rejected', 'https://www.youtube.com/@somechannel');

// Pinterest
ok('pinterest pin', () => {
  const c = classify('https://in.pinterest.com/pin/123456789012345678/');
  assert.equal(c.platform, 'Pinterest');
  assert.equal(c.embedUrl, 'https://assets.pinterest.com/ext/embed.html?id=123456789012345678');
});
ok('pin.it shortlink', () => assert.equal(classify('https://pin.it/AbC123x').kind, 'shortlink'));
throws('pinterest board rejected', 'https://www.pinterest.com/user/board/');

// Instagram
ok('instagram reel', () => {
  const c = classify('https://www.instagram.com/reel/CabcDEF123_/');
  assert.equal(c.embedUrl, 'https://www.instagram.com/reel/CabcDEF123_/embed/');
});
ok('instagram post', () => assert.equal(classify('https://instagram.com/p/CabcDEF123_').platform, 'Instagram'));
throws('instagram profile rejected', 'https://www.instagram.com/someuser/');

// Facebook
ok('facebook watch', () => {
  const c = classify('https://www.facebook.com/watch/?v=1234567890');
  assert.equal(c.platform, 'Facebook');
  assert.ok(c.embedUrl.startsWith('https://www.facebook.com/plugins/video.php?href='));
});
ok('facebook reel', () => assert.equal(classify('https://www.facebook.com/reel/1234567890').platform, 'Facebook'));
ok('fb.watch', () => assert.equal(classify('https://fb.watch/abc123XYZ/').platform, 'Facebook'));

// X / Twitter
ok('x status', () => {
  const c = classify('https://x.com/someuser/status/1234567890123456789');
  assert.equal(c.platform, 'X / Twitter');
  assert.equal(c.embedUrl, 'https://platform.twitter.com/embed/Tweet.html?id=1234567890123456789&theme=light');
});
ok('twitter status', () => assert.equal(classify('https://twitter.com/u/status/42').id, '42'));
ok('x i/status', () => assert.equal(classify('https://x.com/i/status/42').platform, 'X / Twitter'));
throws('x profile rejected', 'https://x.com/someuser');

// Direct files
ok('direct mp4', () => {
  const c = classify('https://cdn.example.com/videos/my%20clip.mp4?token=1');
  assert.equal(c.kind, 'video');
  assert.equal(c.ext, 'mp4');
  assert.equal(c.name, 'my clip.mp4');
});
ok('direct webm', () => assert.equal(classify('https://example.com/a.WEBM').ext, 'webm'));
throws('localhost mp4 rejected', 'https://localhost/video.mp4');
throws('ip mp4 rejected', 'https://192.168.1.5/video.mp4');

// Safety / junk
throws('http rejected', 'http://example.com/video.mp4');
throws('credentials rejected', 'https://user:pass@example.com/video.mp4');
throws('port rejected', 'https://example.com:8443/video.mp4');
throws('random page rejected', 'https://example.com/some/article');
throws('not a url', 'hello world');
throws('empty', '');

// Helpers
ok('formatBytes', () => {
  assert.equal(formatBytes(500), '500 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(12.4 * 1024 * 1024), '12.4 MB');
  assert.equal(formatBytes(0), '');
});
ok('formatDuration', () => {
  assert.equal(formatDuration(75), '1:15');
  assert.equal(formatDuration(3661), '1:01:01');
});
ok('qualityLabel', () => {
  assert.equal(qualityLabel(1920, 1080), 'Original · 1080p Full HD (1920×1080)');
  assert.equal(qualityLabel(720, 1280), 'Original · 720p HD (720×1280)');
  assert.equal(qualityLabel(960, 540), 'Original · 540p (960×540)');
  assert.equal(qualityLabel(854, 480), 'Original · 480p (854×480)');
  assert.equal(qualityLabel(2560, 1440), 'Original · 1440p (2560×1440)');
  assert.equal(qualityLabel(0, 0), 'Original quality');
});

// Share-target intake
ok('extractFirstUrl from shared text', () => {
  assert.equal(
    extractFirstUrl('Watch this! https://www.youtube.com/watch?v=dQw4w9WgXcQ via app'),
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(extractFirstUrl('(https://pin.it/AbC123x)'), 'https://pin.it/AbC123x');
  assert.equal(extractFirstUrl('no link here'), null);
  assert.equal(extractFirstUrl(''), null);
});
ok('sharedLinkFromParams prefers url, then text, then title', () => {
  assert.equal(
    sharedLinkFromParams(new URLSearchParams('url=https%3A%2F%2Fpin.it%2FAbC123x&text=hi')),
    'https://pin.it/AbC123x');
  assert.equal(
    sharedLinkFromParams(new URLSearchParams('title=Song&text=Check+https%3A%2F%2Fyoutu.be%2FdQw4w9WgXcQ')),
    'https://youtu.be/dQw4w9WgXcQ');
  assert.equal(
    sharedLinkFromParams({ title: 'see https://x.com/u/status/42', text: '', url: '' }),
    'https://x.com/u/status/42');
  assert.equal(sharedLinkFromParams(new URLSearchParams('text=hello')), null);
});

// Batch parsing / classification
ok('parseBatch classifies every kind', () => {
  const { items, truncated } = parseBatch([
    'https://cdn.example.com/a.mp4',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://pin.it/AbC123x',
    'https://www.instagram.com/reel/CabcDEF123_/',
    'https://www.facebook.com/reel/1234567890',
    'https://x.com/u/status/42',
    'not a link',
    '',
    '  https://example.com/b.webm  ',
  ].join('\n'));
  assert.equal(truncated, 0);
  assert.deepEqual(items.map((i) => [i.kind, i.platform]), [
    ['video', 'Direct file'],
    ['embed', 'YouTube'],
    ['shortlink', 'Pinterest'],
    ['embed', 'Instagram'],
    ['embed', 'Facebook'],
    ['embed', 'X / Twitter'],
    ['invalid', 'Invalid'],
    ['video', 'Direct file'],
  ]);
  assert.ok(items[6].error.length > 0);
});
ok('parseBatch extracts url from a shared-text line', () => {
  const { items } = parseBatch('Look at this https://youtu.be/dQw4w9WgXcQ please');
  assert.equal(items[0].platform, 'YouTube');
});
ok('parseBatch caps at the limit', () => {
  const text = Array.from({ length: BATCH_LIMIT + 5 }, (_, i) => `https://example.com/v${i}.mp4`).join('\n');
  const { items, total, truncated } = parseBatch(text);
  assert.equal(items.length, BATCH_LIMIT);
  assert.equal(total, BATCH_LIMIT + 5);
  assert.equal(truncated, 5);
});
ok('parseBatch empty input', () => {
  assert.deepEqual(parseBatch('  \n\n').items, []);
});

// Download queue state
ok('createDownloadQueue only queues direct files', () => {
  const { items } = parseBatch([
    'https://example.com/a.mp4',
    'https://youtu.be/dQw4w9WgXcQ',
    'junk',
    'https://example.com/b.webm',
  ].join('\n'));
  const q = createDownloadQueue(items);
  assert.equal(q.entries.length, 2);
  assert.deepEqual(q.summary(), { total: 2, done: 0, failed: 0, cancelled: 0, remaining: 2 });
});
ok('queue cancel marks waiting entries', () => {
  const { items } = parseBatch('https://example.com/a.mp4\nhttps://example.com/b.mp4\nhttps://example.com/c.mp4');
  const q = createDownloadQueue(items);
  q.entries[0].state = 'downloading';
  q.cancel();
  assert.equal(q.cancelled, true);
  assert.deepEqual(q.entries.map((e) => e.state), ['downloading', 'cancelled', 'cancelled']);
  assert.deepEqual(q.summary(), { total: 3, done: 0, failed: 0, cancelled: 2, remaining: 1 });
});

console.log(`\n${passed} tests passed`);
