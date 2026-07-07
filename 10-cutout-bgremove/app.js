// Cutout — in-browser background remover
// @imgly/background-removal is imported lazily on first "Remove" click.

const SAMPLE_URL = "https://images.unsplash.com/photo-1503023345310-bd7c1de61c7d?w=800&q=80";
// A pre-baked cutout of the sample so the before/after works on first paint.
const SAMPLE_AFTER = "sample-after.png";

// ---- DOM refs ----
const beforeImg   = document.getElementById("beforeImg");
const afterImg    = document.getElementById("afterImg");
const compare     = document.getElementById("compare");
const beforeClip  = document.getElementById("beforeClip");
const divider     = document.getElementById("divider");
const handle      = document.getElementById("handle");

const dropzone    = document.getElementById("dropzone");
const fileInput   = document.getElementById("fileInput");
const sampleBtn   = document.getElementById("sampleBtn");
const removeBtn   = document.getElementById("removeBtn");
const downloadBtn = document.getElementById("downloadBtn");

const overlay     = document.getElementById("progressOverlay");
const progText    = document.getElementById("progressText");
const progFill    = document.getElementById("progressFill");
const progPct     = document.getElementById("progressPct");

const statusLine  = document.getElementById("statusLine");
const statusPill  = document.getElementById("statusPill");
const toastHost   = document.getElementById("toastHost");

// ---- State ----
let sourceImage = SAMPLE_URL;   // current input (URL or object URL)
let resultBlob  = null;         // last cutout blob
let busy        = false;

// ============================================================
//  Toast
// ============================================================
function toast(msg) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  toastHost.appendChild(el);
  setTimeout(() => {
    el.style.transition = "opacity .3s ease, transform .3s ease";
    el.style.opacity = "0";
    el.style.transform = "translateY(8px)";
    setTimeout(() => el.remove(), 320);
  }, 2400);
}

function setStatus(text, kind = "") {
  statusLine.textContent = text;
  statusLine.className = "statusline mono muted mt16" + (kind ? " " + kind : "");
}

// ============================================================
//  Divider drag (mouse + touch)
// ============================================================
let dragging = false;

function setDivider(pct) {
  pct = Math.max(0, Math.min(100, pct));
  divider.style.left = pct + "%";
  beforeClip.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
}

function pointerToPct(clientX) {
  const rect = compare.getBoundingClientRect();
  return ((clientX - rect.left) / rect.width) * 100;
}

function onMove(clientX) {
  if (!dragging) return;
  setDivider(pointerToPct(clientX));
}

compare.addEventListener("mousedown", (e) => {
  dragging = true;
  onMove(e.clientX);
  e.preventDefault();
});
window.addEventListener("mousemove", (e) => onMove(e.clientX));
window.addEventListener("mouseup", () => { dragging = false; });

compare.addEventListener("touchstart", (e) => {
  dragging = true;
  onMove(e.touches[0].clientX);
}, { passive: true });
window.addEventListener("touchmove", (e) => {
  if (dragging && e.touches[0]) onMove(e.touches[0].clientX);
}, { passive: true });
window.addEventListener("touchend", () => { dragging = false; });

// Keyboard support on the handle
handle.addEventListener("keydown", (e) => {
  const cur = parseFloat(divider.style.left) || 50;
  if (e.key === "ArrowLeft")  { setDivider(cur - 4); e.preventDefault(); }
  if (e.key === "ArrowRight") { setDivider(cur + 4); e.preventDefault(); }
});

// ============================================================
//  Load an image into the viewer
// ============================================================
function loadInto(url, { isSample = false } = {}) {
  sourceImage = url;
  beforeImg.src = url;
  // For the built-in sample, show the pre-baked cutout so the comparison is
  // meaningful immediately. For user images, mirror the source until a real run.
  afterImg.src  = isSample ? SAMPLE_AFTER : url;
  resultBlob = null;
  downloadBtn.disabled = true;
  setDivider(isSample ? 46 : 50);
  removeBtn.disabled = false;
  setStatus(isSample ? "Sample already cut out · drag the divider to compare"
                     : "Image loaded · click Remove Background");
}

// ============================================================
//  File handling
// ============================================================
function handleFile(file) {
  if (!file || !file.type.startsWith("image/")) {
    toast("Please choose an image file");
    return;
  }
  const url = URL.createObjectURL(file);
  loadInto(url);
  toast("Image loaded");
}

dropzone.addEventListener("click", () => fileInput.click());
dropzone.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); }
});
fileInput.addEventListener("change", (e) => {
  if (e.target.files[0]) handleFile(e.target.files[0]);
});

["dragenter", "dragover"].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add("drag"); })
);
["dragleave", "drop"].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove("drag"); })
);
dropzone.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files[0];
  if (file) handleFile(file);
});

// ============================================================
//  Sample
// ============================================================
sampleBtn.addEventListener("click", () => {
  loadInto(SAMPLE_URL, { isSample: true });
  toast("Sample image loaded");
});

// ============================================================
//  Remove background
// ============================================================
function showProgress(show) {
  overlay.classList.toggle("hidden", !show);
}
function setProgress(text, pct) {
  progText.textContent = text;
  if (pct != null) {
    const p = Math.round(pct);
    progFill.style.width = p + "%";
    progPct.textContent = p + "%";
  }
}

removeBtn.addEventListener("click", async () => {
  if (busy) return;
  busy = true;
  removeBtn.disabled = true;
  sampleBtn.disabled = true;
  statusPill.textContent = "processing…";
  setStatus("Removing background…", "working");
  showProgress(true);
  setProgress("Loading model…", 0);

  try {
    // Lazy import ONLY when needed
    const { removeBackground } = await import(
      "https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm"
    );

    const blob = await removeBackground(sourceImage, {
      progress: (key, cur, tot) => {
        const pct = tot ? (cur / tot) * 100 : 0;
        const label = key && key.startsWith("fetch")
          ? "Loading model…"
          : "Removing background…";
        setProgress(`${label} ${Math.round(pct)}%`, pct);
      },
    });

    resultBlob = blob;
    const outUrl = URL.createObjectURL(blob);
    afterImg.src = outUrl;
    downloadBtn.disabled = false;

    // Reveal the result: slide the divider left so the cutout is visible
    setDivider(30);
    setStatus("Done · background removed. Drag to compare or download the PNG.");
    statusPill.textContent = "on-device · ready";
    toast("Background removed");
  } catch (err) {
    console.error(err);
    // Friendly fallback — keep the sample comparison visible
    setStatus("Couldn't load the model (offline or unsupported browser). Sample preview kept.", "error");
    statusPill.textContent = "model unavailable";
    toast("Model unavailable — showing preview");
  } finally {
    showProgress(false);
    busy = false;
    removeBtn.disabled = false;
    sampleBtn.disabled = false;
  }
});

// ============================================================
//  Download
// ============================================================
downloadBtn.addEventListener("click", () => {
  if (!resultBlob) return;
  const url = URL.createObjectURL(resultBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "cutout.png";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("PNG downloaded");
});

// ============================================================
//  Init — preload sample so first paint looks complete
// ============================================================
(function init() {
  loadInto(SAMPLE_URL, { isSample: true });
  beforeImg.addEventListener("error", () => {
    setStatus("Sample image couldn't load — drop your own photo to begin.", "error");
  });
})();
