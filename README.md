# Aether Studio — 10 AI-style front-end showcases

A collection of **10 lightweight, static web apps** with a unified dark
glassmorphism + neon design language. Built to look great on **HuggingFace
Spaces** / **ModelScope** — no build step, no backend, no API keys.

Stack: **plain HTML + Tailwind (Play CDN) + vanilla JS**. Fonts: Clash Display +
General Sans (Fontshare) and JetBrains Mono.

## Apps

| # | Folder | App | What it does | Runtime source (free, no key) |
|---|--------|-----|--------------|-------------------------------|
| 1 | `01-lingua-translate` | Lingua | Translator, 12 languages + spoken output | MyMemory API |
| 2 | `02-vocalis-tts` | Vocalis | Text-to-speech with live waveform | Web Speech (browser) |
| 3 | `03-echo-stt` | Echo | Live speech-to-text + mic visualizer | Web Speech (browser) |
| 4 | `04-lumina-imagegen` | Lumina | Text-to-image with styles + gallery | Pollinations / FLUX |
| 5 | `05-retina-ocr` | Retina | OCR — read text from images | Tesseract.js (in-browser) |
| 6 | `06-digest-summarizer` | Digest | Extractive summariser + stats | On-device NLP (no network) |
| 7 | `07-mood-sentiment` | Mood | Sentiment gauge + emotion breakdown | AFINN lexicon (no network) |
| 8 | `08-persona-avatar` | Persona | Avatar generator, 12 styles | DiceBear API |
| 9 | `09-nexus-chat` | Nexus | Chat assistant with markdown | text.pollinations.ai |
| 10 | `10-cutout-bgremove` | Cutout | Background remover, before/after | @imgly (ONNX in-browser) |

`index.html` at the repo root is the **gallery landing page** linking to all ten.

## Run locally

```bash
python -m http.server 8123
# open http://localhost:8123/            (gallery)
# open http://localhost:8123/01-lingua-translate/   (an app)
```

## Serve one app and keep the host awake (`server.js`)

`node server.js` (Node 18+, no dependencies) serves **one** app folder on
`PORT` (default `7860`), the way `serve -s <folder>` does, and every 15 minutes
reaches its own address so a host that sleeps idle programs keeps this one up.

```bash
node server.js                        # a random NN-* app
SHOWCASE_APP=09-nexus-chat node server.js
```

The address it reaches, in order:

1. `KEEPALIVE_URL`, or `https://$SPACE_HOST` when the host sets it.
2. The address a browser opened the page at. It is adopted only after a
   request to it comes back to this same process, remembered in
   `KEEPALIVE_STATE` (default `.keepalive.json`), and dropped after 3 failed
   attempts in a row.
3. `http://127.0.0.1:$PORT`.

| Variable | Default | |
|---|---|---|
| `KEEPALIVE` | on | `0` / `off` turns it off |
| `KEEPALIVE_MINUTES` | `15` | 1–180 |
| `KEEPALIVE_URL` | – | address to reach, outranks everything |
| `KEEPALIVE_STATE` | `.keepalive.json` | where the learned address is kept |

`GET /__keepalive` shows what it is doing (address, source, status, last attempt).

## Deploy one app to a HuggingFace Static Space

Each app folder is **self-contained** and already has a `README.md` with the
correct static-space frontmatter. To publish one:

1. Create a new Space → **SDK: Static**.
2. Upload the **contents** of that app's folder (`index.html`, `style.css`,
   `app.js`, `base.css`, `README.md`) to the Space root.
3. Done — the Space serves `index.html`.

> `_shared/base.css` is the single source for the shared design system; a copy
> already lives in every app folder, so folders stay independent.

## Notes
- Apps 2 & 3 use the Web Speech API — best on Chrome / Edge.
- App 10 downloads a segmentation model (~40 MB) on first use, then caches it.
- Apps 4 & 9 depend on Pollinations; app 4 retries transient errors automatically.
