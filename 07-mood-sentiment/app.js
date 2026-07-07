/* =========================================================================
   Mood — client-side sentiment + emotion analysis. No API, no network.
   ========================================================================= */

/* ---- AFINN-style lexicon (word -> score, -5..+5) ---- */
const LEX = {
  // strong positive
  amazing:4, awesome:4, brilliant:4, excellent:5, fantastic:4, outstanding:5,
  perfect:5, superb:5, wonderful:4, incredible:4, phenomenal:5, magnificent:4,
  love:3, loved:3, loves:3, adore:4, delighted:4, thrilled:5, ecstatic:5,
  best:3, gorgeous:3, stunning:4, flawless:4, exceptional:5, remarkable:3,
  // positive
  good:2, great:3, nice:2, happy:3, glad:2, pleased:2, enjoy:2, enjoyed:2,
  like:2, liked:2, likes:2, fun:2, cool:1, fine:1, solid:2, smooth:2,
  helpful:2, friendly:2, kind:2, generous:3, grateful:3, thankful:3,
  recommend:3, recommended:3, impressed:3, impressive:3, worth:2, value:2,
  fast:2, quick:2, easy:2, clean:2, beautiful:3, pretty:2, comfortable:2,
  reliable:3, satisfied:3, satisfying:3, win:3, winning:3, won:2, success:3,
  successful:3, improve:2, improved:2, better:2, positive:2, bright:2,
  hope:2, hopeful:2, calm:2, peaceful:2, gentle:2, warm:1, sweet:2,
  excited:3, exciting:3, joy:3, joyful:3, cheerful:3, celebrate:3, praise:3,
  bonus:2, gift:2, gain:2, benefit:2, secure:2, safe:2, treat:2, charming:3,
  // strong negative
  awful:-4, terrible:-4, horrible:-4, horrific:-4, disgusting:-4, appalling:-4,
  atrocious:-5, abysmal:-5, dreadful:-4, hate:-4, hated:-4, hates:-4,
  loathe:-4, despise:-4, worst:-4, catastrophe:-4, disaster:-4, nightmare:-3,
  useless:-3, garbage:-3, trash:-3, pathetic:-3, unacceptable:-3, furious:-4,
  // negative
  bad:-3, poor:-2, worse:-3, sad:-2, unhappy:-3, angry:-3, mad:-2, upset:-2,
  annoyed:-2, annoying:-2, frustrated:-3, frustrating:-3, disappointed:-3,
  disappointing:-3, disappoint:-3, sucks:-3, suck:-3, sucked:-3, fail:-3,
  failed:-3, failure:-3, broken:-2, broke:-2, bug:-2, buggy:-2, crash:-3,
  crashed:-3, slow:-2, laggy:-2, ugly:-2, dirty:-2, cheap:-1, waste:-3,
  wasted:-3, wrong:-2, error:-2, problem:-2, problems:-2, issue:-2, issues:-2,
  difficult:-2, hard:-1, confusing:-2, confused:-2, boring:-2, dull:-2,
  rude:-3, mean:-2, cruel:-3, hurt:-2, pain:-2, painful:-3, cry:-2, crying:-2,
  fear:-2, afraid:-2, scared:-3, scary:-3, terrified:-4, worried:-2, worry:-2,
  anxious:-2, nervous:-2, panic:-3, dread:-3, threat:-3, danger:-3, dangerous:-3,
  lonely:-3, hopeless:-4, miserable:-4, depressed:-4, grief:-3, sorrow:-3,
  regret:-2, sorry:-1, lost:-2, lose:-2, losing:-2, weak:-2, disappointment:-3,
  overpriced:-2, refund:-2, complaint:-2, complain:-2, avoid:-2, never:-1,
  // negators & shifters handled separately
};

const NEGATORS = new Set(["not","no","never","cant","cannot","dont","doesnt","didnt","wont","isnt","arent","aint","hardly","without","neither","nor"]);

