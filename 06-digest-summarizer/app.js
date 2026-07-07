/* =========================================================================
   Digest — client-side extractive summarizer
   TF-scored sentence ranking, keyword extraction, animated stats.
   ========================================================================= */

/* ---------- sample article ---------- */
const SAMPLE = `The night sky has guided humanity for as long as we have looked up. Long before satellites and GPS, sailors crossed open oceans using nothing but the positions of the stars, and entire civilizations built their calendars around the predictable march of the constellations. The sky was the first clock, the first map, and the first great mystery that people tried, generation after generation, to explain.

Ancient astronomers were remarkably precise observers. Babylonian scribes recorded the motions of the planets on clay tablets for centuries, noticing that the wandering lights returned to the same positions in cycles they could predict. The Greeks turned these observations into geometry, imagining nested spheres that carried the stars around a stationary Earth. That model, elegant and wrong, would dominate Western thought for nearly two thousand years, a reminder that a beautiful explanation is not always a correct one.

The real revolution came slowly, and it came through better instruments. When Galileo turned his crude telescope toward Jupiter in 1610, he saw four tiny points of light that moved night after night. They were moons, and they orbited something other than the Earth. A single observation, repeated and confirmed, quietly dismantled a worldview that had stood since antiquity. The lesson was not that the ancients were foolish, but that our confidence should always be proportional to our evidence.

Modern astronomy has extended that same patient looking across the entire electromagnetic spectrum. Radio dishes listen for the faint hiss left over from the Big Bang, while space telescopes gather infrared light from galaxies so distant that it left them before the Sun was born. Each new instrument does not merely sharpen the old picture; it reveals structures nobody had imagined, from black holes that bend light to planets circling other stars. Discovery, it turns out, is mostly a matter of finding a new way to look.

What keeps astronomy vital is that its biggest questions remain open. We do not know what most of the universe is made of, since ordinary matter accounts for only a small fraction of everything gravity tells us must be there. We do not know whether life exists elsewhere, though we now count planets by the thousands. The sky that guided ancient sailors still guides curiosity today, and every answer it offers seems to arrive wrapped in two or three new questions.`;

/* ---------- stopwords ---------- */
const STOP = new Set(("a about above after again against all am an and any are aren't as at be because been before being below between both but by can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had hadn't has hasn't have haven't having he he'd he'll he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in into is isn't it it's its itself let's me more most mustn't my myself no nor not of off on once only or other ought our ours ourselves out over own same shan't she she'd she'll she's should shouldn't so some such than that that's the their theirs them themselves then there there's these they they'd they'll they're they've this those through to too under until up very was wasn't we we'd we'll we're we've were weren't what what's when when's where where's which while who who's whom why why's with won't would wouldn't you you'd you'll you're you've your yours yourself yourselves also many much may might must upday used using use one two three four five six seven eight nine ten first second new now still even just like get got make made way well back around every another since").split(/\s+/));

/* ---------- DOM ---------- */
const $ = (s) => document.querySelector(s);
const input = $("#input");
const ratioEl = $("#ratio");
const lengthLabel = $("#lengthLabel");
const wordBadge = $("#wordBadge");
const summaryEl = $("#summary");
const keywordsEl = $("#keywords");

