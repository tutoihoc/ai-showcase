---
title: Mood – AI Sentiment Analyzer
emoji: 💗
colorFrom: red
colorTo: purple
sdk: static
pinned: false
---

# Mood — AI Sentiment Analyzer

Read the feeling behind the words. **Mood** is a fully client-side sentiment and
emotion analyzer — paste any message, review, or note and it instantly scores the
tone and maps the emotions inside it. No API calls, no network, no build step.

## What it does

- **Sentiment gauge** — a semicircular meter with a needle that swings from
  Negative (red) to Positive (green), plus a normalized compound score in the
  range `-1.00 … +1.00`.
- **Emotion breakdown** — animated bars for Joy, Anger, Sadness, Fear, and
  Surprise, derived from small keyword sets.
- **Word highlighting** — positive words are marked green and negative words red,
  inline within your original text.
- **Sample presets** — one-click Positive review / Angry complaint / Neutral note
  / Excited announcement to see the analyzer in action.

## How it works

Everything runs in the browser:

1. An embedded **AFINN-style lexicon** (~200 words scored `-5…+5`) is summed over
   the tokenized text, with simple negation handling (`not good` → negative).
2. The raw sum is normalized as `sum / max(1, sqrt(tokenCount))` and clamped to
   `-1…+1` to produce the compound score. Thresholds: `> 0.15` Positive,
   `< -0.15` Negative, otherwise Neutral.
3. Emotion buckets count keyword matches per category and normalize them to bar
   values.

## Tech

Static HTML + CSS + vanilla JS. Part of a 10-app AI showcase studio sharing a
unified dark glassmorphism + neon design system (`base.css`). Deploys as a
HuggingFace **Static Space** with no build step.