/* ---- Emotion keyword sets ---- */
const EMO = {
  joy:      ["happy","joy","joyful","love","loved","great","amazing","wonderful","delighted","thrilled","excited","glad","pleased","cheerful","fun","celebrate","enjoy","enjoyed","smile","grateful","awesome","fantastic","perfect","best","beautiful","bright","hope"],
  anger:    ["angry","mad","furious","rage","hate","hated","annoyed","annoying","frustrated","frustrating","irritated","outraged","disgusting","unacceptable","rude","mean","cruel","complaint","complain","terrible","awful"],
  sadness:  ["sad","unhappy","cry","crying","lonely","depressed","miserable","grief","sorrow","hopeless","disappointed","regret","lost","heartbroken","gloomy","down","tears","hurt","pain"],
  fear:     ["afraid","scared","scary","terrified","fear","worried","worry","anxious","nervous","panic","dread","threat","danger","dangerous","frightened","alarmed","uneasy","insecure"],
  surprise: ["surprise","surprised","surprising","shocked","shocking","unexpected","wow","amazing","incredible","unbelievable","astonished","stunned","sudden","whoa","wonder"]
};

const EMO_EMOJI = { joy:"😊", anger:"😠", sadness:"😢", fear:"😨", surprise:"😲" };

/* ---- Sample texts ---- */
const SAMPLES = {
  positive: "Absolutely love this place! The staff were incredibly friendly and helpful, the food arrived fast and tasted amazing. Best dinner we've had in months — the atmosphere was warm and comfortable. I'd happily recommend it to anyone. Wonderful experience from start to finish.",
  angry: "This is absolutely unacceptable. I waited over an hour and the product arrived broken. The support team was rude and useless, and nobody would give me a refund. Terrible service, complete waste of money. I am furious and will never order from here again.",
  neutral: "The package was delivered on Tuesday. It contains the standard set of components and a printed manual. Setup takes about ten minutes. The device connects over the usual port and reports its status through the small indicator light on the front.",
  excited: "HUGE news everyone! 🎉 We just launched our new app and the response has been incredible! So thrilled and grateful for all the amazing support. This is a fantastic milestone for the whole team — can't wait to show you what's coming next. Celebrate with us!"
};

