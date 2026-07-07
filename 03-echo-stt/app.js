/* ============================================================
   Echo — live speech to text
   ============================================================ */
(() => {
  "use strict";

  // ---- Elements ----
  const $ = (id) => document.getElementById(id);
  const micBtn      = $("micBtn");
  const micHint     = $("micHint");
  const toggleBtn   = $("toggleBtn");
  const toggleLabel = $("toggleLabel");
  const toggleIc    = $("toggleIc");
  const langSel     = $("lang");
  const transcript  = $("transcript");
  const finalEl     = $("finalText");
  const interimEl   = $("interimText");
  const wordCountEl = $("wordCount");
  const timerEl     = $("timer");
  const statusText  = $("statusText");
  const statusDot   = $("statusDot");
  const liveChip    = $("liveChip");
  const noticeEl    = $("notice");
  const copyBtn     = $("copyBtn");
  const clearBtn    = $("clearBtn");
  const downloadBtn = $("downloadBtn");
  const toastHost   = $("toastHost");
  const canvas      = $("viz");
  const ctx         = canvas.getContext("2d");

  // ---- State ----
  let finalText   = "";
  let listening   = false;
  let demoMode    = false;
  let recognition = null;
  let audioCtx    = null;
  let analyser    = null;
  let micStream   = null;
  let rafId       = null;
  let timerId     = null;
  let startTime   = 0;
  let elapsedBase = 0;   // ms accumulated across sessions
  let demoTimer   = null;

  const SAMPLE =
    "Echo turns your voice into text the moment you speak. " +
    "It runs entirely in your browser, so nothing is uploaded and nothing is stored on a server. " +
    "Choose a language, tap the glowing microphone, and watch each sentence appear in real time. " +
    "When you are done, copy the transcript, download it as a text file, or clear it and start again.";

  const SUPPORTED = "webkitSpeechRecognition" in window || "SpeechRecognition" in window;

  // ---- Helpers ----
  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    toastHost.appendChild(t);
    setTimeout(() => {
      t.style.transition = "opacity .35s ease, transform .35s ease";
      t.style.opacity = "0";
      t.style.transform = "translateY(10px)";
      setTimeout(() => t.remove(), 360);
    }, 2200);
  }

  function fullText() {
    return (finalText + " " + interimEl.textContent).trim();
  }

  function updateWordCount() {
    const txt = fullText();
    const n = txt ? txt.split(/\s+/).filter(Boolean).length : 0;
    wordCountEl.textContent = n;
  }

  function renderTranscript() {
    finalEl.textContent = finalText;
    transcript.classList.toggle("empty", !finalText && !interimEl.textContent);
    // keep caret while listening
    let caret = transcript.querySelector(".caret");
    if (listening && !caret) {
      caret = document.createElement("span");
      caret.className = "caret";
      transcript.appendChild(caret);
    } else if (!listening && caret) {
      caret.remove();
    }
    transcript.scrollTop = transcript.scrollHeight;
    updateWordCount();
  }

  function setStatus(text, active) {
    statusText.textContent = text;
    statusDot.style.background = active ? "var(--accent-2)" : "var(--ink-mute)";
    statusDot.style.boxShadow = active ? "0 0 10px var(--accent-2)" : "none";
  }

  function fmtTime(ms) {
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    return String(m).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  }

  function startTimer() {
    startTime = Date.now();
    timerId = setInterval(() => {
      timerEl.textContent = fmtTime(elapsedBase + (Date.now() - startTime));
    }, 250);
  }
  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
    if (startTime) { elapsedBase += Date.now() - startTime; startTime = 0; }
  }

  // ---- Visualizer ----
  const BAR_COUNT = 48;
  let idlePhase = 0;

  function drawIdle() {
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    idlePhase += 0.04;
    const gap = 3;
    const bw = (w - gap * (BAR_COUNT - 1)) / BAR_COUNT;
    const mid = h / 2;
    for (let i = 0; i < BAR_COUNT; i++) {
      // gentle flat neon baseline with a soft breathing wave
      const wave = Math.sin(idlePhase + i * 0.35) * 3;
      const bh = 3 + Math.abs(wave);
      const x = i * (bw + gap);
      paintBar(x, mid - bh / 2, bw, bh, 0.35);
    }
    if (!listening) rafId = requestAnimationFrame(drawIdle);
  }

  function drawLive() {
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const gap = 3;
    const bw = (w - gap * (BAR_COUNT - 1)) / BAR_COUNT;
    const mid = h / 2;

    let data;
    if (analyser) {
      data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(data);
    }

    for (let i = 0; i < BAR_COUNT; i++) {
      let amp;
      if (analyser) {
        const idx = Math.floor((i / BAR_COUNT) * (data.length * 0.7));
        amp = data[idx] / 255;
      } else {
        // demo-mode synthetic levels
        amp = 0.15 + Math.abs(Math.sin(idlePhase + i * 0.4)) * 0.55 * Math.random();
      }
      idlePhase += 0.0005;
      const bh = Math.max(3, amp * (h * 0.9));
      const x = i * (bw + gap);
      paintBar(x, mid - bh / 2, bw, bh, 0.55 + amp * 0.45);
    }
    if (listening) rafId = requestAnimationFrame(drawLive);
  }

  function paintBar(x, y, w, h, alpha) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, `rgba(45,212,191,${alpha})`);
    g.addColorStop(1, `rgba(16,185,129,${alpha})`);
    ctx.fillStyle = g;
    const r = Math.min(w / 2, 3);
    roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function resizeCanvas() {
    // draw in CSS pixels; keep canvas backing store 1:1 with layout width
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width));
    canvas.height = 96;
  }

  // ---- Audio (mic level) ----
  async function startAudio() {
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = audioCtx.createMediaStreamSource(micStream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.75;
      src.connect(analyser);
      return true;
    } catch (e) {
      return false;
    }
  }

  function stopAudio() {
    if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
    if (audioCtx)  { audioCtx.close().catch(() => {}); audioCtx = null; }
    analyser = null;
  }

  // ---- Speech recognition ----
  function buildRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new SR();
    r.continuous = true;
    r.interimResults = true;
    r.lang = langSel.value;

    r.onresult = (ev) => {
      let interim = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) {
          finalText = (finalText + " " + res[0].transcript.trim()).trim() + " ";
        } else {
          interim += res[0].transcript;
        }
      }
      interimEl.textContent = interim;
      renderTranscript();
    };

    r.onerror = (ev) => {
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
        showNotice("Microphone access was blocked. Running a live <b>demo</b> instead — enable the mic and reload to dictate for real.");
        stopListening();
        startDemo();
      } else if (ev.error === "no-speech") {
        // ignore, will keep going
      }
    };

    r.onend = () => {
      // Chrome sometimes ends the session; restart if still listening
      if (listening && !demoMode) {
        try { r.start(); } catch (e) {}
      }
    };
    return r;
  }

  // ---- Start / Stop ----
  async function startListening() {
    if (listening) return;
    if (!SUPPORTED) {
      showNotice("This browser doesn't support the Web Speech API. Running a live <b>demo</b> — try Chrome or Edge to dictate for real.");
      startDemo();
      return;
    }

    const gotAudio = await startAudio();
    if (!gotAudio) {
      showNotice("Microphone access was blocked. Running a live <b>demo</b> instead — enable the mic and reload to dictate for real.");
      startDemo();
      return;
    }

    hideNotice();
    listening = true;
    demoMode = false;
    setUIListening(true);

    recognition = buildRecognition();
    try { recognition.start(); } catch (e) {}

    startTimer();
    cancelAnimationFrame(rafId);
    drawLive();
  }

  function stopListening() {
    if (!listening) return;
    listening = false;
    setUIListening(false);
    if (recognition) { try { recognition.stop(); } catch (e) {} recognition = null; }
    stopAudio();
    stopTimer();
    interimEl.textContent = "";
    renderTranscript();
    cancelAnimationFrame(rafId);
    drawIdle();
  }

  function toggle() {
    if (listening) stopListening();
    else startListening();
  }

  // ---- Demo mode ----
  function startDemo() {
    if (listening) return;
    listening = true;
    demoMode = true;
    analyser = null;               // synthetic bars
    finalText = "";
    interimEl.textContent = "";
    renderTranscript();
    setUIListening(true);
    startTimer();
    cancelAnimationFrame(rafId);
    drawLive();

    const words = SAMPLE.split(" ");
    let i = 0;
    demoTimer = setInterval(() => {
      if (i >= words.length || !listening) {
        clearInterval(demoTimer); demoTimer = null;
        if (listening) stopListening();
        return;
      }
      finalText = (finalText + " " + words[i]).trim() + " ";
      i++;
      renderTranscript();
    }, 190);
  }

  // ---- UI state ----
  function setUIListening(on) {
    micBtn.classList.toggle("listening", on);
    liveChip.classList.toggle("hidden", !on);
    micHint.textContent = on ? "Listening… speak now" : "Tap to start listening";
    toggleLabel.textContent = on ? "Stop listening" : "Start listening";
    toggleBtn.classList.toggle("is-stop", on);
    micBtn.setAttribute("aria-label", on ? "Stop listening" : "Start listening");
    setStatus(on ? (demoMode ? "Demo running" : "Listening") : "Ready", on);
    toggleIc.innerHTML = on
      ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>'
      : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M5 10v1a7 7 0 0 0 14 0v-1"/><line x1="12" y1="19" x2="12" y2="22"/></svg>';
  }

  function showNotice(html) { noticeEl.innerHTML = html; noticeEl.classList.remove("hidden"); }
  function hideNotice() { noticeEl.classList.add("hidden"); }

  // ---- Actions ----
  copyBtn.addEventListener("click", async () => {
    const txt = fullText();
    if (!txt) { toast("Nothing to copy yet"); return; }
    try {
      await navigator.clipboard.writeText(txt);
      toast("Transcript copied to clipboard");
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = txt; document.body.appendChild(ta); ta.select();
      document.execCommand("copy"); ta.remove();
      toast("Transcript copied to clipboard");
    }
  });

  clearBtn.addEventListener("click", () => {
    finalText = "";
    interimEl.textContent = "";
    elapsedBase = 0;
    if (!listening) { timerEl.textContent = "00:00"; startTime = 0; }
    renderTranscript();
    toast("Transcript cleared");
  });

  downloadBtn.addEventListener("click", () => {
    const txt = fullText();
    if (!txt) { toast("Nothing to download yet"); return; }
    const blob = new Blob([txt], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "echo-transcript.txt";
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    toast("Downloaded echo-transcript.txt");
  });

  micBtn.addEventListener("click", toggle);
  toggleBtn.addEventListener("click", toggle);

  langSel.addEventListener("change", () => {
    if (listening && recognition && !demoMode) {
      // restart with new language
      stopListening();
      startListening();
    }
    setStatus(listening ? statusText.textContent : "Ready", listening);
  });

  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" && e.target.tagName !== "SELECT" && e.target.tagName !== "TEXTAREA") {
      e.preventDefault();
      toggle();
    }
  });

  window.addEventListener("resize", () => {
    resizeCanvas();
    if (!listening) { cancelAnimationFrame(rafId); drawIdle(); }
  });

  // ---- Init ----
  function init() {
    resizeCanvas();
    // Preload sample transcript so first paint looks full
    finalText = SAMPLE + " ";
    renderTranscript();
    setStatus("Ready", false);
    if (!SUPPORTED) {
      setStatus("Demo mode", false);
    }
    drawIdle();
  }

  init();
})();
