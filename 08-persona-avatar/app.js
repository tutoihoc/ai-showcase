/* Persona — AI Avatar Generator
   DiceBear HTTP API (9.x), free, no key.
   URL: https://api.dicebear.com/9.x/STYLE/svg?seed=SEED&backgroundColor=HEX(no #) */

const API = "https://api.dicebear.com/9.x";

const STYLES = [
  "adventurer", "avataaars", "bottts", "thumbs",
  "notionists", "lorelei", "micah", "fun-emoji",
  "pixel-art", "shapes", "identicon", "rings"
];

// Background swatches — hex WITHOUT leading '#'. "none" = transparent.
const BACKGROUNDS = [
  { label: "None",  value: "" },
  { label: "Lime",  value: "84cc16" },
  { label: "Cyan",  value: "22d3ee" },
  { label: "Violet",value: "7c5cff" },
  { label: "Rose",  value: "fb7185" },
  { label: "Amber", value: "fbbf24" },
  { label: "Slate", value: "1e293b" },
  { label: "Cream", value: "f1f5e8" }
];

const RANDOM_WORDS = [
  "Aurora", "Nebula", "Quartz", "Zephyr", "Cobalt", "Marlow", "Indigo", "Vesper",
  "Onyx", "Lumen", "Sable", "Cypress", "Halcyon", "Juniper", "Kestrel", "Solstice",
  "Ember", "Frost", "Wren", "Atlas", "Nova", "Perl", "Sienna", "Thorne"
];

const state = {
  seed: "Aurora",
  style: "adventurer",
  bg: "" // no '#'
};

/* ---------- URL builder ---------- */
function avatarUrl(style, seed, bg) {
  const q = new URLSearchParams();
  q.set("seed", seed);
  if (bg) q.set("backgroundColor", bg);
  return `${API}/${style}/svg?${q.toString()}`;
}
function currentUrl() {
  return avatarUrl(state.style, state.seed, state.bg);
}

/* ---------- DOM refs ---------- */
const $ = (id) => document.getElementById(id);
const preview   = $("preview");
const metaStyle = $("metaStyle");
const metaSeed  = $("metaSeed");
const metaUrl   = $("metaUrl");
const seedInput = $("seed");
const styleGrid = $("styleGrid");
const swatches  = $("swatches");
const varGrid   = $("varGrid");

/* ---------- Preview ---------- */
function updatePreview() {
  const url = currentUrl();
  preview.classList.add("swap");
  const img = new Image();
  img.onload = () => {
    preview.src = url;
    preview.classList.remove("swap");
  };
  img.onerror = () => { preview.src = url; preview.classList.remove("swap"); };
  img.src = url;

  metaStyle.textContent = state.style;
  metaSeed.textContent = "seed: " + state.seed;
  metaUrl.textContent = url;
}

/* ---------- Style grid (thumbnails, fixed sample seed) ---------- */
function buildStyleGrid() {
  styleGrid.innerHTML = "";
  STYLES.forEach((style) => {
    const tile = document.createElement("button");
    tile.className = "style-tile" + (style === state.style ? " active" : "");
    tile.dataset.style = style;
    tile.title = style;

    const img = document.createElement("img");
    img.loading = "lazy";
    img.alt = style;
    // thumbnail uses the current seed so the panel previews the actual look
    img.src = avatarUrl(style, state.seed, "");

    const label = document.createElement("span");
    label.textContent = style;

    tile.append(img, label);
    tile.addEventListener("click", () => selectStyle(style));
    styleGrid.appendChild(tile);
  });
}
function refreshStyleThumbs() {
  styleGrid.querySelectorAll(".style-tile").forEach((tile) => {
    tile.querySelector("img").src = avatarUrl(tile.dataset.style, state.seed, "");
  });
}
function selectStyle(style) {
  state.style = style;
  styleGrid.querySelectorAll(".style-tile").forEach((t) =>
    t.classList.toggle("active", t.dataset.style === style));
  updatePreview();
  markActiveVariation();
}