/* ---- Tokenize ---- */
function tokenize(text) {
  return (text.toLowerCase().match(/[a-z']+/g) || []);
}

/* ---- Analyze ---- */
function analyze(text) {
  const tokens = tokenize(text);
  let sum = 0;
  const scored = {}; // index -> {word, score}

  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i];
    let s = LEX[w];
    if (s === undefined) continue;
    // check preceding token for negation
    const prev = tokens[i - 1];
    if (prev && NEGATORS.has(prev.replace(/'/g, ""))) {
      s = -s * 0.8;
    }
    sum += s;
    scored[i] = { word: w, score: s };
  }

  const compound = clamp(sum / Math.max(1, Math.sqrt(tokens.length)), -1, 1);

  let label = "Neutral", cls = "s-neu";
  if (compound > 0.15) { label = "Positive"; cls = "s-pos"; }
  else if (compound < -0.15) { label = "Negative"; cls = "s-neg"; }

  // emotions
  const counts = { joy:0, anger:0, sadness:0, fear:0, surprise:0 };
  const tokenSet = tokens;
  for (const emo in EMO) {
    const set = new Set(EMO[emo]);
    for (const t of tokenSet) if (set.has(t)) counts[emo]++;
  }
  const maxCount = Math.max(1, ...Object.values(counts));
  const emotions = {};
  for (const emo in counts) {
    // normalize to 0..100, give a floor so bars aren't fully empty when present
    emotions[emo] = Math.round((counts[emo] / maxCount) * 100);
  }

  return { tokens, compound, label, cls, emotions, scored, sum };
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

/* ---- Build highlighted HTML ---- */
function buildHighlight(text) {
  // walk through text preserving original casing/whitespace, matching word tokens
  const re = /([a-zA-Z']+)|([^a-zA-Z']+)/g;
  let html = "";
  let m;
  const negSet = NEGATORS;
  const wordsSeq = []; // track lowercase word sequence for negation lookback
  while ((m = re.exec(text)) !== null) {
    if (m[1]) {
      const raw = m[1];
      const lw = raw.toLowerCase();
      let s = LEX[lw];
      if (s !== undefined) {
        const prev = wordsSeq[wordsSeq.length - 1];
        if (prev && negSet.has(prev.replace(/'/g, ""))) s = -s;
        const cls = s > 0 ? "pos" : (s < 0 ? "neg" : "");
        html += cls ? `<mark class="${cls}">${escapeHtml(raw)}</mark>` : escapeHtml(raw);
      } else {
        html += escapeHtml(raw);
      }
      wordsSeq.push(lw);
    } else {
      html += escapeHtml(m[2]);
    }
  }
  return html;
}

function escapeHtml(s) {
  return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

/* ---- DOM refs ---- */
const $input   = document.getElementById("input");
const $count   = document.getElementById("count");
const $needle  = document.getElementById("needle");
const $score   = document.getElementById("score");
const $scoreLabel = document.getElementById("score-label");
const $labelText  = document.getElementById("label-text");
const $highlight  = document.getElementById("highlight");
const $emotions   = document.getElementById("emotions");

/* ---- Render ---- */
function render(result, text) {
  // needle: -1 -> -90deg, +1 -> +90deg
  const deg = result.compound * 90;
  $needle.style.transform = `rotate(${deg}deg)`;

  // score value
  const signed = (result.compound >= 0 ? "+" : "") + result.compound.toFixed(2);
  $score.textContent = signed;
  $score.className = "score-value " + result.cls;

  // label
  $labelText.textContent = result.label;
  $scoreLabel.className = "score-label " + result.cls;

  // emotion bars (stagger)
  const emos = ["joy","anger","sadness","fear","surprise"];
  emos.forEach((emo, i) => {
    const val = result.emotions[emo];
    const bar = $emotions.querySelector(`[data-bar="${emo}"]`);
    const lbl = $emotions.querySelector(`[data-val="${emo}"]`);
    setTimeout(() => {
      bar.style.width = val + "%";
      lbl.textContent = val + "%";
    }, 60 + i * 70);
  });

  // highlight
  $highlight.innerHTML = buildHighlight(text) || '<span class="muted">No text.</span>';
}

function updateCount() {
  const n = tokenize($input.value).length;
  $count.textContent = n + (n === 1 ? " word" : " words");
}

function runAnalyze() {
  const text = $input.value.trim();
  updateCount();
  if (!text) {
    $highlight.innerHTML = '<span class="muted">Enter some text to analyze.</span>';
    return;
  }
  const result = analyze(text);
  render(result, $input.value);
}

/* ---- Events ---- */
document.getElementById("analyze").addEventListener("click", () => {
  const btn = document.getElementById("analyze");
  const lbl = document.getElementById("analyze-label");
  btn.disabled = true;
  lbl.textContent = "Analyzing…";
  // reset bars for a fresh animation
  $emotions.querySelectorAll(".bar-fill").forEach(b => b.style.width = "0%");
  setTimeout(() => {
    runAnalyze();
    btn.disabled = false;
    lbl.textContent = "Analyze";
  }, 320);
});

$input.addEventListener("input", updateCount);

document.getElementById("samples").addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  document.querySelectorAll("#samples .chip").forEach(c => c.classList.remove("active"));
  chip.classList.add("active");
  $input.value = SAMPLES[chip.dataset.sample] || "";
  // reset bars then analyze
  $emotions.querySelectorAll(".bar-fill").forEach(b => b.style.width = "0%");
  setTimeout(runAnalyze, 60);
});

document.getElementById("copy").addEventListener("click", () => {
  const text = $input.value.trim();
  const r = analyze(text);
  const out = `Sentiment: ${(r.compound>=0?"+":"")+r.compound.toFixed(2)} (${r.label})\n` +
    `Emotions — ` + Object.entries(r.emotions).map(([k,v])=>`${k} ${v}%`).join(", ");
  navigator.clipboard.writeText(out).then(showToast, showToast);
});

/* ---- Toast ---- */
function showToast(msg) {
  const host = document.getElementById("toast-host");
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = (typeof msg === "string") ? msg : "Result copied to clipboard";
  host.appendChild(t);
  setTimeout(() => { t.style.transition = "opacity .4s"; t.style.opacity = "0"; }, 2200);
  setTimeout(() => t.remove(), 2700);
}

/* ---- PRELOAD sample so first paint is fully populated ---- */
(function init() {
  $input.value = SAMPLES.positive;
  document.querySelector('#samples .chip[data-sample="positive"]').classList.add("active");
  updateCount();
  // render immediately (with animation firing on load)
  requestAnimationFrame(() => {
    const result = analyze($input.value);
    render(result, $input.value);
  });
})();
