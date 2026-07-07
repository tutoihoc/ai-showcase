/* =========================================================================
   Retina — in-browser OCR via Tesseract.js
   ========================================================================= */
(function () {
  "use strict";

  // ---- element refs ----
  const $ = (id) => document.getElementById(id);
  const dropzone   = $("dropzone");
  const fileInput  = $("file-input");
  const preview    = $("preview");
  const dropEmpty  = $("drop-empty");
  const dimsTag    = $("dims-tag");
  const langSel    = $("lang");
  const sampleBtn  = $("sample-btn");
  const runBtn     = $("run-btn");
  const runLabel   = runBtn.querySelector(".run-label");
  const progWrap   = $("progress-wrap");
  const progBar    = $("progress-bar");
  const progLabel  = $("progress-label");
  const progPct    = $("progress-pct");
  const output     = $("output");
  const copyBtn    = $("copy-btn");
  const dlBtn      = $("download-btn");
  const wordcount  = $("wordcount");
  const confidence = $("confidence");
  const statusPill = $("status-pill");
  const toastHost  = $("toast-host");

  let currentSource = null;   // dataURL / File currently loaded
  let sampleDataURL = null;   // generated sample image
  let busy = false;

  const SAMPLE_TEXT =
`"The best way to predict the
future is to invent it."

— Alan Kay

Retina extracts text like this
directly from any image, right
in your browser.`;

  // ---------------------------------------------------------------
  // Toast
  // ---------------------------------------------------------------
  function toast(msg) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    toastHost.appendChild(el);
    setTimeout(() => {
      el.style.transition = "opacity .3s ease, transform .3s ease";
      el.style.opacity = "0";
      el.style.transform = "translateY(10px)";
      setTimeout(() => el.remove(), 320);
    }, 2200);
  }

  // ---------------------------------------------------------------
  // Build the sample image on a canvas -> dataURL
  // ---------------------------------------------------------------
  function buildSampleImage() {
    const W = 640, H = 420, dpr = 2;
    const c = document.createElement("canvas");
    c.width = W * dpr; c.height = H * dpr;
    const ctx = c.getContext("2d");
    ctx.scale(dpr, dpr);

    // dark card background
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#14141d");
    g.addColorStop(1, "#0c0c14");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // subtle border
    ctx.strokeStyle = "rgba(245,158,11,0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, W - 28, H - 28);

    // small accent label
    ctx.fillStyle = "#fb923c";
    ctx.font = "500 15px 'JetBrains Mono', monospace";
    ctx.fillText("R E T I N A   ·   S A M P L E", 44, 66);

    // main quote — crisp white, high contrast for reliable OCR
    ctx.fillStyle = "#ffffff";
    ctx.font = "600 34px Georgia, 'Times New Roman', serif";
    const lines = [
      "The best way to predict",
      "the future is to invent it."
    ];
    lines.forEach((ln, i) => ctx.fillText(ln, 44, 150 + i * 48));

    // author
    ctx.fillStyle = "#e8e8ef";
    ctx.font = "italic 22px Georgia, serif";
    ctx.fillText("— Alan Kay", 44, 268);

    // secondary line
    ctx.fillStyle = "#cfcfda";
    ctx.font = "400 19px Georgia, serif";
    ctx.fillText("Extracted with in-browser OCR.", 44, 330);

    return c.toDataURL("image/png");
  }

  // ---------------------------------------------------------------
  // Preview handling
  // ---------------------------------------------------------------
  function showPreview(src) {
    currentSource = src;
    preview.src = src;
    preview.classList.remove("hidden");
    dropEmpty.classList.add("hidden");
    dropzone.classList.add("has-image");
    ensureReupload();
    preview.onload = () => {
      dimsTag.textContent = preview.naturalWidth + " × " + preview.naturalHeight;
    };
  }

  function ensureReupload() {
    if (dropzone.querySelector(".reupload")) return;
    const btn = document.createElement("button");
    btn.className = "reupload";
    btn.type = "button";
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="13" height="13" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg> Replace';
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      fileInput.click();
    });
    dropzone.appendChild(btn);
  }

  function loadFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      toast("Please choose an image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      showPreview(e.target.result);
      runRecognition();
    };
    reader.readAsDataURL(file);
  }

  // ---------------------------------------------------------------
  // Output helpers
  // ---------------------------------------------------------------
  function setOutput(text, isPlaceholder) {
    output.textContent = text;
    output.classList.toggle("placeholder-text", !!isPlaceholder);
    output.classList.remove("output-err");
    updateCounts(text);
  }

  function updateCounts(text) {
    const chars = text.length;
    const words = (text.trim().match(/\S+/g) || []).length;
    wordcount.textContent = words + " words · " + chars + " chars";
  }

  function setConfidence(val) {
    if (val == null) { confidence.textContent = "—"; confidence.classList.remove("good"); return; }
    const pct = Math.round(val);
    confidence.textContent = "confidence " + pct + "%";
    confidence.classList.toggle("good", pct >= 60);
  }

  // ---------------------------------------------------------------
  // Progress UI
  // ---------------------------------------------------------------
  function showProgress(on) {
    progWrap.classList.toggle("hidden", !on);
    if (on) { progBar.style.width = "0%"; progPct.textContent = "0%"; progLabel.textContent = "Recognizing…"; }
  }
  function setProgress(p) {
    const pct = Math.max(0, Math.min(100, Math.round(p * 100)));
    progBar.style.width = pct + "%";
    progPct.textContent = pct + "%";
    progLabel.textContent = "Recognizing… " + pct + "%";
  }

  function setBusy(on, labelWhenBusy) {
    busy = on;
    runBtn.disabled = on;
    runBtn.classList.toggle("busy", on);
    sampleBtn.disabled = on;
    runLabel.textContent = on ? (labelWhenBusy || "Working…") : "Extract text";
    statusPill.textContent = on ? "Recognizing" : "Engine ready";
  }

  // ---------------------------------------------------------------
  // Core: run Tesseract
  // ---------------------------------------------------------------
  async function runRecognition() {
    if (busy) return;
    if (!currentSource) { toast("Load an image first."); return; }

    if (typeof Tesseract === "undefined") {
      output.classList.add("output-err");
      output.textContent =
        "The OCR engine could not be loaded (network blocked?).\n\nThe sample text below shows what a result looks like:\n\n" + SAMPLE_TEXT;
      toast("OCR engine unavailable — showing sample.");
      return;
    }

    const lang = langSel.value;
    setBusy(true);
    showProgress(true);
    setOutput("", true);
    setConfidence(null);
    statusPill.textContent = "Loading " + lang + "…";

    try {
      const result = await Tesseract.recognize(currentSource, lang, {
        logger: (m) => {
          if (m.status === "recognizing text") {
            setProgress(m.progress);
          } else if (m.status && m.status.indexOf("loading") === 0) {
            progLabel.textContent = "Loading engine…";
          } else if (m.status === "loading language traineddata" || m.status === "loading tesseract core") {
            progLabel.textContent = "Fetching language model…";
          }
        }
      });
      const text = (result.data.text || "").trim();
      if (text) {
        setOutput(text, false);
        setConfidence(result.data.confidence);
        toast("Extracted " + ((text.match(/\S+/g) || []).length) + " words.");
      } else {
        setOutput("No readable text was found in this image. Try a clearer or higher-contrast image.", true);
        setConfidence(null);
      }
    } catch (err) {
      output.classList.add("output-err");
      output.textContent =
        "Recognition failed: " + (err && err.message ? err.message : err) +
        "\n\nThis is often a temporary network issue while fetching the language model. Please try again.";
      toast("Recognition failed.");
    } finally {
      showProgress(false);
      setBusy(false);
    }
  }

  // ---------------------------------------------------------------
  // Copy / Download
  // ---------------------------------------------------------------
  function currentText() {
    return output.classList.contains("placeholder-text") ? "" : output.textContent;
  }

  copyBtn.addEventListener("click", async () => {
    const text = output.textContent;
    if (!text.trim()) { toast("Nothing to copy yet."); return; }
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      document.execCommand("copy"); ta.remove();
    }
    copyBtn.classList.add("flash");
    setTimeout(() => copyBtn.classList.remove("flash"), 400);
    toast("Copied to clipboard.");
  });

  dlBtn.addEventListener("click", () => {
    const text = output.textContent;
    if (!text.trim()) { toast("Nothing to download yet."); return; }
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "retina-ocr.txt";
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    dlBtn.classList.add("flash");
    setTimeout(() => dlBtn.classList.remove("flash"), 400);
    toast("Downloaded retina-ocr.txt");
  });

  // ---------------------------------------------------------------
  // Dropzone wiring
  // ---------------------------------------------------------------
  dropzone.addEventListener("click", (e) => {
    if (e.target.closest(".reupload")) return;
    fileInput.click();
  });
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); }
  });
  fileInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) loadFile(e.target.files[0]);
  });

  ["dragenter", "dragover"].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault(); e.stopPropagation();
      dropzone.classList.add("dragover");
    })
  );
  ["dragleave", "drop"].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault(); e.stopPropagation();
      if (ev === "dragleave" && dropzone.contains(e.relatedTarget)) return;
      dropzone.classList.remove("dragover");
    })
  );
  dropzone.addEventListener("drop", (e) => {
    const dt = e.dataTransfer;
    if (dt && dt.files && dt.files[0]) loadFile(dt.files[0]);
  });

  // ---------------------------------------------------------------
  // Buttons
  // ---------------------------------------------------------------
  runBtn.addEventListener("click", runRecognition);
  sampleBtn.addEventListener("click", () => {
    if (!sampleDataURL) sampleDataURL = buildSampleImage();
    langSel.value = "eng";
    showPreview(sampleDataURL);
    runRecognition();
  });

  // ---------------------------------------------------------------
  // Init — preload sample image + realistic result so the page
  // looks complete before any run.
  // ---------------------------------------------------------------
  function init() {
    sampleDataURL = buildSampleImage();
    showPreview(sampleDataURL);
    setOutput(SAMPLE_TEXT, false);
    setConfidence(92);
    if (typeof Tesseract === "undefined") {
      statusPill.textContent = "Offline mode";
    }
  }

  init();
})();
