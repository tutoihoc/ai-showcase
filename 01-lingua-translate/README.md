---
title: Lingua – AI Translator
emoji: 🌐
colorFrom: indigo
colorTo: cyan
sdk: static
pinned: false
---

# Lingua — AI Translator

A neural translation interface with a dark glassmorphism + neon aesthetic. Translate text across twelve languages instantly, with live character counts, language swapping, text-to-speech, and one-click copy.

## Features

- **12 languages** — English, Vietnamese, Japanese, Korean, Chinese, French, Spanish, German, Russian, Thai, Arabic, and Hindi.
- **Live translation** — debounced (~600ms) as you type, plus on-demand via the Translate button, quick-pair chips, and language swap.
- **Two-panel translator** — source and target panels with a circular swap button (stacks vertically on mobile).
- **Quick language pairs** — one tap to set common routes (EN→VI, EN→JA, VI→EN, JA→EN, EN→ZH).
- **Listen** — reads the output aloud via the Web Speech API, matching a voice to the target language when available.
- **Copy** — one click to clipboard, with a confirmation toast.
- **Graceful fallbacks** — a skeleton shimmer while loading, and a friendly error state plus built-in demo translation if the API is unreachable, so the UI never looks broken.

## Tech

- Static, self-contained — no build step. Deploys directly as a HuggingFace Static Space.
- Translation via the free [MyMemory](https://mymemory.translated.net/) API.
- Shared Aether design system (`base.css`) with a per-project indigo/cyan accent.

## Files

- `index.html` — markup and document head.
- `style.css` — project-specific styling on top of the shared system.
- `app.js` — language list, translation logic, speech, copy, and UI wiring.
- `base.css` — shared design system (do not edit).
