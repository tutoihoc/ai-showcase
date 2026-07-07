---
title: Vocalis – Neural Text to Speech
emoji: 🔊
colorFrom: purple
colorTo: pink
sdk: static
pinned: false
---

# Vocalis — Neural Text to Speech

Give your words a voice. **Vocalis** is a browser-native text-to-speech studio built on the
Web Speech API — type anything and hear it spoken back with expressive neural voices, with no
downloads, servers, or API keys.

## Features

- **Live waveform visualizer** — an animated neon bar spectrum while speaking, resting as a
  gentle glowing line when idle.
- **Voice picker** — every voice your browser exposes, grouped by language. Falls back to demo
  voice names (and still plays with the default voice) when none are available.
- **Fine control** — pitch (0–2), rate (0.5–2) and volume (0–1) sliders, each with a live badge.
- **Voice presets** — Narrator, Newscaster, Storyteller, Hype and Calm, one tap away.
- **Word glow** — the current word lights up as it is spoken via the utterance `boundary` event.
- **Transport** — Play / Pause / Resume / Stop, plus one-click copy of your script.

## Tech

Plain HTML, CSS and vanilla JavaScript. No build step, no dependencies beyond Tailwind's CDN
and web fonts. Ships as a self-contained **HuggingFace Static Space**.

Part of a 10-app AI showcase studio sharing a unified dark glassmorphism + neon design system.
