---
title: Cutout – AI Background Remover
emoji: ✂️
colorFrom: teal
colorTo: green
sdk: static
pinned: false
---

# Cutout — AI Background Remover

Remove image backgrounds entirely **in your browser**. Cutout runs a neural
matting model on WebAssembly via [`@imgly/background-removal`](https://www.npmjs.com/package/@imgly/background-removal) —
your pixels never leave the device, and there are no uploads or servers.

## Features

- **In-browser segmentation** — the model is fetched on first use and cached; all processing is local.
- **Before / After viewer** — a draggable vertical divider (mouse + touch) compares the original against the cutout, which sits on a transparency checkerboard.
- **Drag & drop or browse** — load any PNG / JPG / WEBP, or try the bundled sample.
- **Live progress** — model download and matting progress are surfaced with a status bar.
- **Transparent PNG export** — download the result ready for design tools.
- **Graceful fallback** — if the model can't load (offline / unsupported browser), the UI keeps the sample comparison visible and shows a friendly message.

## Tech

Static, self-contained, no build step. Deploys as a HuggingFace **Static Space**.
The background-removal library is imported dynamically as an ES module only when
you click *Remove Background*.

Part of a unified dark glassmorphism + neon AI showcase studio.