/* ---------- Swatches ---------- */
function buildSwatches() {
  swatches.innerHTML = "";
  BACKGROUNDS.forEach((bg) => {
    const sw = document.createElement("button");
    sw.className = "swatch" + (bg.value === state.bg ? " active" : "") + (bg.value === "" ? " none" : "");
    sw.title = bg.label;
    sw.setAttribute("aria-label", "Background " + bg.label);
    if (bg.value) sw.style.background = "#" + bg.value;
    sw.addEventListener("click", () => {
      state.bg = bg.value;
      swatches.querySelectorAll(".swatch").forEach((s) => s.classList.remove("active"));
      sw.classList.add("active");
      updatePreview();
      buildVariations(); // reflect bg in variation tiles
    });
    swatches.appendChild(sw);
  });
}

/* ---------- Variations (same seed across every style) ---------- */
function buildVariations() {
  varGrid.innerHTML = "";
  STYLES.forEach((style) => {
    const tile = document.createElement("button");
    tile.className = "var-tile" + (style === state.style ? " active" : "");
    tile.dataset.style = style;

    const img = document.createElement("img");
    img.loading = "lazy";
    img.alt = style + " avatar";
    img.src = avatarUrl(style, state.seed, state.bg);

    const label = document.createElement("span");
    label.className = "var-label";
    label.textContent = style;

    tile.append(img, label);
    tile.addEventListener("click", () => selectStyle(style));
    varGrid.appendChild(tile);
  });
}
function markActiveVariation() {
  varGrid.querySelectorAll(".var-tile").forEach((t) =>
    t.classList.toggle("active", t.dataset.style === state.style));
}

/* ---------- Toast ---------- */
function toast(msg) {
  const host = $("toastHost");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => {
    el.style.transition = "opacity .3s ease, transform .3s ease";
    el.style.opacity = "0";
    el.style.transform = "translateY(10px)";
    setTimeout(() => el.remove(), 320);
  }, 2200);
}

/* ---------- Actions ---------- */
async function downloadSvg() {
  const url = currentUrl();
  try {
    const res = await fetch(url);
    const svg = await res.text();
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `persona-${state.style}-${state.seed}.svg`.replace(/\s+/g, "-");
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(href);
    toast("⬇ SVG downloaded");
  } catch (e) {
    toast("Download failed — opening in new tab");
    window.open(url, "_blank", "noopener");
  }
}

async function copyUrl() {
  const url = currentUrl();
  try {
    await navigator.clipboard.writeText(url);
    toast("🔗 URL copied to clipboard");
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = url;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); toast("🔗 URL copied"); }
    catch (_) { toast("Copy failed"); }
    ta.remove();
  }
}

function randomSeed() {
  const w = RANDOM_WORDS[Math.floor(Math.random() * RANDOM_WORDS.length)];
  const n = Math.floor(Math.random() * 900 + 100);
  return `${w}${n}`;
}

/* ---------- Wiring ---------- */
let seedDebounce;
seedInput.addEventListener("input", () => {
  state.seed = seedInput.value.trim() || "Persona";
  clearTimeout(seedDebounce);
  updatePreview();
  seedDebounce = setTimeout(() => {
    refreshStyleThumbs();
    buildVariations();
  }, 260);
});

$("randomize").addEventListener("click", () => {
  const s = randomSeed();
  state.seed = s;
  seedInput.value = s;
  updatePreview();
  refreshStyleThumbs();
  buildVariations();
  toast("🎲 New seed: " + s);
});

$("download").addEventListener("click", downloadSvg);
$("copy").addEventListener("click", copyUrl);

/* ---------- Init / PRELOAD ---------- */
function init() {
  seedInput.value = state.seed;
  buildStyleGrid();
  buildSwatches();
  buildVariations();
  updatePreview();
}
init();
