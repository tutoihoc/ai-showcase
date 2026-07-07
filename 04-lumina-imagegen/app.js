/* ============================================================
   Lumina — AI Image Generator (Pollinations / FLUX, no key)
   ============================================================ */

const $ = (s) => document.querySelector(s);

/* ---- Config ---- */
const STYLES = [
  { name: "Cinematic",   words: "cinematic lighting, dramatic composition, film grain, depth of field" },
  { name: "Photoreal",   words: "photorealistic, ultra detailed, 8k, natural lighting, sharp focus" },
  { name: "Anime",       words: "anime style, cel shading, vibrant colors, studio quality illustration" },
  { name: "3D Render",   words: "3d render, octane render, soft global illumination, subsurface scattering" },
  { name: "Watercolor",  words: "watercolor painting, soft washes, textured paper, delicate brushwork" },
  { name: "Neon Noir",   words: "neon noir, moody, high contrast, cyberpunk color grade, rim light" },
  { name: "Isometric",   words: "isometric illustration, clean vector shapes, soft shadows, tilt shift" },
  { name: "Fantasy",     words: "epic fantasy art, painterly, magical atmosphere, intricate detail" },
];

const RATIOS = {
  "1:1":  { w: 1024, h: 1024 },
  "16:9": { w: 1280, h: 720  },
  "9:16": { w: 720,  h: 1280 },
  "3:2":  { w: 1200, h: 800  },
};

/* Sample prompts with fixed seeds for a rich first paint */
const SAMPLES = [
  { prompt: "a bioluminescent forest at night, cinematic, volumetric light", seed: 42,   w: 1024, h: 1024 },
  { prompt: "portrait of a cyberpunk samurai, neon rain", seed: 1337, w: 1024, h: 1024 },
  { prompt: "cozy isometric coffee shop, warm light, 3d render", seed: 777,  w: 1024, h: 1024 },
  { prompt: "surreal floating islands, dreamy pastel sky", seed: 2024, w: 1024, h: 1024 },
];

/* ---- State ---- */
let activeStyle = null;      // index into STYLES, or null
let activeRatio = "1:1";
let currentUrl = null;       // url of the image currently shown
let currentPrompt = "";      // prompt used for current image

/* ---- Elements ---- */
const els = {
  prompt:   $("#prompt"),
  styles:   $("#styles"),
  ratios:   $("#ratios"),
  seed:     $("#seed"),
  randomize:$("#randomize"),
  generate: $("#generate"),
  frame:    $("#frame"),
  skel:     $("#skel"),
  result:   $("#result"),
  errBox:   $("#errBox"),
  retry:    $("#retry"),
  badge:    $("#badge"),
  download: $("#download"),
  copyPrompt:$("#copyPrompt"),
  regen:    $("#regen"),
  gallery:  $("#gallery"),
  toastHost:$("#toastHost"),
};

/* ---- URL builder ---- */
function buildUrl(prompt, seed, w, h) {
  let full = prompt.trim();
  if (activeStyle !== null) full += ", " + STYLES[activeStyle].words;
  const enc = encodeURIComponent(full);
  return `https://image.pollinations.ai/prompt/${enc}?width=${w}&height=${h}&seed=${seed}&nologo=true&model=flux`;
}

/* ---- Toast ---- */
function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  els.toastHost.appendChild(t);
  setTimeout(() => {
    t.style.transition = "opacity .35s ease, transform .35s ease";
    t.style.opacity = "0";
    t.style.transform = "translateY(10px)";
    setTimeout(() => t.remove(), 380);
  }, 2400);
}

/* ---- Build style chips ---- */
STYLES.forEach((s, i) => {
  const c = document.createElement("button");
  c.type = "button";
  c.className = "chip";
  c.textContent = s.name;
  c.addEventListener("click", () => {
    if (activeStyle === i) {
      activeStyle = null;
      c.classList.remove("active");
    } else {
      activeStyle = i;
      [...els.styles.children].forEach((x) => x.classList.remove("active"));
      c.classList.add("active");
    }
  });
  els.styles.appendChild(c);
});

/* ---- Build aspect-ratio segmented control ---- */
Object.keys(RATIOS).forEach((r) => {
  const seg = document.createElement("button");
  seg.type = "button";
  seg.className = "seg" + (r === activeRatio ? " active" : "");
  seg.textContent = r;
  seg.addEventListener("click", () => {
    activeRatio = r;
    [...els.ratios.children].forEach((x) => x.classList.remove("active"));
    seg.classList.add("active");
    applyFrameRatio(r);
  });
  els.ratios.appendChild(seg);
});

function applyFrameRatio(r) {
  const { w, h } = RATIOS[r];
  els.frame.style.aspectRatio = `${w} / ${h}`;
}

/* ---- Seed helpers ---- */
els.randomize.addEventListener("click", () => {
  els.seed.value = Math.floor(Math.random() * 999999);
  toast("🎲 New seed: " + els.seed.value);
});

/* ---- Loading UI ---- */
function showSkeleton(on) {
  els.skel.classList.toggle("hidden", !on);
  els.errBox.classList.add("hidden");
  if (on) {
    els.result.classList.remove("show");
    els.generate.classList.add("loading");
    els.generate.querySelector(".gen-label").textContent = "Generating…";
  } else {
    els.generate.classList.remove("loading");
    els.generate.querySelector(".gen-label").textContent = "Generate";
  }
}

