---
title: Echo – Live Speech to Text
emoji: 🎙️
colorFrom: emerald
colorTo: teal
sdk: static
pinned: false
---

# Echo — Live Speech to Text

Echo is a real-time, on-device speech-to-text app. Your voice is transcribed
directly in the browser using the Web Speech API — nothing is uploaded and
nothing is stored on a server.

## Features

- **Live transcription** — final text plus faint interim results as you speak.
- **Pulsing mic button** with animated glowing rings for a clear listening state.
- **Audio level visualizer** — canvas bars driven by your microphone.
- **7 languages** — English, Vietnamese, Japanese, Korean, Chinese, French, Spanish.
- **Word count + running timer** in the transcript footer.
- **Copy, Clear, and Download `.txt`** actions, with toast feedback on copy.
- **Graceful fallback** — if speech recognition is unsupported or the mic is
  denied, Echo runs a live demo that types out a sample transcript while the
  visualizer animates, so the page always demonstrates well.

## Tech

Self-contained static site — plain HTML, CSS, and JavaScript with a shared
glassmorphism + neon design system (`base.css`). No build step. Deploys as a
Hugging Face Static Space.

Chrome and Edge are recommended for full Web Speech API support. Press
**Space** to toggle listening on and off.
