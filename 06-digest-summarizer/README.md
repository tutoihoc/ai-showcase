---
title: Digest – AI Summarizer
emoji: 📝
colorFrom: blue
colorTo: indigo
sdk: static
pinned: false
---

# Digest — AI Summarizer

**Long read? Get the gist.** Digest is a fully client-side extractive summarizer. Paste any article and it ranks the sentences, pulls out the signal, and hands you a clean summary — with keywords and stats — without ever leaving your browser.

## How it works

Digest uses classic extractive NLP, all in-browser with zero dependencies:

1. **Sentence splitting** — the text is segmented on `.`, `!`, and `?`, with guards for common abbreviations (Dr., e.g., initials, …).
2. **Tokenization & frequency** — words are lowercased, stripped of a stopword list, and counted to build a term-frequency table.
3. **Sentence scoring** — each sentence is scored by the sum of its word frequencies, normalized by length so long sentences don't win by default.
4. **Selection** — the top-scoring sentences (per the length slider, 15%–50%) are chosen, then **re-ordered to their original position** so the summary reads naturally.
5. **Keywords & stats** — the highest-frequency terms become keyword chips, and the app reports original vs. summary words, compression ratio, and estimated reading time saved (at 200 wpm).

## Features

- Adjustable summary length: **Concise ↔ Detailed**
- Extracted keyword chips
- Animated stat counters
- One-click copy, sample loader, live word count
- Dark glassmorphism + neon UI, fully responsive

## Stack

Static HTML / CSS / vanilla JS. No build step, no API, no network calls. Part of the **Aether** AI showcase studio.
