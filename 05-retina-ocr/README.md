---
title: Retina – AI OCR
emoji: 👁️
colorFrom: yellow
colorTo: orange
sdk: static
pinned: false
---

# Retina — AI OCR

Read text from any image, right in your browser. Retina runs **Tesseract.js**
entirely client-side — drop a screenshot, photo, or scan and it extracts the
words with no upload and no server. Your images never leave the page.

## Features

- **Drag & drop or click-to-browse** upload with live image preview
- **Nine languages** — English, Vietnamese, French, German, Spanish,
  Chinese (Simplified), and Japanese
- **Live progress bar** with per-frame recognition percentage
- **Copy** to clipboard and **download** the result as a `.txt` file
- **Built-in sample** image (generated on a canvas) so OCR works instantly
- Word / character counts and a confidence readout
- 100% offline-capable UI — if the OCR engine can't load, a sample result
  stays visible so the page is never blank

## Tech

Pure static HTML / CSS / JS. No build step. Tesseract.js is loaded from a CDN
and all recognition happens in the browser via WebAssembly. Part of a unified
dark-glassmorphism AI showcase studio.

## Run locally

Just open `index.html` in a browser, or serve the folder with any static file
server. Deploys as a HuggingFace **Static Space** as-is.