/* ---------- text utilities ---------- */
function countWords(t) {
  const m = t.trim().match(/[A-Za-z0-9']+/g);
  return m ? m.length : 0;
}

// Split into sentences, guarding common abbreviations.
function splitSentences(text) {
  const guarded = text
    .replace(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|Inc|Ltd|Co|e\.g|i\.e|No)\./gi, "$1<DOT>")
    .replace(/\b([A-Z])\./g, "$1<DOT>"); // single-letter initials
  // split after sentence-ending punctuation followed by whitespace
  const parts = guarded.split(/(?<=[.!?]["')\]]?)\s+/);
  return parts
    .map((s) => s.replace(/<DOT>/g, ".").trim())
    .filter((s) => s.length > 0);
}

function tokenize(text) {
  return (text.toLowerCase().match(/[a-z0-9']+/g) || [])
    .map((w) => w.replace(/^'+|'+$/g, ""))
    .filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w));
}

/* ---------- core summarizer ---------- */
function summarize(text, ratio) {
  const sentences = splitSentences(text);
  const origWords = countWords(text);

  // word frequency table over the whole document
  const freq = Object.create(null);
  for (const w of tokenize(text)) freq[w] = (freq[w] || 0) + 1;

  // score each sentence: sum of member-word frequencies / length
  const scored = sentences.map((s, i) => {
    const words = tokenize(s);
    let sum = 0;
    for (const w of words) sum += freq[w] || 0;
    const score = words.length ? sum / Math.sqrt(words.length) : 0;
    return { sentence: s, index: i, score };
  });

  // how many sentences to keep
  const n = Math.max(1, Math.min(sentences.length, Math.round(sentences.length * ratio)));

  // pick top-N by score, then restore original document order
  const top = scored
    .slice()
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .sort((a, b) => a.index - b.index);

  const summarySentences = top.map((t) => t.sentence);
  const summaryText = summarySentences.join(" ");

  // keywords: top frequency tokens
  const keywords = Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([w]) => w);

  const sumWords = countWords(summaryText);
  const compression = origWords ? Math.round((1 - sumWords / origWords) * 100) : 0;
  const minutesSaved = Math.max(0, Math.round((origWords - sumWords) / 200));

  return {
    summarySentences,
    keywords,
    stats: { orig: origWords, sum: sumWords, comp: Math.max(0, compression), time: minutesSaved },
  };
}

/* ---------- rendering ---------- */
function renderSummary(sentences) {
  summaryEl.innerHTML = "";
  if (!sentences.length) {
    summaryEl.innerHTML = '<div class="empty">Nothing to summarize yet — paste some text and hit Summarize.</div>';
    return;
  }
  for (const s of sentences) {
    const p = document.createElement("p");
    p.className = "s-sentence";
    p.textContent = s;
    summaryEl.appendChild(p);
  }
}

function renderKeywords(keywords) {
  keywordsEl.innerHTML = "";
  for (const k of keywords) {
    const span = document.createElement("span");
    span.className = "kw";
    span.innerHTML = '<span class="kw-dot"></span>' + k;
    keywordsEl.appendChild(span);
  }
}

/* ---------- animated stat counters ---------- */
function animateStats(stats) {
  document.querySelectorAll(".stat-num").forEach((el) => {
    const key = el.dataset.stat;
    const target = stats[key] ?? 0;
    const unitEl = el.querySelector(".unit");
    const unit = unitEl ? unitEl.outerHTML : "";
    const start = performance.now();
    const dur = 900;
    function tick(now) {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = Math.round(target * eased);
      el.innerHTML = val + unit;
      if (t < 1) requestAnimationFrame(tick);
      else el.innerHTML = target + unit;
    }
    requestAnimationFrame(tick);
  });
}

/* ---------- UI glue ---------- */
function ratioLabel(pct) {
  let name = "Balanced";
  if (pct <= 20) name = "Concise";
  else if (pct >= 45) name = "Detailed";
  else if (pct <= 30) name = "Balanced";
  else name = "Full";
  return `${name} · ${pct}%`;
}

function updateWordCount() {
  const n = countWords(input.value);
  wordBadge.textContent = n.toLocaleString() + (n === 1 ? " word" : " words");
}

function run() {
  const text = input.value.trim();
  const ratio = parseInt(ratioEl.value, 10) / 100;
  if (!text) {
    renderSummary([]);
    renderKeywords([]);
    animateStats({ orig: 0, sum: 0, comp: 0, time: 0 });
    return;
  }
  const result = summarize(text, ratio);
  renderSummary(result.summarySentences);
  renderKeywords(result.keywords);
  animateStats(result.stats);
}

/* ---------- toast ---------- */
function toast(msg) {
  const host = $("#toastHost");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => {
    el.style.transition = "opacity .3s ease, transform .3s ease";
    el.style.opacity = "0";
    el.style.transform = "translateY(8px)";
    setTimeout(() => el.remove(), 300);
  }, 1900);
}

/* ---------- events ---------- */
ratioEl.addEventListener("input", () => {
  lengthLabel.textContent = ratioLabel(parseInt(ratioEl.value, 10));
});
ratioEl.addEventListener("change", run);

input.addEventListener("input", updateWordCount);

$("#summarize").addEventListener("click", () => {
  if (!input.value.trim()) { toast("Add some text first"); return; }
  run();
  toast("Summary ready");
});

$("#sample").addEventListener("click", () => {
  input.value = SAMPLE;
  updateWordCount();
  run();
  toast("Sample loaded");
});

$("#clear").addEventListener("click", () => {
  input.value = "";
  updateWordCount();
  renderSummary([]);
  renderKeywords([]);
  animateStats({ orig: 0, sum: 0, comp: 0, time: 0 });
  input.focus();
});

$("#copy").addEventListener("click", async () => {
  const text = [...summaryEl.querySelectorAll(".s-sentence")].map((p) => p.textContent).join("\n\n");
  if (!text) { toast("Nothing to copy yet"); return; }
  try {
    await navigator.clipboard.writeText(text);
    toast("Summary copied to clipboard");
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand("copy"); ta.remove();
    toast("Summary copied to clipboard");
  }
});

/* ---------- preload ---------- */
input.value = SAMPLE;
lengthLabel.textContent = ratioLabel(parseInt(ratioEl.value, 10));
updateWordCount();
run();
