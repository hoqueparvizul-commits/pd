# PD — Video preview & save

A lightweight, no-login, symbol-first web app. Paste a video link and the
preview starts **automatically inside the app** — no button, no redirect.

## What works

- **Pinterest, YouTube, Instagram, Facebook, X/Twitter links** — official
  in-app embed preview (public posts only; private/deleted posts or posts
  with embeds disabled will say so in-app).
- **Direct MP4/WebM file links** (your own / authorized files) — in-app
  preview with real resolution, duration and size, then one-tap download
  straight to the phone, with progress and Share/Save-to-device where the
  device supports it. The quality shown is the file's actual original
  resolution — there are no fake quality buttons.
- Recent links are remembered on the device only. Installable PWA
  (home-screen icon, offline app shell).
- **Share to PD (Android/Chrome):** with PD installed, Share → PD in
  another app opens PD with the shared link and starts the preview.
  iPhone/iPad Safari does not support PWA share targets, so there PD
  cannot appear in the share sheet — copy the link, open PD, tap Paste.
- **Batch links** (layers icon): paste up to 20 links (one per line), check them all,
  preview any social link in the main preview area, and download all
  direct MP4/WebM files one by one with per-file progress, status and a
  cancel button. Social links in a batch never get fake downloads.
- **Pinterest short links (pin.it):** these hide the Pin ID and cannot
  preview directly; PD says so and asks for the full
  pinterest.com/pin/… link, which previews in-app.

## What it deliberately does not do

Social platforms do not allow other apps to download their videos, so PD
does not scrape, bypass login walls/DRM, or use third-party downloader
services. For a social video, use that platform's own official download
option, or paste a direct MP4/WebM link of a file you own / have
permission to save.

## Development

Edit `index.html` (interface) and `app.mjs` (behaviour). Run
`node test.mjs` for URL classification tests. GitHub Pages serves the
repository root, so changes to `main` publish automatically. No external
packages or API keys. Bump the cache name in `sw.js` when the shell changes.
