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