function showError() {
  els.skel.classList.add("hidden");
  els.errBox.classList.remove("hidden");
  els.generate.classList.remove("loading");
  els.generate.querySelector(".gen-label").textContent = "Generate";
}

/* ---- Add an item to the gallery (newest first) ---- */
function addToGallery(url, prompt) {
  const card = document.createElement("div");
  card.className = "gcard reveal";
  card.innerHTML = `<img src="${url}" alt="${escapeHtml(prompt)}" loading="lazy">
    <div class="cap">${escapeHtml(prompt)}</div>`;
  attachImgRetry(card.querySelector("img"), url);
  card.addEventListener("click", () => {
    els.prompt.value = prompt;
    currentUrl = url;
    currentPrompt = prompt;
    showSkeleton(true);
    swapResult(url, prompt, false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  els.gallery.insertBefore(card, els.gallery.firstChild);
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* Retry a gallery <img> a few times on transient Pollinations errors */
function attachImgRetry(img, url, tries = 5, delayMs = 3500) {
  let n = 0;
  img.addEventListener("error", () => {
    n++;
    if (n < tries) setTimeout(() => { img.src = url + "&_r=" + n; }, delayMs);
  });
}

/* ---- Robust image loader: retries on Pollinations hiccups ----
   Pollinations occasionally returns a transient error under load; the same
   request usually succeeds on a retry. We re-request with a throwaway `_r`
   param so a cached error response isn't reused. Seed stays fixed, so the
   final image is identical. */
function loadImage(url, { onload, onerror, tries = 5, delayMs = 3500 } = {}) {
  let attempt = 0;
  const tryLoad = () => {
    const img = new Image();
    img.onload = () => onload && onload(img.src);
    img.onerror = () => {
      attempt++;
      if (attempt < tries) setTimeout(tryLoad, delayMs);
      else if (onerror) onerror();
    };
    img.src = attempt === 0 ? url : url + "&_r=" + attempt;
  };
  tryLoad();
}

/* ---- Swap a URL into the main frame ---- */
function swapResult(url, prompt, pushPrevToGallery) {
  const prevUrl = currentUrl;
  const prevPrompt = currentPrompt;
  loadImage(url, {
    onload: (loadedUrl) => {
      if (pushPrevToGallery && prevUrl && prevUrl !== url) {
        addToGallery(prevUrl, prevPrompt);
      }
      els.result.src = loadedUrl;
      els.result.classList.add("show");
      showSkeleton(false);
      currentUrl = url;
      currentPrompt = prompt;
    },
    onerror: showError,
  });
}

/* ---- Generate ---- */
function generate() {
  const prompt = els.prompt.value.trim();
  if (!prompt) { toast("Enter a prompt first"); return; }
  const seed = parseInt(els.seed.value || "0", 10);
  const { w, h } = RATIOS[activeRatio];
  els.badge.textContent = `${w} × ${h}`;
  applyFrameRatio(activeRatio);
  const url = buildUrl(prompt, seed, w, h);
  showSkeleton(true);
  swapResult(url, prompt, true);
}

els.generate.addEventListener("click", generate);
els.regen.addEventListener("click", () => {
  els.seed.value = Math.floor(Math.random() * 999999);
  generate();
});
els.retry.addEventListener("click", generate);

/* ---- Toolbar: download / copy ---- */
els.download.addEventListener("click", async () => {
  if (!currentUrl) { toast("Nothing to download yet"); return; }
  try {
    const res = await fetch(currentUrl);
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "lumina-" + Date.now() + ".jpg";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
    toast("⬇ Image downloaded");
  } catch {
    window.open(currentUrl, "_blank");
    toast("Opened image in new tab");
  }
});

els.copyPrompt.addEventListener("click", async () => {
  const text = currentPrompt || els.prompt.value.trim();
  try {
    await navigator.clipboard.writeText(text);
    toast("⧉ Prompt copied");
  } catch {
    toast("Copy failed — select manually");
  }
});

/* ---- Ctrl/Cmd + Enter to generate ---- */
els.prompt.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") generate();
});

/* ============================================================
   Preload: main result + 4 gallery samples on page load
   ============================================================ */
(function preload() {
  // Gallery samples
  SAMPLES.forEach((s) => {
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(s.prompt)}?width=${s.w}&height=${s.h}&seed=${s.seed}&nologo=true&model=flux`;
    const card = document.createElement("div");
    card.className = "gcard";
    card.innerHTML = `<img src="${url}" alt="${escapeHtml(s.prompt)}" loading="eager">
      <div class="cap">${escapeHtml(s.prompt)}</div>`;
    attachImgRetry(card.querySelector("img"), url);
    card.addEventListener("click", () => {
      els.prompt.value = s.prompt;
      showSkeleton(true);
      swapResult(url, s.prompt, false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    els.gallery.appendChild(card);
  });

  // Main result — use the hero sample prompt
  const mainPrompt = "a bioluminescent forest at night, cinematic, volumetric light, glowing mushrooms, mist, ultra detailed";
  const mainUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(mainPrompt)}?width=1024&height=1024&seed=42&nologo=true&model=flux`;
  els.badge.textContent = "1024 × 1024";
  showSkeleton(true);
  swapResult(mainUrl, mainPrompt, false);
})();
