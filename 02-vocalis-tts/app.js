/* ============================================================
   VOCALIS — Neural Text to Speech
   Web Speech API studio. Self-contained, no build step.
   ============================================================ */
(function () {
  "use strict";

  var synth = window.speechSynthesis;

  // ---- DOM ----
  var $ = function (id) { return document.getElementById(id); };
  var textEl    = $("ttsText");
  var overlay   = $("editorOverlay");
  var voiceSel  = $("voiceSelect");
  var pitchEl   = $("pitch"),  pitchVal  = $("pitchVal");
  var rateEl    = $("rate"),   rateVal   = $("rateVal");
  var volEl     = $("volume"), volVal    = $("volumeVal");
  var playBtn   = $("playBtn"), pauseBtn = $("pauseBtn"), stopBtn = $("stopBtn");
  var copyBtn   = $("copyBtn");
  var charCount = $("charCount");
  var statusText= $("statusText");
  var presetRow = $("presetRow");
  var waveBadge = $("waveBadge");
  var toastHost = $("toastHost");

  var voices = [];
  var utterance = null;
  var isPaused = false;

  /* ---------- Slider badges ---------- */
  function bindSlider(el, out, digits) {
    var fmt = function () { out.textContent = Number(el.value).toFixed(digits); };
    el.addEventListener("input", fmt);
    fmt();
  }
  bindSlider(pitchEl, pitchVal, 1);
  bindSlider(rateEl,  rateVal,  1);
  bindSlider(volEl,   volVal,   2);

  /* ---------- Char count ---------- */
  function updateCount() { charCount.textContent = textEl.value.length + " chars"; }
  textEl.addEventListener("input", updateCount);
  updateCount();

  /* ---------- Voices ---------- */
  var DEMO_VOICES = [
    { name: "Aria (US English)",     lang: "en-US" },
    { name: "Daniel (British)",      lang: "en-GB" },
    { name: "Sofia (Spanish)",       lang: "es-ES" },
    { name: "Léa (French)",          lang: "fr-FR" },
    { name: "Kenji (Japanese)",      lang: "ja-JP" }
  ];

  function populateVoices() {
    voices = synth ? synth.getVoices() : [];
    voiceSel.innerHTML = "";

    if (!voices || voices.length === 0) {
      // fallback demo voices — Play still works with default voice
      DEMO_VOICES.forEach(function (v, i) {
        var opt = document.createElement("option");
        opt.value = "__demo__";
        opt.textContent = v.name + " · " + v.lang;
        if (i === 0) opt.selected = true;
        voiceSel.appendChild(opt);
      });
      setStatus("Default voice");
      return;
    }

    // group by language
    var groups = {};
    voices.forEach(function (v, i) {
      var lang = v.lang || "??";
      (groups[lang] = groups[lang] || []).push({ v: v, i: i });
    });

    Object.keys(groups).sort().forEach(function (lang) {
      var og = document.createElement("optgroup");
      og.label = lang;
      groups[lang].forEach(function (entry) {
        var opt = document.createElement("option");
        opt.value = String(entry.i);
        var pretty = entry.v.name.replace(/^(Microsoft|Google|Apple)\s+/i, "").replace(/\s*[-–(].*$/, "").trim() || entry.v.name;
        opt.textContent = pretty + (entry.v.default ? " (default)" : "");
        og.appendChild(opt);
      });
      voiceSel.appendChild(og);
    });

    // prefer an English default
    var def = voices.findIndex(function (v) { return v.default; });
    var en  = voices.findIndex(function (v) { return /^en/i.test(v.lang); });
    voiceSel.value = String(def >= 0 ? def : (en >= 0 ? en : 0));
    setStatus(voices.length + " voices");
  }

  if (synth) {
    populateVoices();
    if (typeof synth.onvoiceschanged !== "undefined") {
      synth.onvoiceschanged = populateVoices;
    }
    // some browsers need a nudge
    setTimeout(populateVoices, 250);
  } else {
    populateVoices();
    setStatus("No speech support");
  }

  function getSelectedVoice() {
    var val = voiceSel.value;
    if (val === "__demo__" || val === "") return null;
    var idx = parseInt(val, 10);
    return (voices && voices[idx]) ? voices[idx] : null;
  }

  /* ---------- Presets ---------- */
  var PRESETS = [
    { name: "Narrator",  pitch: 0.9, rate: 0.95, vol: 1.0 },
    { name: "Newscaster",pitch: 1.0, rate: 1.1,  vol: 1.0 },
    { name: "Storyteller",pitch: 1.1, rate: 0.85, vol: 0.95 },
    { name: "Hype",      pitch: 1.3, rate: 1.35, vol: 1.0 },
    { name: "Calm",      pitch: 0.85,rate: 0.8,  vol: 0.8 }
  ];
  PRESETS.forEach(function (p, i) {
    var chip = document.createElement("button");
    chip.className = "chip" + (i === 1 ? " active" : "");
    chip.type = "button";
    chip.textContent = p.name;
    chip.addEventListener("click", function () {
      Array.prototype.forEach.call(presetRow.querySelectorAll(".chip"), function (c) { c.classList.remove("active"); });
      chip.classList.add("active");
      pitchEl.value = p.pitch; pitchEl.dispatchEvent(new Event("input"));
      rateEl.value  = p.rate;  rateEl.dispatchEvent(new Event("input"));
      volEl.value   = p.vol;   volEl.dispatchEvent(new Event("input"));
    });
    presetRow.appendChild(chip);
  });
  // apply the initially-active "Newscaster" preset values
  (function () {
    var p = PRESETS[1];
    pitchEl.value = p.pitch; pitchEl.dispatchEvent(new Event("input"));
    rateEl.value  = p.rate;  rateEl.dispatchEvent(new Event("input"));
    volEl.value   = p.vol;   volEl.dispatchEvent(new Event("input"));
  })();

  /* ---------- Status ---------- */
  function setStatus(t) { statusText.textContent = t; }

  /* ============================================================
     WAVEFORM VISUALIZER
     ============================================================ */
  var canvas = $("wave");
  var ctx = canvas.getContext("2d");
  var animId = null;
  var active = false;
  var bars = 64;
  var amps = new Array(bars).fill(0);
  var phase = 0;

  function resizeCanvas() {
    var dpr = window.devicePixelRatio || 1;
    var r = canvas.getBoundingClientRect();
    canvas.width  = Math.max(1, Math.floor(r.width  * dpr));
    canvas.height = Math.max(1, Math.floor(r.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", function () { resizeCanvas(); if (!active) drawIdle(); });

  function accentStops(g) {
    g.addColorStop(0, "rgba(168,85,247,0.95)");
    g.addColorStop(1, "rgba(236,72,153,0.95)");
    return g;
  }

  function drawIdle() {
    var r = canvas.getBoundingClientRect();
    var w = r.width, h = r.height, mid = h / 2;
    ctx.clearRect(0, 0, w, h);
    // gentle animated neon resting line
    phase += 0.03;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.shadowBlur = 16;
    ctx.shadowColor = "rgba(168,85,247,0.9)";
    var grad = ctx.createLinearGradient(0, 0, w, 0);
    ctx.strokeStyle = accentStops(grad);
    ctx.beginPath();
    for (var x = 0; x <= w; x += 4) {
      var y = mid + Math.sin(x * 0.03 + phase) * 3.2 * Math.sin(phase * 0.5 + x * 0.005);
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  function drawBars() {
    var r = canvas.getBoundingClientRect();
    var w = r.width, h = r.height, mid = h / 2;
    ctx.clearRect(0, 0, w, h);
    var gap = 3;
    var bw = (w - gap * (bars - 1)) / bars;
    phase += 0.15;
    for (var i = 0; i < bars; i++) {
      // pseudo-random, smoothed amplitude
      var target = (0.25 + 0.75 * Math.abs(Math.sin(i * 0.5 + phase) * Math.cos(i * 0.17 - phase * 0.6)))
                 * (0.5 + Math.random() * 0.5);
      amps[i] += (target - amps[i]) * 0.35;
      var bh = Math.max(2, amps[i] * (h * 0.82));
      var x = i * (bw + gap);
      var y = mid - bh / 2;
      var grad = ctx.createLinearGradient(0, y, 0, y + bh);
      grad.addColorStop(0, "rgba(236,72,153,0.95)");
      grad.addColorStop(1, "rgba(168,85,247,0.85)");
      ctx.fillStyle = grad;
      ctx.shadowBlur = 12;
      ctx.shadowColor = "rgba(168,85,247,0.6)";
      roundRect(ctx, x, y, bw, bh, Math.min(bw / 2, 3));
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function loop() {
    if (active) drawBars(); else drawIdle();
    animId = requestAnimationFrame(loop);
  }

  function startWave() {
    active = true;
    waveBadge.textContent = "SPEAKING";
    waveBadge.classList.add("live");
  }
  function stopWave() {
    active = false;
    for (var i = 0; i < bars; i++) amps[i] = 0;
    waveBadge.textContent = "IDLE";
    waveBadge.classList.remove("live");
  }

  /* ============================================================
     SPEECH
     ============================================================ */
  function escapeHtml(s) {
    return s.replace(/[&<>]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c];
    });
  }

  // build overlay mirror; returns nothing, highlight applied by index range
  function highlightWord(start, len) {
    var full = textEl.value;
    var before = escapeHtml(full.slice(0, start));
    var word   = escapeHtml(full.slice(start, start + len));
    var after  = escapeHtml(full.slice(start + len));
    overlay.innerHTML = before + "<mark>" + word + "</mark>" + after;
    overlay.scrollTop = textEl.scrollTop;
  }
  function clearHighlight() {
    overlay.classList.remove("on");
    overlay.innerHTML = "";
    document.body.classList.remove("speaking");
  }

  function speak() {
    if (!synth) { toast("Speech synthesis not supported in this browser"); return; }
    var text = textEl.value.trim();
    if (!text) { toast("Nothing to speak — type some text first"); return; }

    synth.cancel(); // clear any queued speech

    utterance = new SpeechSynthesisUtterance(textEl.value);
    var v = getSelectedVoice();
    if (v) utterance.voice = v;
    utterance.pitch  = parseFloat(pitchEl.value);
    utterance.rate   = parseFloat(rateEl.value);
    utterance.volume = parseFloat(volEl.value);

    utterance.onstart = function () {
      isPaused = false;
      startWave();
      setStatus("Speaking…");
      setTransport("playing");
      overlay.classList.add("on");
      document.body.classList.add("speaking");
    };
    utterance.onboundary = function (e) {
      if (e.name === "word" || e.charLength) {
        var len = e.charLength || (textEl.value.slice(e.charIndex).match(/^\S+/) || [""])[0].length;
        highlightWord(e.charIndex, len);
      }
    };
    utterance.onend = function () {
      stopWave();
      clearHighlight();
      setStatus("Finished");
      setTransport("idle");
    };
    utterance.onerror = function () {
      stopWave();
      clearHighlight();
      setStatus("Stopped");
      setTransport("idle");
    };

    synth.speak(utterance);
  }

  function setTransport(state) {
    if (state === "playing") {
      playBtn.classList.add("playing");
      playBtn.querySelector("span").textContent = "Playing";
      pauseBtn.disabled = false;
      stopBtn.disabled = false;
      pauseBtn.querySelector("span").textContent = "Pause";
    } else if (state === "paused") {
      pauseBtn.querySelector("span").textContent = "Resume";
    } else { // idle
      playBtn.classList.remove("playing");
      playBtn.querySelector("span").textContent = "Play";
      pauseBtn.disabled = true;
      stopBtn.disabled = true;
      pauseBtn.querySelector("span").textContent = "Pause";
    }
  }

  /* ---------- Transport buttons ---------- */
  playBtn.addEventListener("click", function () {
    if (synth && synth.paused && synth.speaking) {
      synth.resume(); isPaused = false;
      setStatus("Speaking…"); setTransport("playing"); startWave();
    } else {
      speak();
    }
  });

  pauseBtn.addEventListener("click", function () {
    if (!synth) return;
    if (synth.speaking && !synth.paused) {
      synth.pause(); isPaused = true;
      setStatus("Paused"); setTransport("paused"); stopWave();
    } else if (synth.paused) {
      synth.resume(); isPaused = false;
      setStatus("Speaking…"); setTransport("playing"); startWave();
    }
  });

  stopBtn.addEventListener("click", function () {
    if (!synth) return;
    synth.cancel();
    isPaused = false;
    stopWave();
    clearHighlight();
    setStatus("Ready");
    setTransport("idle");
  });

  /* ---------- Copy ---------- */
  copyBtn.addEventListener("click", function () {
    var t = textEl.value;
    function ok() { toast("Text copied to clipboard"); }
    function fail() { toast("Couldn't copy — select and copy manually"); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(ok).catch(function () { legacyCopy(t) ? ok() : fail(); });
    } else {
      legacyCopy(t) ? ok() : fail();
    }
  });
  function legacyCopy(t) {
    try {
      textEl.focus(); textEl.select();
      var done = document.execCommand("copy");
      window.getSelection().removeAllRanges();
      return done;
    } catch (e) { return false; }
  }

  /* ---------- Toast ---------- */
  function toast(msg) {
    var el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    toastHost.appendChild(el);
    setTimeout(function () {
      el.style.transition = "opacity .3s ease, transform .3s ease";
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      setTimeout(function () { el.remove(); }, 320);
    }, 2200);
  }

  /* ---------- Stop speech on unload (browser quirk guard) ---------- */
  window.addEventListener("beforeunload", function () { if (synth) synth.cancel(); });

  /* ---------- Boot the waveform (idle neon line) ---------- */
  resizeCanvas();
  drawIdle();
  loop();
})();
