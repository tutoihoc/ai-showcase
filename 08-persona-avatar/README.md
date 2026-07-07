---
title: Persona – AI Avatar Generator
emoji: 🧑‍🎨
colorFrom: green
colorTo: cyan
sdk: static
pinned: false
---

# Persona — AI Avatar Generator

Type a seed, pick a style, and mint an infinite gallery of deterministic avatars. Persona is a single-page, self-contained static app built on the free, open-source **[DiceBear](https://dicebear.com) 9.x HTTP API** — no API key, no build step, no sign-up.

## Features

- **Live seed input** — every string maps to a unique, reproducible face. Same seed + style always renders the same avatar.
- **12 art styles** — adventurer, avataaars, bottts, thumbs, notionists, lorelei, micah, fun-emoji, pixel-art, shapes, identicon and rings, shown as live thumbnails.
- **Background swatches** — transparent or a curated set of neon/pastel fills.
- **🎲 Randomize** — jump to a fresh seed instantly.
- **Variations grid** — the current seed rendered across every style, each tile clickable to select.
- **Download SVG** — fetches the live vector and saves it as a `.svg` file.
- **Copy URL** — copies the raw DiceBear image URL for embedding anywhere.

## Tech

Vanilla HTML / CSS / JavaScript with a shared dark glassmorphism + neon design system (`base.css`). Deploys as a HuggingFace **static** Space with zero configuration.

Avatar URL shape:

```
https://api.dicebear.com/9.x/<style>/svg?seed=<seed>&backgroundColor=<hex-no-hash>
```
