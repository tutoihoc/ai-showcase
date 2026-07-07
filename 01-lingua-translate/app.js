/* Lingua — AI Translator ------------------------------------------------ */
(() => {
  "use strict";

  const LANGS = [
    { code: "en",    name: "English" },
    { code: "vi",    name: "Vietnamese" },
    { code: "ja",    name: "Japanese" },
    { code: "ko",    name: "Korean" },
    { code: "zh-CN", name: "Chinese" },
    { code: "fr",    name: "French" },
    { code: "es",    name: "Spanish" },
    { code: "de",    name: "German" },
    { code: "ru",    name: "Russian" },
    { code: "th",    name: "Thai" },
    { code: "ar",    name: "Arabic" },
    { code: "hi",    name: "Hindi" },
  ];
  const NAME = Object.fromEntries(LANGS.map(l => [l.code, l.name]));

  // Small built-in demo dictionary — used as graceful fallback if API fails,
  // and to preload the very first paint.
  const DEMO = {
    "The future belongs to those who believe in the beauty of their dreams.": {
      "vi": "Tương lai thuộc về những người tin vào vẻ đẹp của những giấc mơ của họ.",
      "ja": "未来は自分の夢の美しさを信じる人々のものです。",
      "fr": "L'avenir appartient à ceux qui croient en la beauté de leurs rêves.",
      "es": "El futuro pertenece a quienes creen en la belleza de sus sueños.",
    },
    "Where is the nearest train station?": {
      "ja": "一番近い駅はどこですか？", "es": "¿Dónde está la estación de tren más cercana?",
      "fr": "Où est la gare la plus proche ?", "vi": "Ga tàu gần nhất ở đâu?",
    },
    "Could I have the menu, please?": {
      "es": "¿Me puede dar el menú, por favor?", "ja": "メニューをいただけますか？",
      "fr": "Puis-je avoir le menu, s'il vous plaît ?", "vi": "Cho tôi xem thực đơn được không?",
    },
    "Thank you so much for your help today.": {
      "fr": "Merci beaucoup pour votre aide aujourd'hui.", "es": "Muchas gracias por tu ayuda hoy.",
      "ja": "今日は手伝ってくれて本当にありがとう。", "vi": "Cảm ơn bạn rất nhiều vì đã giúp đỡ hôm nay.",
    },
  };

  const $ = id => document.getElementById(id);
  const els = {
    from: $("fromLang"), to: $("toLang"),
    input: $("input"), output: $("output"),
    skel: $("outSkel"), count: $("count"),
    clearBtn: $("clearBtn"), sampleBtn: $("sampleBtn"),
    copyBtn: $("copyBtn"), listenBtn: $("listenBtn"),
    swapBtn: $("swapBtn"), translateBtn: $("translateBtn"),
    tbLabel: document.querySelector(".tb-label"), tbSpin: document.querySelector(".tb-spin"),
    errNote: $("errNote"), targetMeta: $("targetMeta"),
    statusPill: $("statusPill"), toastHost: $("toastHost"),
  };

  const MAX = 5000;
  let reqToken = 0;

  /* ---- populate selects ---- */
  function fillSelect(sel, selected) {
    sel.innerHTML = LANGS.map(l =>
      `<option value="${l.code}" ${l.code === selected ? "selected" : ""}>${l.name}</option>`
    ).join("");
  }
  fillSelect(els.from, "en");
  fillSelect(els.to, "vi");

  /* ---- toast ---- */
  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    els.toastHost.appendChild(t);
    setTimeout(() => {
      t.style.transition = "opacity .3s, transform .3s";
      t.style.opacity = "0"; t.style.transform = "translateY(8px)";
      setTimeout(() => t.remove(), 300);
    }, 2200);
  }

  /* ---- helpers ---- */
  function updateCount() {
    const n = els.input.value.length;
    els.count.textContent = `${n} / ${MAX}`;
    els.count.style.color = n > MAX ? "#ffb4a6" : "";
  }

  function setLoading(on) {
    els.translateBtn.classList.toggle("loading", on);
    els.tbLabel.textContent = on ? "Translating…" : "Translate";
    els.tbSpin.classList.toggle("hidden", !on);
    els.skel.classList.toggle("hidden", !on);
    els.output.classList.toggle("hidden", on);
  }

  function showError(msg) {
    els.errNote.textContent = "⚠ " + msg;
    els.errNote.classList.remove("hidden");
  }
  function clearError() { els.errNote.classList.add("hidden"); }

  function setOutput(text) {
    els.output.textContent = text;
    els.output.classList.remove("pop");
    void els.output.offsetWidth;
    els.output.classList.add("pop");
    els.targetMeta.textContent = text ? `${text.length} chars` : "translation";
  }

  function demoLookup(text, to) {
    const entry = DEMO[text.trim()];
    return entry && entry[to] ? entry[to] : null;
  }

  /* ---- translate via MyMemory ---- */
  async function translate() {
    const text = els.input.value.trim();
    const from = els.from.value, to = els.to.value;

    if (!text) { setOutput(""); clearError(); return; }
    if (from === to) { setOutput(text); clearError(); return; }

    const token = ++reqToken;
    clearError();
    setLoading(true);

    try {
      const url = "https://api.mymemory.translated.net/get?q=" +
        encodeURIComponent(text) + "&langpair=" + encodeURIComponent(from + "|" + to);
      const res = await fetch(url);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (token !== reqToken) return; // stale

      const out = data && data.responseData && data.responseData.translatedText;
      if (!out || /MYMEMORY WARNING|INVALID|QUOTA/i.test(out)) {
        throw new Error(out && /QUOTA/i.test(out) ? "Daily quota reached" : "No translation returned");
      }
      setLoading(false);
      setOutput(out);
      setOnline(true);
    } catch (err) {
      if (token !== reqToken) return;
      setLoading(false);
      const fallback = demoLookup(text, to);
      if (fallback) {
        setOutput(fallback);
        showError("Live API unavailable — showing demo translation.");
      } else {
        setOutput("[" + NAME[to] + "] " + text);
        showError("Translation service unreachable. Try again shortly.");
      }
      setOnline(false);
    }
  }

  function setOnline(ok) {
    els.statusPill.innerHTML = ok
      ? '<span class="dot"></span> API online'
      : '<span class="dot" style="background:#ffb4a6;box-shadow:0 0 10px #ffb4a6"></span> Offline';
  }

  /* ---- debounce ---- */
  let debounceId = null;
  function debouncedTranslate() {
    clearTimeout(debounceId);
    debounceId = setTimeout(translate, 600);
  }

  /* ---- speech synthesis ---- */
  function pickVoice(lang) {
    const voices = speechSynthesis.getVoices();
    const base = lang.split("-")[0].toLowerCase();
    return voices.find(v => v.lang.toLowerCase() === lang.toLowerCase())
        || voices.find(v => v.lang.toLowerCase().startsWith(base))
        || null;
  }
  function listen() {
    const text = els.output.textContent.trim();
    if (!text) { toast("Nothing to read yet"); return; }
    if (!("speechSynthesis" in window)) { toast("Speech not supported here"); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = els.to.value;
    const v = pickVoice(els.to.value);
    if (v) u.voice = v;
    u.rate = 0.95;
    speechSynthesis.speak(u);
    toast("🔊 Reading in " + NAME[els.to.value]);
  }
  if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = () => {};

  /* ---- copy ---- */
  async function copyOutput() {
    const text = els.output.textContent.trim();
    if (!text) { toast("Nothing to copy"); return; }
    try {
      await navigator.clipboard.writeText(text);
      toast("✓ Copied to clipboard");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); toast("✓ Copied to clipboard"); }
      catch { toast("Copy failed"); }
      ta.remove();
    }
  }

  /* ---- events ---- */
  els.input.addEventListener("input", () => { updateCount(); debouncedTranslate(); });
  els.translateBtn.addEventListener("click", translate);
  els.from.addEventListener("change", translate);
  els.to.addEventListener("change", () => {
    els.targetMeta.textContent = "translation"; translate();
  });

  els.clearBtn.addEventListener("click", () => {
    els.input.value = ""; setOutput(""); clearError(); updateCount(); els.input.focus();
  });

  els.sampleBtn.addEventListener("click", () => {
    const samples = [
      "The future belongs to those who believe in the beauty of their dreams.",
      "Innovation distinguishes between a leader and a follower.",
      "Simplicity is the ultimate sophistication.",
    ];
    els.input.value = samples[Math.floor(Math.random() * samples.length)];
    updateCount(); translate(); els.input.focus();
  });

  els.copyBtn.addEventListener("click", copyOutput);
  els.listenBtn.addEventListener("click", listen);

  els.swapBtn.addEventListener("click", () => {
    const f = els.from.value, t = els.to.value;
    els.from.value = t; els.to.value = f;
    // move current output into input for a natural back-translation
    const outText = els.output.textContent.trim();
    if (outText) els.input.value = outText;
    updateCount(); translate();
  });

  // quick pair chips
  document.getElementById("pairs").addEventListener("click", e => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    document.querySelectorAll("#pairs .chip").forEach(c => c.classList.remove("active"));
    chip.classList.add("active");
    els.from.value = chip.dataset.from;
    els.to.value = chip.dataset.to;
    translate();
  });

  // example cards
  document.getElementById("examples").addEventListener("click", e => {
    const card = e.target.closest(".ex-card");
    if (!card) return;
    els.from.value = card.dataset.from;
    els.to.value = card.dataset.to;
    els.input.value = card.dataset.text;
    updateCount();
    translate();
    document.querySelector(".translator").scrollIntoView({ behavior: "smooth", block: "center" });
  });

  /* ---- preload first paint ---- */
  const SEED = "The future belongs to those who believe in the beauty of their dreams.";
  els.input.value = SEED;
  els.from.value = "en"; els.to.value = "vi";
  updateCount();
  setOutput(DEMO[SEED]["vi"]);
  document.querySelector('#pairs .chip[data-from="en"][data-to="vi"]').classList.add("active");
})();
