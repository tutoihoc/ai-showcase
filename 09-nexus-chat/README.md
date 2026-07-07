---
title: Nexus – AI Chat Assistant
emoji: 💬
colorFrom: blue
colorTo: purple
sdk: static
pinned: false
---

# Nexus — AI Chat Assistant

A polished, production-grade chat interface with a dark glassmorphism + neon aesthetic. Nexus streams replies from the free [Pollinations](https://text.pollinations.ai) text API — no API key required.

## Features

- **Distinctive chat UI** — glass sidebar with recent conversations, animated assistant avatar, accent-gradient user bubbles, and glass assistant bubbles.
- **Live markdown rendering** — supports `**bold**`, `inline code`, ```` ``` code blocks ```` and bullet lists, with HTML escaped first for safety.
- **Typing indicator** — a three-dot bubble plus a "Thinking…" status while Nexus responds.
- **Suggested prompts** — one-click starters when a chat is empty.
- **Auto-growing composer** — Enter to send, Shift+Enter for a newline.
- **Copy to clipboard** — hover any assistant reply to copy it, with a toast confirmation.
- **Graceful fallback** — if the network fails, a friendly canned reply keeps the demo alive.
- **Fully responsive** — three-column desktop layout collapses to a slide-in drawer on mobile.

## Tech

Self-contained static app — plain HTML, CSS and vanilla JavaScript. No build step. Part of a 10-app AI showcase studio sharing a unified design system (`base.css`).

## Deploy

Deploys as a HuggingFace **Static Space** — just push the files, no build required.
