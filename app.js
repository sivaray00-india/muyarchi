/* முயற்சி — app logic. தரவு இந்த phone-ல் மட்டும் (localStorage + IndexedDB). Backup மூலம் வேறு phone-க்கு மாற்றலாம். */
(function () {
"use strict";

const KEY = "muyarchi-v1";            // அதே key: பழைய முன்னேற்றம் தானாகப் புதிய வடிவத்துக்கு மாறும்
const PROGRAM = 168;                  // 24 வாரம், 3 நிலைகள். அதன் பிறகும் தொடரும்.
const REV_CAP = 50;                   // ஒரு நாளில் அதிகபட்ச மீள்பார்வை
const INT = [1, 3, 7, 14, 30, 60, 120, 240];   // மீள்பார்வை இடைவெளி (நாட்கள்)
const MASTER = 5;                     // box 5 (60 நாள் இடைவெளி) = தேர்ச்சி
const $app = document.getElementById("app");

/* ---------- helpers ---------- */
const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
/* பயிற்சி நாள் அதிகாலை 3 மணிக்கு மாறும். நள்ளிரவுக்குப் பிறகு செய்வதும் அன்றைய நாளாகவே கணக்கு.
   நாள் முடிவு, 🔥 தொடர், பிஸியான நாள், மீள்பார்வை, இரவு வழக்கம்: எல்லாம் இதையே பயன்படுத்தும். */
const DAY_CUT_H = 3;
const today = () => ymd(new Date(Date.now() - DAY_CUT_H * 3600e3));
/* நாட்காட்டித் தேதி (வழக்கு விசாரணைத் தேதிகளுக்கு மட்டும்) */
const calToday = () => ymd(new Date());
const addDays = (s, k) => { const d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + k); return ymd(d); };
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const weekOf = n => Math.floor((n - 1) / 7);
const daysBetween = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000);
const taDate = s => new Date(s + "T00:00:00").toLocaleDateString("ta-IN", { day: "numeric", month: "long", year: "numeric" });
const shortDate = s => new Date(s + "T00:00:00").toLocaleDateString("ta-IN", { day: "numeric", month: "short" });
const fmtSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
const toMin = t => { const [h, m] = String(t || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
const hm = m => Math.floor(m / 60) + " மணி " + pad(Math.round(m % 60)) + " நிமி";

function blankW() { return { cards: {}, known: {}, custom: [], daily: 5, start: 2, packs: { law: 1, tech: 1, phrase: 1 }, rev: {}, cnt: 0 }; }
const REM_DEFAULT = { med: "06:45", body: "07:15", study: "20:00", tea: "16:00", bed: "22:30", log: "06:50",
  on: { med: 1, body: 1, study: 1, tea: 1, bed: 1, log: 1 } };
const UI_DEFAULT = { theme: "auto", fs: 16 };
const REM_ITEMS = [
  { k: "log", label: "காலை: தூக்கப் பதிவு", title: "முயற்சி: நேற்றிரவுத் தூக்கத்தைப் பதிவு செய்", body: "30 வினாடி போதும். App-ஐத் திறந்து பதிவு செய்யுங்கள்." },
  { k: "med", label: "தியானம்", title: "முயற்சி: தியானம்", body: "உட்காருங்கள், மூச்சைக் கவனியுங்கள். இன்றைய 10 நிமிடம்தான் நாளைய கவனம்." },
  { k: "body", label: "நடை / உடற்பயிற்சி", title: "முயற்சி: நடை அல்லது உடற்பயிற்சி", body: "காலணியை அணியுங்கள். தொடங்கினால் பாதி முடிந்தது." },
  { k: "tea", label: "டீ / காபிக்குக் கடைசி நேரம்", title: "முயற்சி: இன்றைக்குக் கடைசி டீ", body: "இதற்குப் பிறகு டீ, காபி வேண்டாம். இரவு நன்றாகத் தூங்க உதவும்." },
  { k: "study", label: "English + Coding", title: "முயற்சி: English, Coding நேரம்", body: "இன்றைய புதிய வார்த்தைகள், மீள்பார்வை, ML பாடம்." },
  { k: "bed", label: "படுக்கைக்குத் தயாராகு", title: "முயற்சி: மொபைலை ஒதுக்கி வை", body: "விளக்கை மங்கலாக்குங்கள். கவலை நோட்டு எழுதி, 4-6 மூச்சுப் பயிற்சி செய்யுங்கள்." }
];
function blank() {
  return { v: 2, created: today(), day: 1, dayDate: today(), days: {}, done: {}, nights: {}, law: {}, lawNotes: {},
    lastBackup: null, name: "", w: blankW(), sleep: {}, sleepGoal: { bed: "23:00", wake: "06:30" },
    busy: {}, busyDay: null, lawQuiz: {}, rem: JSON.parse(JSON.stringify(REM_DEFAULT)), ui: Object.assign({}, UI_DEFAULT),
    mood: {}, fears: [], focus: {}, lock: null, cases: [], act: {}, finished: null, doneAt: {} };
}
/* பழைய (v1) தரவை v2 ஆக மாற்றுதல் */
function migrate(s) {
  if (!s || typeof s !== "object") return null;
  if (s.v === 1) {
    const w = blankW(), doneDays = new Set(Object.values(s.done || {}));
    Object.keys(s.days || {}).forEach(n => {
      const d = s.days[n], wk = ENGLISH[weekOf(+n)], i0 = ((+n - 1) % 7) * 5;
      const ws = wk ? wk.words.slice(i0, i0 + 5) : [];
      d.nw = ws.map(x => x[0].toLowerCase());
      ws.forEach((x, i) => { if (d.words && d.words[i]) w.cards[x[0].toLowerCase()] = { b: 0, due: today(), n: 0, l: 0, a: "v1" }; });
      delete d.words;
      if (doneDays.has(+n)) d.body = "walk";
    });
    w.start = 1;   // பழைய பயனர்: நிலை 1-லேயே தொடரட்டும்
    s.w = w; s.v = 2;
  }
  if (s.v !== 2) return null;
  const b = blank();
  const out = Object.assign(b, s);
  out.w = Object.assign(blankW(), s.w || {});
  out.w.packs = Object.assign({ law: 1, tech: 1, phrase: 1 }, out.w.packs || {});
  out.sleepGoal = Object.assign({ bed: "23:00", wake: "06:30" }, s.sleepGoal || {});
  out.rem = Object.assign(JSON.parse(JSON.stringify(REM_DEFAULT)), s.rem || {});
  out.rem.on = Object.assign({}, REM_DEFAULT.on, (s.rem && s.rem.on) || {});
  out.ui = Object.assign({}, UI_DEFAULT, s.ui || {});
  out.busy = s.busy || {}; out.lawQuiz = s.lawQuiz || {};
  return out;
}
function load() {
  try { const s = migrate(JSON.parse(localStorage.getItem(KEY))); if (s) return s; } catch (e) {}
  return blank();
}
let S = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast("சேமிக்க முடியவில்லை. Backup எடுத்து வைத்துக்கொள்ளுங்கள்."); }
}
function D(n) {
  if (!S.days[n]) S.days[n] = { med: false, body: "", eng: false, ml: false };
  return S.days[n];
}
function N(k) { return S.nights[k] || (S.nights[k] = { checks: [], worry: "", t: ["", "", ""] }); }

/* ---------- பாட உள்ளடக்கம் (நாள் வாரியாக) ---------- */
function levelOf(n) { return LEVELS.find(l => n >= l.from && n <= l.to) || LEVELS[LEVELS.length - 1]; }
function medFor(n) { const w = weekOf(n); return w < 8 ? MEDITATION[w] : MEDITATION2[Math.min(Math.floor((w - 8) / 2), MEDITATION2.length - 1)]; }
function walkFor(n) { const w = Math.min(weekOf(n), WALK_MIN.length - 1); return { min: WALK_MIN[w], note: WALK_NOTE[Math.min(Math.floor(w / 4), WALK_NOTE.length - 1)] }; }
function workoutFor(n) { return WORKOUT[Math.min(Math.floor(weekOf(n) / 4), WORKOUT.length - 1)]; }
function bodyRec(n) { return BODY_PATTERN[(n - 1) % 7] === "w" ? "work" : "walk"; }
function practiceFor(n) { return ENG_PRACTICE[(n - 1) % ENG_PRACTICE.length]; }
function mlFor(n) {
  if (n <= 56) { const x = ML[n - 1]; return { week: "வாரம் " + (weekOf(n) + 1) + ": " + ML_WEEKS[weekOf(n)], t: x.t, e: x.e, c: x.c, task: x.task, link: x.link, min: 30 }; }
  if (n <= PROGRAM) {
    const u = ML2[Math.floor((n - 57) / 7)], i = (n - 57) % 7;
    const x = (typeof ML2_DAYS !== "undefined" && ML2_DAYS[n - 57]) || null;
    if (x) return { week: "வாரம் " + (weekOf(n) + 1) + ": " + u.t, t: x.t, e: x.e, c: x.c, task: x.task, link: u.link, min: 45 };
    return { week: "வாரம் " + (weekOf(n) + 1) + ": " + u.t, t: u.t + " · நாள் " + (i + 1) + "/7", e: "", c: "", task: u.days[i], link: u.link, min: 45 };
  }
  return { week: "தொடர் தேர்ச்சி", t: "இன்றைய ML பணி", e: "", c: "", task: ML_ONGOING[(n - 169) % 7], link: "https://paperswithcode.com", min: 45 };
}

/* ---------- சொல் வங்கி ---------- */
function allCustom() { return S.w.custom; }
function entry(k) {
  const c = S.w.custom.find(x => x.k === k);
  return c || WB.map[k] || { k, w: k, pos: "", ta: "?", ex: "", lv: 0 };
}
function usedSet() {
  const u = new Set(Object.keys(S.w.cards).concat(Object.keys(S.w.known)));
  Object.values(S.days).forEach(d => (d.nw || []).forEach(k => u.add(k)));
  return u;
}
let _main = null, _mainKey = "";
/* அகர வரிசையைத் தவிர்க்க: எல்லா phone-லும் ஒரே வரிசை வரும்படி நிலையான கலவை */
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const _mixed = {};
function mixed(lv) { return _mixed[lv] || (_mixed[lv] = (WB.byLevel[lv] || []).slice().sort((a, b) => hash(a.k) - hash(b.k))); }
function pools() {
  const key = S.w.start + ":" + WB_PACKS.map(p => S.w.packs[p] ? 1 : 0).join("");
  if (_main && _mainKey === key) return _main;
  const main = [];
  for (let lv = S.w.start; lv <= 4; lv++) (lv === 1 ? (WB.byLevel[1] || []) : mixed(lv)).forEach(e => main.push(e));
  /* words.js ஏற்றப்படாவிட்டால் (எ.கா. GitHub-ல் upload ஆகவில்லை), நிலை 1 வார்த்தைகளிலிருந்து தொடரும் */
  if (!main.length && S.w.start > 1) (WB.byLevel[1] || []).forEach(e => main.push(e));
  const packs = WB_PACKS.filter(p => S.w.packs[p]).map(p => mixed(p));
  const pack = [];
  for (let i = 0, more = true; more; i++) { more = false; packs.forEach(a => { if (i < a.length) { pack.push(a[i]); more = true; } }); }
  _main = { main, pack }; _mainKey = key;
  return _main;
}
function upcoming(count, used) {
  used = used || usedSet();
  const out = [];
  S.w.custom.forEach(c => { if (out.length < count && !used.has(c.k)) { out.push(c); used.add(c.k); } });
  const { main, pack } = pools();
  let mi = 0, pi = 0, cnt = S.w.cnt;
  while (out.length < count) {
    const usePack = pack.length && (cnt % 5 === 4 || mi >= main.length);
    let e = null;
    if (usePack) { while (pi < pack.length && used.has(pack[pi].k)) pi++; if (pi < pack.length) e = pack[pi++]; }
    if (!e) { while (mi < main.length && used.has(main[mi].k)) mi++; if (mi < main.length) e = main[mi++]; }
    if (!e && !usePack && pack.length) { while (pi < pack.length && used.has(pack[pi].k)) pi++; if (pi < pack.length) e = pack[pi++]; }
    if (!e) break;
    out.push(e); used.add(e.k); cnt++;
  }
  return out;
}
/* words.js ஏற்றப்பட்டதா: நிலை 2, 3, 4 எதிலும் வார்த்தை இல்லை என்றால் இல்லை */
function wordFilesMissing() { return ![2, 3, 4].some(lv => (WB.byLevel[lv] || []).length); }
function activeNew(d) { return (d.nw || []).filter(k => !S.w.known[k]); }
function ensureNew(n) {
  if (n !== S.day || isDone(n)) return;
  const d = D(n); if (!d.nw) d.nw = [];
  const need = S.w.daily - activeNew(d).length;
  if (need > 0) {
    const add = upcoming(need);
    add.forEach(e => { d.nw.push(e.k); if (!S.w.custom.some(c => c.k === e.k)) S.w.cnt++; });
    if (add.length) save();
  }
}
function dueList() {
  const t = today();
  return Object.keys(S.w.cards).filter(k => { const c = S.w.cards[k]; return c.due <= t && c.a !== t; })
    .sort((a, b) => S.w.cards[a].due < S.w.cards[b].due ? -1 : 1);
}
function revToday() { return S.w.rev[today()] || 0; }
function reviewDone() { return revToday() >= REV_CAP || dueList().length === 0; }
function learnWord(k) { S.w.cards[k] = { b: 0, due: addDays(today(), INT[0]), n: 0, l: 0, a: today() }; }
function grade(k, ok) {
  const c = S.w.cards[k]; if (!c) return;
  c.n++;
  if (ok) c.b = Math.min(c.b + 1, INT.length - 1); else { c.b = 0; c.l++; }
  c.due = addDays(today(), INT[c.b]);
  S.w.rev[today()] = revToday() + 1;
  const keep = addDays(today(), -60);
  Object.keys(S.w.rev).forEach(x => { if (x < keep) delete S.w.rev[x]; });
}
/* எல்லா வார்த்தைக்கும் (சொற்றொடர் உட்பட) பொருளும் உதாரண வாக்கியங்களும் கிடைக்கும் வகையில் Google தேடல் */
function dictLink(w) { return "https://www.google.com/search?q=" + encodeURIComponent('"' + w + '" meaning example sentences'); }

/* ---------- நாள் நிலை ---------- */
/* S.done: தேதி → பயிற்சி நாள். S.doneAt: பயிற்சி நாள் → தேதி (ஒரே தேதியில் இரண்டு நாள் முடித்தாலும் பதிவாக) */
const doneDays = () => new Set(Object.values(S.done).concat(Object.keys(S.doneAt || {}).map(Number)));
function engParts(n) {
  const d = S.days[n] || {};
  const nw = d.nw || [];
  /* கொடுக்க எந்த வார்த்தையும் இல்லையென்றால் (சொல் வங்கி முடிந்தது / ஏற்றப்படவில்லை) இந்தப் பகுதி நாளைத் தடுக்காது */
  const words = nw.length > 0 ? nw.every(k => S.w.cards[k] || S.w.known[k]) : (n === S.day && upcoming(1).length === 0);
  const rev = n === S.day ? reviewDone() : true;
  return { words, prac: !!d.eng, rev, all: words && !!d.eng && rev };
}
function parts(n) {
  const d = S.days[n] || {};
  return { med: !!d.med, body: !!d.body, eng: engParts(n).all, ml: !!d.ml };
}
function isDone(n) { if (doneDays().has(n)) return true; const p = parts(n); return p.med && p.body && p.eng && p.ml; }
const pday = today;
/* ஒரு நாளின் பகுதிகள் முடிந்ததா (மீள்பார்வை: அந்தத் தேதியில் நிலுவை இல்லை அல்லது வரம்பை எட்டியது) */
function doneOnDate(n, date) {
  const d = S.days[n] || {}, nw = d.nw || [];
  const words = nw.length > 0 ? nw.every(k => S.w.cards[k] || S.w.known[k]) : true;
  const rev = (S.w.rev[date] || 0) >= REV_CAP || !Object.keys(S.w.cards).some(k => { const c = S.w.cards[k]; return c.due <= date && c.a !== date; });
  return !!d.med && !!d.body && !!d.ml && !!d.eng && words && rev;
}
function rollover() {
  const t = pday();
  if (S.dayDate !== t) {
    /* முடிந்ததாகப் பதிவாகாவிட்டாலும், எல்லாப் பகுதிகளும் முடிந்திருந்தால் அடுத்த நாளைத் திற */
    if (!doneDays().has(S.day) && S.dayDate && doneOnDate(S.day, S.dayDate) && !S.done[S.dayDate]) S.done[S.dayDate] = S.day;
    if (doneDays().has(S.day) || (S.dayDate && doneOnDate(S.day, S.dayDate))) S.day++;
    S.dayDate = t;
    save();
    return true;
  }
  return false;
}
function markIfDone(n) {
  if (doneDays().has(n)) return false;
  const p = parts(n);
  if (p.med && p.body && p.eng && p.ml) { const k = pday(); if (S.done[k] == null) S.done[k] = n; S.doneAt = S.doneAt || {}; S.doneAt[n] = k; save(); return true; }
  return false;
}
/* இன்றே முடிந்த நாளில் ஒரு ✔-ஐ எடுத்தால், நாள் மீண்டும் "முடிக்கவில்லை" ஆகும் (முந்தைய நாட்கள் மாறாது) */
function unmarkIfUndone(n) {
  const k = today();
  const at = (S.doneAt || {})[n];
  if (n !== S.day || (S.done[k] !== n && at !== k)) return false;
  const p = parts(n);
  if (p.med && p.body && p.eng && p.ml) return false;
  if (S.done[k] === n) delete S.done[k];
  if (at === k) delete S.doneAt[n];
  if (n === PROGRAM && S.finished && S.finished.date === k) S.finished = null;
  save(); return true;
}
/* ஒவ்வொரு தேதியின் முடிவில் பயிற்சி நாளின் நிலை (பயணக் கணக்குக்காக).
   அன்று புதிதாக என்ன செய்தீர்கள் = அன்றைய நிலை − அதே பயிற்சி நாளின் முந்தைய தேதி நிலை */
function logAct(n) {
  if (n !== S.day) return;
  const p = parts(n);
  S.act = S.act || {};
  S.act[today()] = { n, med: p.med, body: p.body, eng: p.eng, ml: p.ml };
  save();
}
const PART_NAMES = { med: "தியானம்", body: "உடல்", eng: "English", ml: "Coding" };
/* ஒரு தேதியில் என்ன நடந்தது: full / busy / part / none, கூடவே அன்று செய்த பகுதிகள் */
function dateInfo(k, doneDates) {
  if (doneDates.has(k)) return { st: "full", did: [] };
  if (S.busy && S.busy[k] != null) return { st: "busy", did: [] };
  const a = (S.act || {})[k], did = [];
  if (a) {
    const prevK = Object.keys(S.act).filter(x => x < k && S.act[x].n === a.n).sort().pop();
    const pr = prevK ? S.act[prevK] : {};
    ["med", "body", "eng", "ml"].forEach(x => { if (a[x] && !pr[x]) did.push(x); });
  }
  if (!did.includes("eng") && (S.w.rev[k] || 0) > 0) did.push("eng");
  return { st: did.length ? "part" : "none", did };
}
/* 168-வது நாள் முடிந்ததும் ஒருமுறை மட்டும் பதிவு */
function checkFinished() {
  if (S.finished || S.day < PROGRAM || !isDone(PROGRAM)) return false;
  const start = S.created || today();
  S.finished = { date: today(), days: daysBetween(start, today()) + 1 };
  save(); return true;
}
function celebrate() {
  logAct(viewDay);
  if (markIfDone(viewDay)) { if (checkFinished()) { toast("🏆 168 நாள் பயணம் முடிந்தது! " + S.finished.days + " நாட்களில்!"); location.hash = "#journey"; } else toast("இன்றைய பயிற்சி முழுதும் முடிந்தது! 🎉"); }
  else if (unmarkIfUndone(viewDay)) toast("ஒரு பகுதி மீண்டும் திறக்கப்பட்டது. நாள் இன்னும் முடியவில்லை.");
  else checkBusy();
}
/* தொடர் நாட்கள்: முழு நாள் அல்லது பிஸியான நாள் முறை முடித்த தேதிகள் */
function streakDates() { return Object.keys(S.done).concat(Object.keys(S.busy || {})); }
function busyThisWeek() { const from = addDays(today(), -6); return Object.keys(S.busy || {}).filter(k => k >= from).length; }
function busyState() { const b = S.busyDay; return b && b.date === today() ? b : null; }
function checkBusy() {
  const b = busyState();
  if (b && !S.busy[today()] && b.med && b.body && reviewDone()) {
    S.busy[today()] = S.day; save();
    toast("பிஸியான நாள் முடிந்தது. தொடர் நாட்கள் 🔥 காப்பாற்றப்பட்டன!");
  }
}
function streak() {
  const set = new Set(streakDates());
  let d = today();
  if (!set.has(d)) d = addDays(d, -1);
  let c = 0;
  while (set.has(d)) { c++; d = addDays(d, -1); }
  return c;
}
function bestStreak() {
  const ks = [...new Set(streakDates())].sort();
  let best = 0, cur = 0, prev = null;
  ks.forEach(k => { cur = prev && daysBetween(prev, k) === 1 ? cur + 1 : 1; best = Math.max(best, cur); prev = k; });
  return best;
}

let toastT;
function toast(msg) {
  let el = document.querySelector(".toast");
  if (!el) { el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2600);
}

/* ---------- sound, speech, wake lock ---------- */
let actx;
function bell() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime;
    [528, 792].forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(i ? 0.08 : 0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 3.6);
    });
  } catch (e) {}
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}
const canSpeak = "speechSynthesis" in window;
function speak(text) {
  if (!canSpeak) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const vs = speechSynthesis.getVoices();
  const v = vs.find(v => /en[-_]IN/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang));
  if (v) u.voice = v;
  u.lang = v ? v.lang : "en-US"; u.rate = 0.85;
  speechSynthesis.speak(u);
}
let wake = null;
async function keepAwake(on) {
  try {
    if (on && "wakeLock" in navigator) wake = await navigator.wakeLock.request("screen");
    else if (!on && wake) { await wake.release(); wake = null; }
  } catch (e) {}
}

/* ---------- icons ---------- */
const I = {
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>',
  speak: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 10v4h4l5 4V6L7 10H3zm13.5 2a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z"/></svg>'
};
function speakBtn(text, label) {
  return canSpeak ? `<button class="speak" data-act="speak" data-text="${esc(text)}" aria-label="${esc(label)} உச்சரிப்பைக் கேள்">${I.speak}</button>` : "";
}

/* ---------- views ---------- */
let tab = "today";
let viewDay = S.day;
let lawOpen = null;
let bodyView = null;       // "walk" | "work" (அன்றைய திரையில் தேர்வு)
let revShow = false;       // மீள்பார்வை அட்டையில் பொருள் தெரிகிறதா
let sleepEdit = false;

function render() {
  if (locked) { $app.innerHTML = ""; return; }
  document.querySelectorAll("nav.tabs a").forEach(a => {
    const on = a.dataset.tab === tab;
    a.classList.toggle("on", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  if (tab === "today") renderToday();
  else if (tab === "words") renderWords();
  else if (tab === "journey") renderJourney();
  else if (tab === "law") renderLaw();
  else renderSettings();
}

/* ---------- Phone-ல் app ஆக நிறுவுதல் ---------- */
let installEvt = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; if (location.hash === "" || location.hash === "#today") render(); });
addEventListener("appinstalled", () => { installEvt = null; toast("முயற்சி phone-ல் நிறுவப்பட்டது ✔"); render(); });
function installBanner() {
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if (standalone) return "";
  try { if (localStorage.getItem("muyarchi-install-hide") === today()) return ""; } catch (e) {}
  const ua = navigator.userAgent || "";
  const hide = `<button class="linkbtn" data-act="installhide">இன்று வேண்டாம்</button>`;
  if (/FBAN|FBAV|Instagram|WhatsApp|; wv\)|Line\//i.test(ua))
    return `<div class="banner"><span>📲 இது WhatsApp / Facebook உள்ளே திறந்த பக்கம். இங்கிருந்து நிறுவ முடியாது. மேலே ⋮ அழுத்தி <b>"Open in Chrome"</b> (iPhone-ல் Safari) தேர்ந்தெடுங்கள்.</span>${hide}</div>`;
  if (/iPhone|iPad|iPod/.test(ua))
    return `<div class="banner"><span>📲 iPhone-ல் நிறுவ: <b>Safari</b>-ல் இந்தப் பக்கத்தைத் திறந்து, கீழே Share பொத்தான் (⬆) → <b>Add to Home Screen</b>.</span>${hide}</div>`;
  if (installEvt)
    return `<div class="banner"><span>📲 முயற்சியை phone-ல் app ஆக நிறுவலாம். Internet இல்லாமலும் வேலை செய்யும்.</span><button class="btn" data-act="install">App ஆக நிறுவு</button>${hide}</div>`;
  if (/Android/i.test(ua))
    return `<div class="banner"><span>📲 நிறுவ: <b>Chrome</b>-ல் மேல் வலது ⋮ → <b>Install app</b> அல்லது <b>Add to Home screen</b>.</span>${hide}</div>`;
  return "";
}
function backupBanner() {
  const any = Object.values(S.days).some(d => d.med || d.eng || d.ml || d.body) || Object.keys(S.w.cards).length > 0 || Object.keys(S.law).length > 0 || (S.cases || []).length > 0;
  if (!any) return "";
  const age = S.lastBackup ? daysBetween(S.lastBackup.slice(0, 10), today()) : null;
  /* 3 நாளுக்குள் விசாரணை இருந்தால், 3 நாளுக்கு மேலான backup-ஐயும் நினைவூட்டும் */
  const hear = nextHearings(3)[0];
  if (hear && (age === null || age >= 3)) {
    const last = age === null ? "இதுவரை backup எடுக்கவில்லை." : `கடைசி backup ${age} நாள் முன்பு.`;
    return `<div class="banner"><span>⚖ ${whenText(hear.next)} விசாரணை (${esc(hear.title || "என் வழக்கு")}). ${last} வழக்குக் குறிப்புகள், PDF-கள் பாதுகாப்பாக இருக்க இப்போதே backup எடுங்கள்.</span><a class="btn ghost" href="#settings">Backup எடு</a></div>`;
  }
  if (age !== null && age < 7) return "";
  const msg = age === null ? "இதுவரை backup எடுக்கவில்லை." : `கடைசி backup ${age} நாள் முன்பு.`;
  return `<div class="banner"><span>${msg} Phone மாறினாலும் தொடர, backup எடுங்கள்.</span><a class="btn ghost" href="#settings">Backup எடு</a></div>`;
}

function sleepDur(r) { let m = toMin(r.wake) - toMin(r.bed); if (m <= 0) m += 1440; return m; }
function sleepCard() {
  const t = today(), r = S.sleep[t];
  if (r && !sleepEdit) {
    const m = sleepDur(r);
    return `<section class="card night compact" id="c-sleep"><div class="card-h"><h2>நேற்றிரவுத் தூக்கம்</h2><span class="tagline">${hm(m)}</span></div>
      <p class="small">${esc(r.bed)} → ${esc(r.wake)} · விழித்தது ${r.wakes === 3 ? "3+" : r.wakes} முறை · தரம் ${"★".repeat(r.q)}${"☆".repeat(5 - r.q)}
      <button class="linkbtn" data-act="sleepedit">மாற்று</button></p>
      ${m < 420 ? `<p class="small warnline">7 மணி நேரத்துக்குக் குறைவு. இன்று இரவு ${esc(S.sleepGoal.bed)}-க்குள் படுக்க முயலுங்கள்.</p>` : ""}</section>`;
  }
  const v = r || { bed: S.sleepGoal.bed, wake: S.sleepGoal.wake, wakes: 1, q: 3 };
  return `<section class="card night" id="c-sleep"><div class="card-h"><h2>நேற்றிரவுத் தூக்கம்</h2><span class="tagline">30 வினாடி</span></div>
    <div class="two">
      <label class="f">படுத்த நேரம்<input type="time" id="sbed" value="${esc(v.bed)}"></label>
      <label class="f">எழுந்த நேரம்<input type="time" id="swake" value="${esc(v.wake)}"></label>
    </div>
    <div class="f">இரவில் எத்தனை முறை விழித்தீர்கள்?
      <div class="seg" role="group">${[0, 1, 2, 3].map(i => `<button class="${v.wakes === i ? "on" : ""}" data-act="swakes" data-i="${i}" aria-pressed="${v.wakes === i}">${i === 3 ? "3+" : i}</button>`).join("")}</div></div>
    <div class="f">தூக்கம் எப்படி இருந்தது?
      <div class="seg" role="group">${[1, 2, 3, 4, 5].map(i => `<button class="${v.q === i ? "on" : ""}" data-act="sq" data-i="${i}" aria-pressed="${v.q === i}">${["😫", "😕", "😐", "🙂", "😴"][i - 1]}</button>`).join("")}</div></div>
    <div class="row"><button class="btn" data-act="sleepsave">பதிவு செய்</button></div></section>`;
}
let sleepDraft = null;

function renderToday() {
  const n = viewDay, isCur = n === S.day;
  if (isCur) ensureNew(n);
  const d = D(n), p = parts(n), ep = engParts(n);
  const med = medFor(n), ml = mlFor(n), lvl = levelOf(n);
  const dayDone = isDone(n);
  const q = QUOTES[(n - 1) % QUOTES.length];
  const bv = d.body || bodyView || bodyRec(n);

  let h = `
  <header class="top">
    <div>
      <p class="muted small">${S.name ? esc(S.name) + " · " : ""}${esc(lvl.name)} · வாரம் ${weekOf(n) + 1}</p>
      <h1>நாள் ${n}${n <= PROGRAM ? ` <span class="muted" style="font-size:1rem">/ ${PROGRAM}</span>` : ""}</h1>
    </div>
    <div class="daynav">
      <span class="chip" title="தொடர் நாட்கள்">🔥 ${streak()}</span>
      <button class="iconbtn" data-act="prev" aria-label="முந்தைய நாள்" ${n <= 1 ? "disabled" : ""}>${I.left}</button>
      <button class="iconbtn" data-act="next" aria-label="அடுத்த நாள்" ${n >= S.day ? "disabled" : ""}>${I.right}</button>
    </div>
  </header>
  <div class="quote">${esc(q)}</div>
  ${isCur ? installBanner() : ""}
  ${isCur ? backupBanner() : ""}
  ${!isCur ? `<div class="banner"><span>நீங்கள் நாள் ${n}-ஐப் பார்க்கிறீர்கள். இன்றைய பயிற்சி: நாள் ${S.day}.</span><button class="btn ghost" data-act="gocur">இன்றைய நாளுக்குச் செல்</button></div>` : ""}
  <div class="summary">
    <a class="pill med ${p.med ? "done" : ""}" href="#c-med"><span class="dot"></span><span class="l">தியானம்</span></a>
    <a class="pill fit ${p.body ? "done" : ""}" href="#c-body"><span class="dot"></span><span class="l">உடல்</span></a>
    <a class="pill eng ${p.eng ? "done" : ""}" href="#c-eng"><span class="dot"></span><span class="l">English</span></a>
    <a class="pill ml ${p.ml ? "done" : ""}" href="#c-ml"><span class="dot"></span><span class="l">Coding</span></a>
  </div>`;

  if (isCur) h += hearingBanner();
  if (isCur && !dayDone) h += busyBlock();

  if (dayDone) {
    if (isCur) { markIfDone(n); checkFinished(); }   // முடிந்த நாள் பதிவாகாமல் போகக் கூடாது
    h += `<div class="celebrate"><h2>நாள் ${n} முடிந்தது ✔</h2>
      <p>${n === PROGRAM ? "168 நாள், 3 நிலைகள்: முடித்துவிட்டீர்கள்! இனி தொடர் தேர்ச்சி நிலை." : "நாளை (அதிகாலை 3 மணிக்குப் பிறகு) அடுத்த நாள் தானாகத் திறக்கும். இப்போது இரவு வழக்கத்தை மட்டும் செய்யுங்கள்."}</p>
      ${isCur ? `<button class="btn ghost" data-act="advance">நேரம் இருக்கிறது, அடுத்த நாளை இப்போதே தொடங்கு</button>` : ""}</div>`;
  }

  if (isCur) h += sleepCard() + moodCard();

  // தியானம்
  h += `
  <section class="card med" id="c-med">
    <div class="card-h"><h2>தியானம்</h2><span class="tagline">${med.min} நிமிடம்</span></div>
    <p><b>${esc(med.title)}</b></p>
    <ol class="steps">${med.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
    <p class="goal">${esc(med.goal)}</p>
    <div class="row">
      ${p.med ? `<span class="badge-done">✔ முடிந்தது${d.medMin ? ` (${d.medMin} நிமிடம்)` : ""}</span><button class="btn ghost" data-act="timer">மீண்டும் செய்</button><button class="btn ghost" data-act="medoff">✔ நீக்கு</button>`
              : `<button class="btn" data-act="timer">டைமரைத் தொடங்கு</button><button class="btn ghost" data-act="medmanual">டைமர் இல்லாமல் செய்தேன்</button>`}
    </div>
  </section>`;

  // உடல்
  const wk = walkFor(n), wo = workoutFor(n), rec = bodyRec(n);
  h += `
  <section class="card fit" id="c-body">
    <div class="card-h"><h2>நடை / உடற்பயிற்சி</h2><span class="tagline">${bv === "walk" ? wk.min + " நிமிடம்" : "20–25 நிமிடம்"}</span></div>
    <p class="muted small">இரண்டில் ஏதாவது ஒன்று போதும். இன்றைய பரிந்துரை: <b>${rec === "walk" ? "நடை" : "உடற்பயிற்சி"}</b>.</p>
    <div class="seg wide" role="group">
      <button class="${bv === "walk" ? "on" : ""}" data-act="bview" data-v="walk" aria-pressed="${bv === "walk"}">🚶 நடை</button>
      <button class="${bv === "work" ? "on" : ""}" data-act="bview" data-v="work" aria-pressed="${bv === "work"}">💪 உடற்பயிற்சி</button>
    </div>
    ${bv === "walk" ? `
      <p><b>${wk.min} நிமிட நடை.</b> ${esc(wk.note)}</p>` : `
      <p><b>நிலை: ${esc(wo.name)}</b></p>
      <table class="sets"><tbody>${wo.sets.map(s => `<tr><td>${esc(s[0])}</td><td>${esc(s[1])}</td></tr>`).join("")}</tbody></table>
      <p class="small muted">${esc(WARMUP)}</p>`}
    <div class="row">
      ${p.body ? `<span class="badge-done">✔ ${d.body === "work" ? "உடற்பயிற்சி" : "நடை"} முடிந்தது${d.bodyMin ? ` (${d.bodyMin} நிமிடம்)` : ""}</span><button class="btn ghost" data-act="bodyoff">✔ நீக்கு</button>`
        : bv === "walk" ? `<button class="btn" data-act="walktimer">நடை டைமர்</button><button class="btn ghost" data-act="bodydone" data-v="walk">நடந்தேன்</button>`
        : `<button class="btn" data-act="worktimer">25 நிமிட டைமர்</button><button class="btn ghost" data-act="bodydone" data-v="work">செய்தேன்</button>`}
    </div>
    <p class="disclaim small">${esc(BODY_SAFETY)}</p>
  </section>`;

  // English
  const nw = d.nw || [];
  const due = isCur ? dueList() : [];
  const revLeft = isCur ? Math.max(0, Math.min(due.length, REV_CAP - revToday())) : 0;
  h += `
  <section class="card eng" id="c-eng">
    <div class="card-h"><h2>English</h2><span class="tagline">15 நிமிடம்</span></div>
    <p class="muted small">இன்றைய புதிய வார்த்தைகள். ஏற்கனவே தெரிந்தால் "தெரியும்" அழுத்துங்கள், புதிய வார்த்தை வரும். கற்றவற்றுக்கு ✔ போடுங்கள்: அவை தானாக மீள்பார்வைக்கு வரும்.</p>
    <div class="words">
      ${nw.filter(k => !S.w.known[k]).map(k => {
        const e = entry(k), learned = !!S.w.cards[k];
        return `
      <div class="word ${learned ? "learned" : ""}">
        <span class="w">${esc(e.w)}${e.pos ? `<span class="pos">${esc(e.pos)}</span>` : ""}${e.lv ? `<span class="lv">${esc(WB_LEVELS[e.lv] || "")}</span>` : `<span class="lv">என் சொல்</span>`}</span>
        <span class="ta">${esc(e.ta)}</span>
        ${e.ex ? `<span class="ex">${esc(e.ex)}</span>` : ""}
        <span class="links">${!learned && isCur ? `<button class="linkbtn" data-act="known" data-k="${esc(k)}">ஏற்கனவே தெரியும்</button>` : ""}<a class="linkbtn" href="${esc(dictLink(e.w))}" target="_blank" rel="noopener">உதாரணங்கள் ↗</a></span>
        <span class="acts">
          ${speakBtn(e.w + (e.ex ? ". " + e.ex : ""), e.w)}
          <button class="learn" data-act="learn" data-k="${esc(k)}" aria-pressed="${learned}" aria-label="${esc(e.w)} கற்றேன்">${learned ? "✓" : ""}</button>
        </span>
      </div>`; }).join("")}
      ${nw.length === 0 ? `<p class="muted">சொல் வங்கியில் புதிய வார்த்தைகள் இல்லை. "சொற்கள்" பகுதியில் உங்கள் சொந்த வார்த்தைகளைச் சேருங்கள்.</p>` : ""}
      ${wordFilesMissing() ? `<p class="small warnline">⚠ சொல் வங்கிக் கோப்பு (<b>words.js</b>) ஏற்றப்படவில்லை. அதனால் 10,055 வார்த்தைகளுக்குப் பதில் அடிப்படை வார்த்தைகள் மட்டும் வருகின்றன. GitHub-ல் <b>words.js</b> கோப்பை upload செய்யுங்கள்.</p>` : ""}
    </div>
    ${nw.some(k => S.w.known[k]) ? `<p class="small muted">ஏற்கனவே தெரிந்தவை: ${nw.filter(k => S.w.known[k]).map(k => esc(entry(k).w)).join(", ")}</p>` : ""}
    <h3 class="sub">இன்றைய பயிற்சி (5–10 நிமிடம்)</h3>
    <label class="check"><input type="checkbox" data-act="eng" ${d.eng ? "checked" : ""}><span>${esc(practiceFor(n))}</span></label>
    ${isCur ? reviewBlock(due, revLeft) : ""}
  </section>`;

  // Coding / ML
  h += `
  <section class="card ml" id="c-ml">
    <div class="card-h"><h2>Coding · Machine Learning</h2><span class="tagline">${ml.min} நிமிடம்</span></div>
    <p class="muted small">${esc(ml.week)}</p>
    <h3 style="font-size:1.15rem">${esc(ml.t)}</h3>
    ${ml.e ? `<p>${esc(ml.e)}</p>` : ""}
    ${ml.c ? `<div class="codebox"><pre><code>${esc(ml.c)}</code></pre><button class="copy" data-act="copy">நகலெடு</button></div>` : ""}
    <div class="task"><b>இன்றைய பணி: </b>${esc(ml.task)}</div>
    <div class="row">
      <a class="btn ghost" href="${esc(ml.link)}" target="_blank" rel="noopener">பாடம் / இணைப்பு</a>
      <a class="btn ghost" href="https://colab.research.google.com/#create=true" target="_blank" rel="noopener">Colab திற</a>
      ${p.ml ? `<button class="btn done" data-act="ml">✔ முடிந்தது</button>` : `<button class="btn" data-act="ml">பாடம் முடிந்தது</button>`}
    </div>
  </section>`;

  if (isCur) h += focusCard();

  // இரவு
  if (isCur) {
    const nt = N(today());
    h += `
    <section class="card night" id="c-night">
      <div class="card-h"><h2>இரவு வழக்கம்</h2><span class="tagline">ஆழ்ந்த தூக்கத்துக்கு</span></div>
      ${NIGHT_CHECKS.map((c, i) => `<label class="check"><input type="checkbox" data-act="nchk" data-i="${i}" ${nt.checks.includes(i) ? "checked" : ""}><span>${esc(c)}</span></label>`).join("")}
      <label class="f">கவலை நோட்டு: மனதில் உள்ளதை இங்கே இறக்கி வையுங்கள்
        <textarea rows="4" id="worry" data-field="worry" placeholder="எதைப் பற்றி யோசிக்கிறேன்? நாளை எப்போது அதைப் பார்ப்பேன்?">${esc(nt.worry)}</textarea></label>
      <div class="f">இன்று நன்றாக நடந்த 3 விஷயங்கள் (சிறியதும் போதும்)
        ${[0, 1, 2].map(i => `<input type="text" id="g${i}" data-field="good" data-i="${i}" value="${esc((nt.good || [])[i] || "")}" placeholder="${["எ.கா. காலை தியானம் செய்தேன்", "எ.கா. ஒரு புதிய வார்த்தை பயன்படுத்தினேன்", "எ.கா. நண்பருடன் நல்ல உரையாடல்"][i]}">`).join("")}</div>
      <div class="f">நாளைய 3 முக்கிய வேலைகள்
        ${[0, 1, 2].map(i => `<input type="text" id="t${i}" data-field="t" data-i="${i}" value="${esc(nt.t[i])}" placeholder="${i + 1}.">`).join("")}</div>
      <div class="row"><button class="btn" data-act="breath">4–6 மூச்சுப் பயிற்சி (5 நிமிடம்)</button></div>
      <p class="muted small">இலக்கு: ${esc(S.sleepGoal.bed)}-க்குப் படுக்கை, ${esc(S.sleepGoal.wake)}-க்கு எழுதல். படுக்கையில் எண்ணம் வந்தால்: "இதை நாளை பார்க்கலாம்" என்று சொல்லி மூச்சுக்குத் திரும்புங்கள். 20 நிமிடம் தூக்கம் வராவிட்டால் எழுந்து, மங்கலான வெளிச்சத்தில் அமைதியாக ஏதாவது படியுங்கள்.</p>
    </section>`;
  }
  $app.innerHTML = h;
}

/* பிஸியான நாள்: 20 நிமிடச் சுருக்கம். தொடர் நாட்கள் உடையாது, ஆனால் நாள் முன்னேறாது (பாடம் தவறாது). */
function busyBlock() {
  const b = busyState(), saved = !!S.busy[today()];
  if (!b) {
    return `<div class="busyoffer"><span>இன்று நேரம் குறைவா? 20 நிமிடச் சுருக்கம் செய்தாலும் தொடர் நாட்கள் உடையாது.</span>
      <button class="btn ghost" data-act="busyon">பிஸியான நாள்</button></div>`;
  }
  const rv = reviewDone(), wk = busyThisWeek();
  const row = (ok, label, btn) => `<div class="busyrow ${ok ? "ok" : ""}"><span class="dot"></span><span class="l">${label}</span>${ok ? "" : btn}</div>`;
  return `<section class="card busy" id="c-busy">
    <div class="card-h"><h2>பிஸியான நாள்</h2><span class="tagline">20 நிமிடம்</span></div>
    ${saved ? `<p class="badge-done">✔ இன்றைய தொடர் காப்பாற்றப்பட்டது. நாளை நாள் ${S.day} மீண்டும் வரும், பாடம் எதுவும் தவறாது.</p>` : `<p class="small muted">இந்த மூன்றும் முடித்தால் போதும். இன்றைய நாள் ${S.day} நாளையும் தொடரும்.</p>`}
    ${row(b.med, "5 நிமிட தியானம்", `<button class="btn ghost" data-act="busymed">டைமர்</button><button class="linkbtn" data-act="busymeddone">செய்தேன்</button>`)}
    ${row(b.body, "10 நிமிட நடை", `<button class="btn ghost" data-act="busywalk">டைமர்</button><button class="linkbtn" data-act="busywalkdone">நடந்தேன்</button>`)}
    ${row(rv, "English மீள்பார்வை (கீழே)", `<a class="btn ghost" href="#c-eng">செல்</a>`)}
    ${wk >= 2 && !saved ? `<p class="small warnline">இந்த வாரம் ஏற்கனவே ${wk} பிஸியான நாட்கள். வாரத்துக்கு 2-க்கு மேல் வேண்டாம்.</p>` : ""}
    <div class="row"><button class="linkbtn" data-act="busyoff">முழு நாள் பயிற்சிக்குத் திரும்பு</button></div>
  </section>`;
}

function reviewBlock(due, revLeft) {
  if (!Object.keys(S.w.cards).length) return "";
  if (revLeft === 0) {
    return `<h3 class="sub">மீள்பார்வை</h3><p class="badge-done">✔ இன்றைய மீள்பார்வை முடிந்தது${revToday() ? ` (${revToday()} வார்த்தைகள்)` : ""}.</p>`;
  }
  const k = due[0], e = entry(k), c = S.w.cards[k];
  return `<h3 class="sub">மீள்பார்வை <span class="muted small">இன்னும் ${revLeft}</span></h3>
    <div class="revcard">
      <p class="small muted">முன்பு கற்றது${c.l ? ` · ${c.l} முறை மறந்தது` : ""}. பொருளை நினைவுகூர்ந்த பிறகு திறங்கள்.</p>
      <div class="rw">${esc(e.w)} ${speakBtn(e.w, e.w)}</div>
      ${revShow ? `<div class="rta">${esc(e.ta)}</div>${e.ex ? `<div class="ex">${esc(e.ex)}</div>` : ""}
        <div class="row" style="justify-content:center"><button class="btn danger" data-act="grade" data-ok="0">மறந்துவிட்டேன்</button><button class="btn" data-act="grade" data-ok="1">நினைவிருந்தது</button></div>`
      : `<div class="row" style="justify-content:center"><button class="btn" data-act="reveal">பொருளைக் காட்டு</button></div>`}
    </div>`;
}

/* ---------- சொற்கள் tab ---------- */
let wq = "";
function renderWords() {
  const cards = S.w.cards, keys = Object.keys(cards);
  const mastered = keys.filter(k => cards[k].b >= MASTER).length;
  const known = Object.keys(S.w.known).length;
  const due = dueList().length;
  const used = usedSet();
  const total = WB.list.length + S.w.custom.filter(c => !WB.map[c.k]).length;
  const left = total - [...used].filter(k => WB.map[k] || S.w.custom.some(c => c.k === k)).length;
  const next = upcoming(20);
  const lvCounts = Object.keys(WB_LEVELS).map(lv => `<span>${esc(WB_LEVELS[lv])}: ${(WB.byLevel[lv] || []).length}</span>`).join("");
  $app.innerHTML = `
  <header class="top"><div><p class="muted small">சொல் வங்கி · ${total.toLocaleString("en-IN")} வார்த்தைகள்</p><h1>சொற்கள்</h1></div></header>
  <div class="stats">
    <div class="stat"><b>${keys.length}</b><span class="small muted">கற்றவை</span></div>
    <div class="stat"><b>${mastered}</b><span class="small muted">தேர்ச்சி (நீண்ட நினைவில்)</span></div>
    <div class="stat"><b>${due}</b><span class="small muted">இன்று மீள்பார்வைக்கு</span></div>
    <div class="stat"><b>${known}</b><span class="small muted">ஏற்கனவே தெரிந்தவை</span></div>
  </div>
  <section class="card eng">
    <div class="card-h"><h2>மறக்காமல் இருக்க</h2></div>
    <p class="small">✔ போட்ட ஒவ்வொரு வார்த்தையும் 1, 3, 7, 14, 30, 60, 120, 240 நாள் இடைவெளியில் தானாக மீண்டும் வரும் (spaced repetition). "நினைவிருந்தது" என்றால் இடைவெளி நீளும். "மறந்துவிட்டேன்" என்றால் நாளையே மீண்டும் வரும். 60 நாள் இடைவெளியைத் தாண்டியவை "தேர்ச்சி".</p>
  </section>
  <section class="card eng">
    <div class="card-h"><h2>அமைப்பு</h2></div>
    <div class="f">தினமும் எத்தனை புதிய வார்த்தைகள்?
      <div class="seg" role="group">${[5, 10, 15, 20].map(i => `<button class="${S.w.daily === i ? "on" : ""}" data-act="wdaily" data-i="${i}" aria-pressed="${S.w.daily === i}">${i}</button>`).join("")}</div></div>
    <div class="f">எந்த நிலையில் இருந்து தொடங்க?
      <div class="seg wrap" role="group">${[1, 2, 3, 4].map(i => `<button class="${S.w.start === i ? "on" : ""}" data-act="wstart" data-i="${i}" aria-pressed="${S.w.start === i}">${esc(WB_LEVELS[i])}</button>`).join("")}</div></div>
    <div class="f">கூடுதல் தொகுப்புகள் (5-ல் 1 வார்த்தை இவற்றில் இருந்து)
      ${WB_PACKS.map(pk => `<label class="check"><input type="checkbox" data-act="wpack" data-p="${pk}" ${S.w.packs[pk] ? "checked" : ""}><span>${esc(WB_LEVELS[pk])} (${(WB.byLevel[pk] || []).length})</span></label>`).join("")}</div>
    <p class="small muted">வங்கியில் மீதம்: ${Math.max(0, left).toLocaleString("en-IN")} · ${lvCounts}</p>
  </section>
  <section class="card eng">
    <div class="card-h"><h2>அடுத்து வரும் 20</h2></div>
    <p class="small muted">ஏற்கனவே தெரிந்தவற்றைத் தொட்டுக் குறியுங்கள், பிறகு கீழே உள்ள பொத்தானை அழுத்துங்கள். அவை தினசரிப் பட்டியலில் வராது.</p>
    <div class="pick">${next.map(e => `<label><input type="checkbox" class="pk" value="${esc(e.k)}"><b>${esc(e.w)}</b><span>${esc(e.ta)}</span></label>`).join("") || `<p class="muted">வார்த்தைகள் இல்லை.</p>`}</div>
    ${next.length ? `<div class="row"><button class="btn" data-act="markknown">குறித்தவை தெரியும்</button></div>` : ""}
  </section>
  <section class="card eng" id="addword">
    <div class="card-h"><h2>என் சொந்த வார்த்தை</h2><span class="tagline">${S.w.custom.length}</span></div>
    <p class="small muted">நீங்கள் சேர்க்கும் வார்த்தைகள் அடுத்த நாட்களில் முதலில் வரும்.</p>
    <label class="f">வார்த்தை<input type="text" id="nwword" autocomplete="off" autocapitalize="off"></label>
    <label class="f">தமிழ்ப் பொருள்<input type="text" id="nwta"></label>
    <label class="f">உதாரண வாக்கியம் (விருப்பம்)<input type="text" id="nwex"></label>
    <div class="row"><button class="btn" data-act="addword">சேர்</button></div>
    <details><summary class="small">பல வார்த்தைகளை ஒரே முறையில் சேர்க்க</summary>
      <p class="small muted">ஒரு வரிக்கு ஒன்று: <code>வார்த்தை | பொருள் | உதாரணம்</code></p>
      <textarea rows="5" id="bulk" placeholder="diligent | விடாமுயற்சியுள்ள | She is a diligent student."></textarea>
      <div class="row"><button class="btn ghost" data-act="bulkadd">அனைத்தையும் சேர்</button></div>
    </details>
  </section>
  <section class="card eng">
    <div class="card-h"><h2>என் சொல்வளம்</h2><span class="tagline">${keys.length + S.w.custom.length}</span></div>
    <input type="text" id="vq" data-act="vsearch" value="${esc(wq)}" placeholder="தேடுங்கள் (English அல்லது தமிழ்)">
    <div class="vocab" id="vocab">${vocabRows()}</div>
  </section>`;
}
function vocabRows() {
  const set = new Set(Object.keys(S.w.cards));
  S.w.custom.forEach(c => set.add(c.k));
  const rows = [...set].map(k => entry(k)).sort((a, b) => a.k < b.k ? -1 : 1);
  if (!rows.length) return `<p class="muted">✔ போடும் வார்த்தைகளும் நீங்கள் சேர்க்கும் வார்த்தைகளும் இங்கே வரும்.</p>`;
  return rows.map(e => {
    const c = S.w.cards[e.k], isC = S.w.custom.some(x => x.k === e.k);
    const st = c ? (c.b >= MASTER ? "தேர்ச்சி" : "அடுத்து " + shortDate(c.due)) : "இன்னும் கற்கவில்லை";
    return `<div data-k="${esc((e.w + " " + e.ta).toLowerCase())}"${wq && !(e.w + " " + e.ta).toLowerCase().includes(wq) ? " hidden" : ""}>
      <span><b>${esc(e.w)}</b> <span class="small muted">${esc(st)}</span></span><span class="r">${esc(e.ta)}${isC ? ` <button class="linkbtn" data-act="delword" data-k="${esc(e.k)}" aria-label="${esc(e.w)} நீக்கு">நீக்கு</button>` : ""}</span></div>`;
  }).join("");
}
function addCustom(w, ta, ex) {
  w = String(w || "").trim(); ta = String(ta || "").trim(); ex = String(ex || "").trim();
  if (!w || !ta) return false;
  const k = w.toLowerCase();
  if (S.w.custom.some(c => c.k === k)) return false;
  S.w.custom.push({ k, w, pos: "", ta, ex, lv: 0 });
  return true;
}

/* ---------- மனநிலைப் பதிவு ---------- */
const MOOD_ROWS = [
  { k: "m", label: "மனநிலை", faces: ["😞", "😕", "😐", "🙂", "😄"] },
  { k: "e", label: "ஆற்றல்", faces: ["😩", "🥱", "😐", "💪", "⚡"] },
  { k: "a", label: "பதற்றம், அதிக யோசனை", faces: ["😌", "🙂", "😐", "😟", "😰"] }
];
let moodEdit = false;
function moodCard() {
  const r = S.mood[today()];
  if (r && !moodEdit) {
    return `<section class="card mind compact" id="c-mood"><div class="card-h"><h2>இன்றைய மனநிலை</h2><span class="tagline">பதிவானது</span></div>
      <p class="small">${MOOD_ROWS.map(x => `${esc(x.label)} ${x.faces[r[x.k] - 1]}`).join(" · ")} <button class="linkbtn" data-act="moodedit">மாற்று</button></p>
      <p class="small"><a href="#fears" class="linkbtn" data-act="gofears">ஏதாவது தொடங்கப் பயமா? அச்சச் சோதனை எழுதுங்கள் →</a></p></section>`;
  }
  const v = r || {};
  return `<section class="card mind" id="c-mood"><div class="card-h"><h2>இன்றைய மனநிலை</h2><span class="tagline">10 வினாடி</span></div>
    ${MOOD_ROWS.map(x => `<div class="f">${esc(x.label)}<div class="seg faces" role="group">${x.faces.map((f, i) => `<button class="${v[x.k] === i + 1 ? "on" : ""}" data-act="moodpick" data-k="${x.k}" data-i="${i + 1}" aria-pressed="${v[x.k] === i + 1}" aria-label="${esc(x.label)} ${i + 1} / 5">${f}</button>`).join("")}</div></div>`).join("")}
    <div class="row"><button class="btn" data-act="moodsave">பதிவு செய்</button></div></section>`;
}

/* ---------- கவனப் பயிற்சி (Pomodoro) ---------- */
function F(k) { return S.focus[k] || (S.focus[k] = { s: 0, min: 0, d: [] }); }
function focusCard() {
  const f = S.focus[today()] || { s: 0, min: 0, d: [] };
  return `<section class="card focus" id="c-focus">
    <div class="card-h"><h2>கவனப் பயிற்சி</h2><span class="tagline">25 + 5 நிமிடம்</span></div>
    <p class="small muted">படிக்கும்போது, code எழுதும்போது பயன்படுத்துங்கள். கவனம் சிதறினால் அதை ஒரு வார்த்தையில் குறித்துவிட்டு வேலைக்குத் திரும்புங்கள். பிறகு பார்க்கலாம்.</p>
    <p>இன்று: <b>${f.s}</b> அமர்வு · <b>${f.min}</b> நிமிடம்${f.d.length ? ` · ${f.d.length} கவனச்சிதறல்` : ""}</p>
    ${f.d.length ? `<details><summary class="small">இன்று குறித்த கவனச்சிதறல்கள்</summary><ul class="list small">${f.d.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}
    <div class="row"><button class="btn" data-act="focus" data-m="25">25 நிமிடம் தொடங்கு</button><button class="btn ghost" data-act="focus" data-m="15">15 நிமிடம்</button></div>
  </section>`;
}
function focusOverlay(workMin) {
  const ov = document.createElement("div");
  ov.className = "overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "கவனப் பயிற்சி டைமர்");
  document.body.appendChild(ov);
  let phase = "work", left = workMin * 60000, total = left, end = Date.now() + left, running = true, iv, credited = false;
  const C = 2 * Math.PI * 54;
  const draw = () => {
    ov.innerHTML = `<p class="muted">${phase === "work" ? "கவனம் · " + workMin + " நிமிடம்" : "ஓய்வு · 5 நிமிடம்: எழுந்து நடங்கள், தண்ணீர் குடியுங்கள்"}</p>
      <div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" fill="none" stroke="var(--line)" stroke-width="6"/>
        <circle id="arc" cx="60" cy="60" r="54" fill="none" stroke="var(${phase === "work" ? "--ml" : "--med"})" stroke-width="6" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg>
        <div class="t" id="tt"></div></div>
      ${phase === "work" ? `<div class="distract"><input type="text" id="dx" maxlength="60" placeholder="கவனம் சிதறியதா? ஒரு வார்த்தை (எ.கா. phone)" aria-label="கவனச்சிதறல்"><button class="btn ghost" id="dxa">குறி</button></div><p class="small muted" id="dxc"></p>` : ""}
      <div class="row" style="justify-content:center">${phase === "done" ? `<button class="btn" id="again">இன்னொரு அமர்வு</button><button class="btn ghost" id="tx">முடி</button>` : `<button class="btn" id="tp">${running ? "இடைநிறுத்து" : "தொடர்"}</button><button class="btn ghost" id="tx">${phase === "break" ? "ஓய்வைத் தவிர்" : "நிறுத்து"}</button>`}</div>`;
    const tp = ov.querySelector("#tp");
    if (tp) tp.onclick = () => { running = !running; if (running) end = Date.now() + left; tp.textContent = running ? "இடைநிறுத்து" : "தொடர்"; keepAwake(running); };
    ov.querySelector("#tx").onclick = () => {
      if (phase === "break") { phase = "done"; clearInterval(iv); keepAwake(false); draw(); return; }
      clearInterval(iv); keepAwake(false); ov.remove(); render();
    };
    const again = ov.querySelector("#again");
    if (again) again.onclick = () => { ov.remove(); focusOverlay(workMin); };
    const dx = ov.querySelector("#dx"), dxa = ov.querySelector("#dxa");
    if (dx) {
      const add = () => { const v = dx.value.trim(); if (!v) return; F(today()).d.push(v.slice(0, 60)); save(); dx.value = ""; ov.querySelector("#dxc").textContent = "குறிக்கப்பட்டது. இப்போது வேலைக்குத் திரும்புங்கள்."; };
      dxa.onclick = add; dx.addEventListener("keydown", e => { if (e.key === "Enter") add(); });
    }
    tick();
  };
  const tick = () => {
    if (phase === "done") { const tt = ov.querySelector("#tt"); if (tt) tt.textContent = "✔"; return; }
    if (running) left = Math.max(0, end - Date.now());
    const s = Math.ceil(left / 1000), tt = ov.querySelector("#tt"), arc = ov.querySelector("#arc");
    if (tt) tt.textContent = pad(Math.floor(s / 60)) + ":" + pad(s % 60);
    if (arc) arc.setAttribute("stroke-dashoffset", String(C * (1 - left / total)));
    if (left <= 0) {
      bell();
      if (phase === "work") {
        if (!credited) { const f = F(today()); f.s++; f.min += workMin; save(); credited = true; }
        phase = "break"; left = total = 5 * 60000; end = Date.now() + left; draw();
      } else { phase = "done"; keepAwake(false); draw(); }
    }
  };
  keepAwake(true); bell();
  draw();
  iv = setInterval(tick, 250);
}

/* ---------- அச்சச் சோதனை, முன்னெச்சரிக்கைத் திட்டம் ---------- */
let fearForm = false, fearClose = null;
function grabFear() {
  if (!fearForm) return;
  const v = id => { const e = document.getElementById(id); return e ? e.value.trim() : undefined; };
  ["task", "fear", "plan"].forEach(k => { const x = v("fe_" + k); if (x !== undefined) fearForm[k] = x.slice(0, 300); });
}
function fearStats() {
  const closed = S.fears.filter(f => f.out);
  const no = closed.filter(f => f.out === "no").length, part = closed.filter(f => f.out === "part").length;
  const avgE = closed.length ? closed.reduce((a, f) => a + f.exp, 0) / closed.length : 0;
  const avgA = closed.length ? closed.reduce((a, f) => a + (f.act || 0), 0) / closed.length : 0;
  return { n: closed.length, no, part, yes: closed.length - no - part, avgE, avgA };
}
function fearSection() {
  const open = S.fears.filter(f => !f.out), closed = S.fears.filter(f => f.out).slice(-5).reverse(), st = fearStats();
  const sev = (name, val) => `<div class="seg wrap sev" role="group">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => `<button class="${val === i ? "on" : ""}" data-act="sevpick" data-n="${name}" data-i="${i}" aria-pressed="${val === i}">${i}</button>`).join("")}</div>`;
  let h = `<section class="card mind" id="fears">
    <div class="card-h"><h2>அச்சச் சோதனை</h2><span class="tagline">${st.n ? st.n + " சோதனைகள்" : "புதியது"}</span></div>
    <p class="small muted">ஏதாவது முக்கியமானதைத் தொடங்கும் முன், பயத்தையும் அதற்கான திட்டத்தையும் எழுதுங்கள். முடிந்த பிறகு உண்மையில் என்ன நடந்தது என்று பதிவு செய்யுங்கள். காலப்போக்கில், பயந்தவை பெரும்பாலும் நடப்பதில்லை என்பதற்கு உங்களிடமே சான்று சேரும்.</p>`;
  if (st.n >= 1) {
    h += `<div class="fearstat"><b>${Math.round(st.no / st.n * 100)}%</b><span>பயந்தது நடக்கவே இல்லை</span></div>
      <p class="small">${st.n} சோதனைகளில்: நடக்கவில்லை ${st.no} · கொஞ்சம் நடந்தது ${st.part} · நடந்தது ${st.yes}. எதிர்பார்த்த மோசம் சராசரி ${st.avgE.toFixed(1)}/10, உண்மையில் ${st.avgA.toFixed(1)}/10.</p>`;
  }
  if (fearForm) {
    const d = fearForm;
    h += `<div class="fearform">
      <label class="f">என்ன செய்யப் போகிறேன்?<input type="text" id="fe_task" value="${esc(d.task || "")}" placeholder="எ.கா. Kaggle-ல் முதல் submission"></label>
      <label class="f">என்ன தவறு நடக்கும் என்று பயப்படுகிறேன்?<textarea id="fe_fear" rows="2" placeholder="எ.கா. code வேலை செய்யாது, நேரம் வீணாகும்">${esc(d.fear || "")}</textarea></label>
      <label class="f">அப்படி நடந்தால் நான் என்ன செய்வேன்? (முன்னெச்சரிக்கைத் திட்டம்)<textarea id="fe_plan" rows="2" placeholder="எ.கா. 15 நிமிடம் முயல்வேன். முடியாவிட்டால் கேள்வியைக் குறித்து அடுத்த படிக்குச் செல்வேன்">${esc(d.plan || "")}</textarea></label>
      <div class="f">அது நடந்தால் எவ்வளவு மோசமாக இருக்கும் என்று நினைக்கிறேன்? (1 = சிறிது, 10 = மிக மோசம்)${sev("exp", d.exp)}</div>
      <div class="row"><button class="btn" data-act="fearsave">சேமி</button><button class="btn ghost" data-act="fearcancel">ரத்து</button></div></div>`;
  } else {
    h += `<div class="row"><button class="btn" data-act="fearnew">புதிய அச்சச் சோதனை</button></div>`;
  }
  if (open.length) {
    h += `<h3 class="sub">முடிவு பதிவு செய்ய வேண்டியவை</h3>` + open.map(f => {
      const c = fearClose && fearClose.id === f.id ? fearClose : null;
      return `<div class="fearitem">
        <p><b>${esc(f.task)}</b> <span class="small muted">${esc(shortDate(f.date))}</span></p>
        <p class="small"><b>பயம்:</b> ${esc(f.fear)}</p>${f.plan ? `<p class="small"><b>திட்டம்:</b> ${esc(f.plan)}</p>` : ""}
        ${c ? `<div class="f">உண்மையில் என்ன நடந்தது?<div class="seg wrap" role="group">${[["no", "பயந்தது நடக்கவில்லை"], ["part", "கொஞ்சம் நடந்தது"], ["yes", "நடந்தது"]].map(([v, l]) => `<button class="${c.out === v ? "on" : ""}" data-act="outpick" data-v="${v}">${l}</button>`).join("")}</div></div>
          ${c.out && c.out !== "no" ? `<div class="f">உண்மையில் எவ்வளவு மோசமாக இருந்தது?${sev("act", c.act)}</div>` : ""}
          <label class="f">நான் கற்றது / எப்படிச் சமாளித்தேன்<textarea id="fe_learn" rows="2"></textarea></label>
          <div class="row"><button class="btn" data-act="fearclose" data-id="${f.id}">முடிவைச் சேமி</button><button class="btn ghost" data-act="fearclosecancel">ரத்து</button></div>`
        : `<div class="row"><button class="btn ghost" data-act="fearopen" data-id="${f.id}">என்ன நடந்தது என்று பதிவு செய்</button><button class="linkbtn" data-act="feardel" data-id="${f.id}">நீக்கு</button></div>`}
      </div>`; }).join("");
  }
  if (closed.length) {
    h += `<details><summary class="small">சமீபத்திய முடிவுகள்</summary>${closed.map(f => `<div class="fearitem done">
      <p><b>${esc(f.task)}</b> · ${{ no: "✔ நடக்கவில்லை", part: "கொஞ்சம் நடந்தது", yes: "நடந்தது" }[f.out]} <span class="small muted">(எதிர்பார்த்தது ${f.exp}/10, உண்மையில் ${f.act || 0}/10)</span></p>
      ${f.learn ? `<p class="small">${esc(f.learn)}</p>` : ""}</div>`).join("")}</details>`;
  }
  return h + `</section>`;
}

/* ---------- வார அறிக்கை ---------- */
function avg(a) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; }
function weekStats(fromK, toK) {
  const keys = []; for (let k = fromK; k <= toK; k = addDays(k, 1)) keys.push(k);
  const done = keys.filter(k => S.done[k] !== undefined).length, busy = keys.filter(k => S.busy && S.busy[k] !== undefined).length;
  const learned = Object.values(S.w.cards).filter(c => c.a >= fromK && c.a <= toK).length;
  const reviews = keys.reduce((a, k) => a + (S.w.rev[k] || 0), 0);
  const sl = keys.map(k => S.sleep[k]).filter(Boolean).map(sleepDur);
  const md = keys.map(k => S.mood[k]).filter(Boolean);
  const focusMin = keys.reduce((a, k) => a + ((S.focus[k] || {}).min || 0), 0);
  const fearsClosed = S.fears.filter(f => f.out && f.closed >= fromK && f.closed <= toK).length;
  return { done, busy, learned, reviews, sleep: avg(sl), mood: avg(md.map(x => x.m)), energy: avg(md.map(x => x.e)), anx: avg(md.map(x => x.a)), focusMin, fearsClosed };
}
/* கடைசி 30 நாட்களில் தொடர்புகள் (ஒவ்வொரு குழுவிலும் குறைந்தது 3 நாள் இருந்தால் மட்டும்) */
function insights() {
  const out = [], keys = []; for (let i = 0; i < 30; i++) keys.push(addDays(today(), -i));
  const dayN = k => S.done[k];
  const bodyOn = k => { const n = dayN(k); if (n !== undefined) return !!(S.days[n] || {}).body; return false; };
  const cmp = (filterA, filterB, metric, label, better) => {
    const A = keys.filter(k => S.mood[k] && filterA(k)).map(k => S.mood[k][metric]);
    const B = keys.filter(k => S.mood[k] && filterB(k)).map(k => S.mood[k][metric]);
    if (A.length >= 3 && B.length >= 3) {
      const a = avg(A), b = avg(B);
      if (Math.abs(a - b) >= 0.4) out.push(label(a, b));
    }
  };
  const slept7 = k => S.sleep[k] && sleepDur(S.sleep[k]) >= 420, slept6 = k => S.sleep[k] && sleepDur(S.sleep[k]) < 420;
  cmp(slept7, slept6, "a", (a, b) => a < b ? `7 மணி நேரத்துக்கு மேல் தூங்கிய நாட்களில் பதற்றம் குறைவு (${a.toFixed(1)} vs ${b.toFixed(1)}).` : `தூக்கம் அதிகமான நாட்களில் பதற்றம் குறையவில்லை (${a.toFixed(1)} vs ${b.toFixed(1)}). தூக்கத்தின் தரத்தையும் கவனியுங்கள்.`);
  cmp(slept7, slept6, "e", (a, b) => a > b ? `நன்றாகத் தூங்கிய நாட்களில் ஆற்றல் அதிகம் (${a.toFixed(1)} vs ${b.toFixed(1)}).` : `தூக்க நேரத்துக்கும் ஆற்றலுக்கும் தெளிவான தொடர்பு இன்னும் தெரியவில்லை.`);
  cmp(bodyOn, k => !bodyOn(k), "m", (a, b) => a > b ? `நடை/உடற்பயிற்சி செய்த நாட்களில் மனநிலை நன்றாக இருந்தது (${a.toFixed(1)} vs ${b.toFixed(1)}).` : `உடற்பயிற்சி நாட்களில் மனநிலை குறைவாக இருந்தது (${a.toFixed(1)} vs ${b.toFixed(1)}). களைப்பாக இருந்தால் நடையைத் தேர்ந்தெடுங்கள்.`);
  cmp(k => (S.focus[k] || {}).s > 0, k => !((S.focus[k] || {}).s > 0), "a", (a, b) => a < b ? `கவனப் பயிற்சி செய்த நாட்களில் பதற்றம் குறைவு (${a.toFixed(1)} vs ${b.toFixed(1)}).` : `கவனப் பயிற்சி நாட்களில் பதற்றம் சற்று அதிகம் (${a.toFixed(1)} vs ${b.toFixed(1)}). ஓய்வு இடைவேளைகளைத் தவிர்க்காதீர்கள்.`);
  const late = keys.filter(k => { if (!S.sleep[k]) return false; const b = toMin(S.sleep[k].bed); return b >= toMin("23:30") || b < toMin("05:00"); }).length;
  if (late >= 4) out.push(`கடந்த 30 நாட்களில் ${late} நாள் 11:30-க்குப் பிறகு படுத்தீர்கள். படுக்கும் நேரத்தை 15 நிமிடம் முன்னே நகர்த்தி முயலுங்கள்.`);
  return out;
}
function weeklyReport() {
  const t = today(), cur = weekStats(addDays(t, -6), t), prev = weekStats(addDays(t, -13), addDays(t, -7));
  const fmt = (v, d = 1) => v === null ? "–" : v.toFixed(d);
  const arrow = (a, b, goodUp = true) => (a === null || b === null || Math.abs(a - b) < 0.05) ? "" : ((a > b) === goodUp ? ' <span class="up">▲</span>' : ' <span class="down">▼</span>');
  const rows = [
    ["முழுமையாக முடித்த நாட்கள்", cur.done + " / 7", arrow(cur.done, prev.done)],
    ["பிஸியான நாட்கள்", String(cur.busy), ""],
    ["புதிதாகக் கற்ற வார்த்தைகள்", String(cur.learned), arrow(cur.learned, prev.learned)],
    ["மீள்பார்வை செய்த வார்த்தைகள்", String(cur.reviews), arrow(cur.reviews, prev.reviews)],
    ["சராசரித் தூக்கம்", cur.sleep === null ? "–" : hm(cur.sleep), arrow(cur.sleep, prev.sleep)],
    ["மனநிலை (5-ல்)", fmt(cur.mood), arrow(cur.mood, prev.mood)],
    ["ஆற்றல் (5-ல்)", fmt(cur.energy), arrow(cur.energy, prev.energy)],
    ["பதற்றம் (5-ல், குறைவு நல்லது)", fmt(cur.anx), arrow(cur.anx, prev.anx, false)],
    ["கவனப் பயிற்சி", cur.focusMin + " நிமிடம்", arrow(cur.focusMin, prev.focusMin)],
    ["அச்சச் சோதனைகள் முடிந்தவை", String(cur.fearsClosed), ""]
  ];
  const ins = insights();
  const good = [];
  for (let i = 0; i < 7; i++) ((S.nights[addDays(t, -i)] || {}).good || []).forEach(g => { if (g && g.trim()) good.push(g.trim()); });
  return `<section class="card" id="weekly">
    <div class="card-h"><h2>இந்த வாரம்</h2><span class="small muted">கடைசி 7 நாள் · ▲▼ முந்தைய வாரத்துடன் ஒப்பீடு</span></div>
    <table class="report"><tbody>${rows.map(r => `<tr><td>${esc(r[0])}</td><td>${r[1]}${r[2]}</td></tr>`).join("")}</tbody></table>
    <h3 class="sub">கவனித்தவை (கடைசி 30 நாள்)</h3>
    ${ins.length ? `<ul class="list small">${ins.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="small muted">தினமும் மனநிலையும் தூக்கமும் பதிவு செய்தால், 1–2 வாரங்களில் உங்களுக்கு எது உதவுகிறது என்று இங்கே காட்டப்படும்.</p>`}
    ${good.length ? `<h3 class="sub">இந்த வாரம் நன்றாக நடந்தவை</h3><ul class="list small">${good.slice(0, 10).map(g => `<li>${esc(g)}</li>`).join("")}</ul>` : ""}
  </section>`;
}

/* ---------- பயணம் tab ---------- */
/* ---------- 168 நாள் பயணக் கணக்கு ---------- */
function journeyStats() {
  const doneDates = new Set(Object.keys(S.done));
  const keys = Object.keys(S.done).concat(Object.keys(S.busy || {}), Object.keys(S.act || {})).sort();
  let start = S.created || keys[0] || today();
  if (keys[0] && keys[0] < start) start = keys[0];
  const td = today(), end = S.finished ? S.finished.date : td;
  /* ஒரே தேதியில் இரண்டு நாள் முடித்தாலும் ("அடுத்த நாளை இப்போதே தொடங்கு") இரண்டும் கணக்கில் வரும் */
  let planDone = 0; for (let n = 1; n <= Math.min(S.day, PROGRAM); n++) if (isDone(n)) planDone++;
  const c = { full: 0, busy: 0, part: 0, none: 0 }, days = [];
  for (let k = start; k <= end; k = addDays(k, 1)) {
    const info = dateInfo(k, doneDates);
    /* இன்று இன்னும் முடியவில்லை: இன்னும் எதுவும் செய்யாவிட்டால் "தவறிய நாள்" அல்ல */
    const open = k === td && info.st === "none" && !S.finished;
    if (!open) c[info.st]++;
    days.push({ k, st: open ? "today" : info.st, did: info.did });
  }
  const counted = days.filter(d => d.st !== "today").length;   // முடிந்த நாட்காட்டி நாட்கள்
  const elapsed = days.length;
  /* முன்னால் / பின்னால்: முடித்த பயிற்சி நாட்கள் − கடந்த நாட்காட்டி நாட்கள் */
  const ahead = planDone - counted;
  const left = PROGRAM - planDone;
  const rate = planDone ? counted / planDone : 1;   // ஒரு பயிற்சி நாளுக்கு எத்தனை நாட்காட்டி நாள்
  /* இன்று இன்னும் முடியவில்லை என்றால் இன்றும் ஒரு பயிற்சி நாளாகக் கணக்கு */
  const todayOpen = !doneDates.has(td);
  const eta = left > 0 ? addDays(td, Math.ceil(left * Math.max(rate, 1)) - (todayOpen ? 1 : 0)) : null;
  return { start, elapsed, counted, planDone, left, c, days, ahead, eta, rate };
}
function journeyCard() {
  const j = journeyStats(), f = S.finished;
  const lbl = { full: "முழு நாள்", busy: "பிஸியான நாள்", part: "பாதி செய்தது", none: "எதுவும் செய்யவில்லை", today: "இன்று" };
  let head = "";
  if (f) {
    const diff = f.days - PROGRAM;
    head = `<div class="celebrate"><h2>🏆 168 நாள் பயணம் முடிந்தது!</h2>
      <p><b>${esc(taDate(j.start))}</b> தொடங்கி <b>${esc(taDate(f.date))}</b> அன்று, மொத்தம் <b>${f.days} நாட்களில்</b> முடித்தீர்கள்.</p>
      <p>${diff < 0 ? `🚀 திட்டமிட்டதை விட <b>${-diff} நாள் முன்னதாக!</b> அபாரமான உழைப்பு. நீங்கள் உங்களையே மிஞ்சிவிட்டீர்கள்.`
        : diff === 0 ? `🎯 <b>ஒரு நாளும் தவறாமல்</b> சரியாக 168 நாட்களில்! இதுதான் உண்மையான ஒழுக்கம்.`
        : `💪 இடையில் <b>${diff} நாட்கள்</b> தவறின. ஆனாலும் விடாமல் முடித்தீர்கள். விட்ட இடத்திலிருந்து மீண்டும் தொடங்குவதுதான் உண்மையான வெற்றி.`}</p></div>`;
  } else if (j.planDone > 0) {
    head = j.ahead > 0 ? `<div class="celebrate"><h2>🚀 திட்டத்தை விட ${j.ahead} நாள் முன்னால்!</h2><p>சூப்பர் வேகம். இப்படியே போனால் 168 நாளுக்கு முன்பே முடித்துவிடுவீர்கள்.</p></div>`
      : j.ahead === 0 ? `<p class="small"><b>🎯 சரியான வேகம்:</b> ஒவ்வொரு நாளும் ஒரு பயிற்சி நாள். தொடருங்கள்!</p>`
      : `<p class="small"><b>திட்டத்தை விட ${-j.ahead} நாள் பின்னால்.</b> பரவாயில்லை. பயிற்சி எங்கும் போகவில்லை, விட்ட இடத்திலேயே காத்திருக்கிறது.</p>`;
  }
  const cells = j.days.map(d => `<span class="dcell ${d.st}" title="${esc(shortDate(d.k))}: ${lbl[d.st]}${d.did.length ? " (" + d.did.map(x => PART_NAMES[x]).join(", ") + ")" : ""}">${+d.k.slice(8)}</span>`).join("");
  const partDays = j.days.filter(d => d.st === "part").slice(-5).reverse();
  return `<section class="card" id="journeystats">
    <div class="card-h"><h2>📊 168 நாள் பயணக் கணக்கு</h2><span class="tagline">${j.planDone} / ${PROGRAM}</span></div>
    ${head}
    <div class="stats">
      <div class="stat"><b>${j.elapsed}</b><span class="small muted">நாட்கள் ஆயின (${esc(shortDate(j.start))} முதல்)</span></div>
      <div class="stat"><b>${j.planDone}</b><span class="small muted">பயிற்சி நாள் முடிந்தது</span></div>
      <div class="stat"><b>${j.c.full}</b><span class="small muted">முழு நாட்கள்</span></div>
      <div class="stat"><b>${j.c.busy}</b><span class="small muted">பிஸியான நாட்கள்</span></div>
      <div class="stat"><b>${j.c.part}</b><span class="small muted">பாதி செய்த நாட்கள்</span></div>
      <div class="stat"><b>${j.c.none}</b><span class="small muted">எதுவும் செய்யாத நாட்கள்</span></div>
    </div>
    ${!f && j.left > 0 && j.eta ? `<p class="small">இதே வேகத்தில் போனால், மீதமுள்ள <b>${j.left} பயிற்சி நாட்கள்</b> <b>${esc(taDate(j.eta))}</b> அளவில் முடியும் (மொத்தம் சுமார் ${daysBetween(j.start, j.eta) + 1} நாட்கள்).</p>` : ""}
    <div class="dgrid" role="img" aria-label="ஒவ்வொரு நாளின் நிலை">${cells}</div>
    <p class="small muted dlegend"><span class="dcell full"></span> முழு நாள் <span class="dcell busy"></span> பிஸியான நாள் <span class="dcell part"></span> பாதி <span class="dcell none"></span> எதுவும் இல்லை</p>
    ${partDays.length ? `<p class="small"><b>பாதி செய்த நாட்கள்:</b> ${partDays.map(d => esc(shortDate(d.k)) + " (" + (d.did.map(x => PART_NAMES[x]).join(", ") || "—") + ")").join(" · ")}</p>` : ""}
    <p class="small muted">பாதி செய்த பகுதிகள் வீணாகாது. அவை அந்தப் பயிற்சி நாளில் ✔ ஆகவே இருக்கும். மறுநாள் மீதமுள்ளதை மட்டும் செய்தால் போதும்.</p>
  </section>`;
}
function renderJourney() {
  const dd = doneDays(), doneN = dd.size;
  const upto = Math.max(PROGRAM, Math.ceil(S.day / 7) * 7);
  let cells = "";
  for (let wk = 0; wk < upto / 7; wk++) {
    const first = wk * 7 + 1;
    const lv = LEVELS.find(l => l.from === first);
    if (lv) cells += `<span class="lv-label" style="grid-column:1/-1">${esc(lv.name)}</span>`;
    for (let k = 1; k <= 7; k++) {
      const n = wk * 7 + k, p = parts(n), cnt = (p.med ? 1 : 0) + (p.body ? 1 : 0) + (p.eng ? 1 : 0) + (p.ml ? 1 : 0);
      const cls = dd.has(n) ? "full" : cnt > 0 ? "part" : "";
      cells += `<button class="cell ${cls} ${n === S.day ? "cur" : ""}" data-act="goto" data-n="${n}" ${n > S.day ? "disabled" : ""} aria-label="நாள் ${n}">${n}</button>`;
    }
  }
  // தூக்கம்: கடைசி 14 இரவுகள்
  const nights = [];
  for (let i = 13; i >= 0; i--) { const k = addDays(today(), -i); nights.push([k, S.sleep[k]]); }
  const logged = nights.filter(x => x[1]);
  const avg = logged.length ? logged.reduce((a, x) => a + sleepDur(x[1]), 0) / logged.length : 0;
  const avgQ = logged.length ? logged.reduce((a, x) => a + x[1].q, 0) / logged.length : 0;
  const avgWakes = logged.length ? logged.reduce((a, x) => a + x[1].wakes, 0) / logged.length : 0;
  const lo = 240, hi = 600;   // வரைபட அளவு: 4 முதல் 10 மணி நேரம்
  const pct = m => Math.max(2, Math.min(100, (m - lo) / (hi - lo) * 100));
  $app.innerHTML = `
  <header class="top"><div><p class="muted small">உங்கள் முன்னேற்றம்</p><h1>பயணம்</h1></div></header>
  <figure class="quote kalam"><blockquote>நாம் அனைவரும் ஒரே திறமையுடன் பிறப்பதில்லை. ஆனால், நம் திறமைகளை வளர்த்துக்கொள்ள அனைவருக்கும் சம வாய்ப்பு உண்டு.</blockquote>
    <p class="en">"All of us do not have equal talent. But, all of us have an equal opportunity to develop our talents."</p>
    <figcaption>டாக்டர் ஏ.பி.ஜே. அப்துல் கலாம், அக்னிச் சிறகுகள் (Wings of Fire)</figcaption></figure>
  ${journeyCard()}
  ${weeklyReport()}
  ${fearSection()}
  <div class="stats">
    <div class="stat"><b>${doneN}</b><span class="small muted">/ ${PROGRAM} நாள் முடிந்தது</span></div>
    <div class="stat"><b>${streak()}</b><span class="small muted">தொடர் நாட்கள்</span></div>
    <div class="stat"><b>${bestStreak()}</b><span class="small muted">அதிகபட்சத் தொடர்</span></div>
    <div class="stat"><b>${Object.keys(S.w.cards).length}</b><span class="small muted">English வார்த்தைகள் கற்றீர்கள்</span></div>
  </div>
  <section class="card night" id="sleepstats">
    <div class="card-h"><h2>தூக்கம்: கடைசி 14 இரவு</h2><span class="tagline">${logged.length ? "சராசரி " + hm(avg) : "பதிவு இல்லை"}</span></div>
    <div class="sleepchart" role="img" aria-label="கடைசி 14 இரவுகளின் தூக்க நேரம்">
      <i class="goal7" style="bottom:calc(20px + ${pct(420) * 1.3}px)"></i>
      ${nights.map(([k, r]) => {
        const m = r ? sleepDur(r) : 0;
        return `<span class="b ${r ? "q" + r.q : "none"}" title="${esc(shortDate(k))}: ${r ? hm(m) : "பதிவு இல்லை"}"><i style="height:${r ? pct(m) : 2}%"></i><em>${esc(k.slice(8))}</em></span>`;
      }).join("")}
    </div>
    <p class="small muted">வரைபடம் 4 முதல் 10 மணி நேரம் வரை. கோடு = 7 மணி நேரம். வண்ணம் அடர்த்தியாக இருந்தால் தூக்கத் தரம் நன்று.${logged.length ? ` சராசரித் தரம் ${avgQ.toFixed(1)}/5 · இரவில் விழித்தல் சராசரி ${avgWakes.toFixed(1)} முறை.` : " இன்று திரையில் \"நேற்றிரவுத் தூக்கம்\" பதிவு செய்யுங்கள்."}</p>
    ${logged.length >= 5 && avg < 420 ? `<p class="warnline small">கடந்த நாட்களில் சராசரி 7 மணி நேரத்துக்குக் குறைவு. படுக்கும் நேரத்தை 15 நிமிடம் முன்னே நகர்த்திப் பாருங்கள்.</p>` : ""}
  </section>
  <section class="card night">
    <div class="card-h"><h2>என் தூக்க இலக்கு</h2></div>
    <div class="two">
      <label class="f">படுக்கும் நேரம்<input type="time" id="gbed" data-field="gbed" value="${esc(S.sleepGoal.bed)}"></label>
      <label class="f">எழும் நேரம்<input type="time" id="gwake" data-field="gwake" value="${esc(S.sleepGoal.wake)}"></label>
    </div>
    <p class="goal">இலக்கு: ${hm(sleepDur(S.sleepGoal))} தூக்கம். ${sleepDur(S.sleepGoal) < 420 ? "இது 7 மணி நேரத்துக்குக் குறைவு. எழும் நேரத்தைத் தள்ளவோ படுக்கும் நேரத்தை முன்னே கொண்டுவரவோ செய்யுங்கள்." : "சரியான அளவு."}</p>
    <ul class="list small">${SLEEP_TIPS.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
  </section>
  <section class="card">
    <div class="card-h"><h2>168 நாள் பாதை</h2><span class="small muted">தொட்டால் அந்த நாள் திறக்கும்</span></div>
    <div class="grid56">${cells}</div>
    <p class="small muted">முழு வண்ணம்: நான்கும் முடிந்தது. வெளிர் வண்ணம்: பாதி முடிந்தது.</p>
  </section>`;
}

/* ---------- சட்டம் tab ---------- */
function lawCount() { let a = 0, b = 0; LAW.forEach(m => m.lessons.forEach(l => { a++; if (S.law[l.id]) b++; })); return [b, a]; }
let pdfList = null, pdfFilter = "", pdfCat = "தீர்ப்பு";
const PDF_CATS = ["தீர்ப்பு", "சட்டம்", "என் வழக்கு", "குறிப்பு", "மற்றவை"];
/* ---------- என் வழக்கு: விசாரணை நாட்குறிப்பு ---------- */
let caseOpen = null, caseEdit = false;
const SIDES = ["வாதி", "பிரதிவாதி", "மனுதாரர்", "எதிர்மனுதாரர்", "மேல்முறையீட்டாளர்", "புகார்தாரர்", "மற்றவை"];
function caseById(id) { return (S.cases || []).find(c => c.id === id); }
function daysLeft(d) { return daysBetween(calToday(), d); }
function whenText(d) {
  const n = daysLeft(d);
  return n === 0 ? "இன்று" : n === 1 ? "நாளை" : n > 1 ? `இன்னும் ${n} நாள்` : `${-n} நாள் முன்பு`;
}
function nextHearings(withinDays) {
  return (S.cases || []).filter(c => c.next && daysLeft(c.next) >= 0 && daysLeft(c.next) <= withinDays && !c.closed)
    .sort((a, b) => a.next < b.next ? -1 : 1);
}
/* "இன்று" திரையில்: 7 நாளுக்குள் உள்ள விசாரணைகள் */
function hearingBanner() {
  const list = nextHearings(7);
  if (!list.length) return "";
  return list.map(c => {
    const todo = (c.hearings || []).filter(h => h.todo && !h.todoDone).map(h => h.todo);
    const openQ = (c.qs || []).filter(q => !q.done).length;
    return `<div class="hearbanner ${daysLeft(c.next) <= 1 ? "soon" : ""}">
      <div><b>⚖ ${whenText(c.next)} விசாரணை</b> · ${esc(c.title)}<br><span class="small">${esc(taDate(c.next))}${c.court ? " · " + esc(c.court) : ""}</span>
      ${todo.length ? `<br><span class="small">செய்ய வேண்டியது: ${esc(todo.join("; "))}</span>` : ""}
      ${openQ ? `<br><span class="small">வழக்கறிஞரிடம் கேட்க: ${openQ} கேள்விகள்</span>` : ""}</div>
      <button class="btn ghost" data-act="gocase" data-id="${esc(c.id)}">திற</button></div>`;
  }).join("");
}
function casesCard() {
  const cs = S.cases || [];
  return `<section class="card law" id="cases">
    <div class="card-h"><h2>என் வழக்குகள்</h2><span class="tagline">${cs.filter(c => !c.closed).length}</span></div>
    <p class="small muted">ஒவ்வொரு விசாரணையிலும் என்ன நடந்தது, அடுத்த தேதி, அதற்குள் செய்ய வேண்டியது, வழக்கறிஞரிடம் கேட்க வேண்டியவை: எல்லாம் ஒரே இடத்தில்.</p>
    ${cs.length ? `<div class="pdflist">${cs.slice().sort((a, b) => (a.closed ? 1 : 0) - (b.closed ? 1 : 0) || ((a.next || "9") < (b.next || "9") ? -1 : 1)).map(c => `
      <button class="caserow ${c.closed ? "closed" : ""}" data-act="caseopen" data-id="${esc(c.id)}">
        <b>${esc(c.title || "பெயரில்லா வழக்கு")}</b>
        <span class="small muted">${esc(c.no || "")}${c.court ? " · " + esc(c.court) : ""}</span>
        <span class="small ${c.next && daysLeft(c.next) >= 0 && daysLeft(c.next) <= 7 ? "warnline" : ""}">${c.closed ? "முடிந்தது" : c.next ? "அடுத்த விசாரணை: " + esc(taDate(c.next)) + " · " + whenText(c.next) : "அடுத்த தேதி இல்லை"}</span>
      </button>`).join("")}</div>` : ""}
    <div class="row"><button class="btn" data-act="casenew">புதிய வழக்கு சேர்</button></div>
  </section>`;
}
function caseForm(c) {
  const v = (k, ph, type) => `<input type="${type || "text"}" id="cs_${k}" value="${esc(c[k] || "")}" ${ph ? `placeholder="${esc(ph)}"` : ""}>`;
  return `<section class="card law">
    <div class="card-h"><h2>${c.title ? "விவரங்களை மாற்று" : "புதிய வழக்கு"}</h2></div>
    <label class="f">வழக்கின் பெயர் (உங்களுக்குப் புரியும்படி)${v("title", "எ.கா. கோவில் அறங்காவலர் வழக்கு")}</label>
    <label class="f">வழக்கு எண்${v("no", "எ.கா. O.S.No. 123/2024")}</label>
    <label class="f">நீதிமன்றம்${v("court", "எ.கா. மாவட்ட முன்சீப் நீதிமன்றம், மதுரை")}</label>
    <label class="f">CNR எண் (eCourts)${v("cnr", "16 எழுத்து எண்")}</label>
    <div class="f">நான் இந்த வழக்கில்<div class="seg wrap" role="group">${SIDES.map(s => `<button class="${c.side === s ? "on" : ""}" data-act="sidepick" data-v="${esc(s)}" aria-pressed="${c.side === s}">${esc(s)}</button>`).join("")}</div></div>
    <label class="f">எதிர்தரப்பு${v("other", "")}</label>
    <div class="two"><label class="f">வழக்கறிஞர்${v("lawyer", "")}</label><label class="f">வழக்கறிஞர் phone${v("phone", "", "tel")}</label></div>
    <label class="f">அடுத்த விசாரணைத் தேதி${v("next", "", "date")}</label>
    <label class="f">குறிப்பு<textarea id="cs_notes" rows="3" placeholder="வழக்கு எதைப் பற்றியது, முக்கிய உண்மைகள்">${esc(c.notes || "")}</textarea></label>
    <div class="row"><button class="btn" data-act="casesave">சேமி</button><button class="btn ghost" data-act="casecancel">ரத்து</button></div>
  </section>`;
}
function casePdfRows(c) {
  if (!pdfList) return `<p class="small muted">ஏற்றுகிறது…</p>`;
  if (!pdfList.length) return `<p class="small muted">இன்னும் PDF இல்லை. "சட்டம்" பக்கத்தில் "என் வழக்கு" வகையில் PDF சேர்த்து, இங்கே இணைக்கலாம்.</p>`;
  const linked = new Set(c.pdfs || []);
  const mine = pdfList.filter(p => linked.has(p.id));
  return (mine.length ? mine.map(p => `<div class="pdfrow"><button class="pdfopen" data-act="pdfopen" data-id="${esc(p.id)}"><b>${esc(p.title)}</b><span class="small muted">${esc(p.cat)} · ${esc(fmtSize(p.size))}${p.bm ? " · 🔖 " + p.bm : ""}</span></button></div>`).join("") : `<p class="small muted">இணைத்த PDF இல்லை.</p>`)
    + `<details><summary class="small">PDF இணை / நீக்கு</summary><div class="pick">${pdfList.map(p => `<label><input type="checkbox" data-act="caselink" data-id="${esc(p.id)}" ${linked.has(p.id) ? "checked" : ""}><b>${esc(p.title)}</b><span>${esc(p.cat)}</span></label>`).join("")}</div></details>`;
}
function renderCase() {
  const c = caseById(caseOpen);
  if (!c) { caseOpen = null; return false; }
  if (caseEdit) {
    $app.innerHTML = `<header class="top"><div><p class="muted small">என் வழக்கு</p><h1>${esc(c.title || "புதிய வழக்கு")}</h1></div>
      <button class="iconbtn" data-act="caseback" aria-label="திரும்பு">${I.left}</button></header>${caseForm(c)}`;
    return true;
  }
  const hs = (c.hearings || []).slice().sort((a, b) => b.date < a.date ? -1 : 1);
  const qs = c.qs || [];
  $app.innerHTML = `
  <header class="top"><div><p class="muted small">${esc(c.no || "என் வழக்கு")}${c.side ? " · நான்: " + esc(c.side) : ""}</p><h1>${esc(c.title || "பெயரில்லா வழக்கு")}</h1></div>
    <button class="iconbtn" data-act="caseback" aria-label="வழக்குப் பட்டியலுக்குத் திரும்பு">${I.left}</button></header>
  <section class="card law">
    <div class="card-h"><h2>அடுத்த விசாரணை</h2>${c.next ? `<span class="tagline">${whenText(c.next)}</span>` : ""}</div>
    ${c.next ? `<p class="nexthear">${esc(taDate(c.next))}</p>` : `<p class="muted">தேதி இல்லை. விசாரணை பதிவில் அடுத்த தேதியைச் சேருங்கள்.</p>`}
    ${(() => { const last = hs.find(h => h.todo && !h.todoDone); return last ? `<div class="task"><b>அதற்குள் செய்ய வேண்டியது: </b>${esc(last.todo)} <button class="linkbtn" data-act="todook" data-h="${esc(last.id)}">✔ செய்தேன்</button></div>` : ""; })()}
    <div class="row">
      ${c.next ? `<button class="btn ghost" data-act="caseics">Calendar நினைவூட்டல்</button>` : ""}
      <a class="btn ghost" href="https://services.ecourts.gov.in/" target="_blank" rel="noopener">eCourts-ல் நிலை பார்</a>
      ${c.cnr ? `<button class="btn ghost" data-act="copycnr">CNR நகலெடு</button>` : ""}
    </div>
    <p class="small muted">${[c.court, c.lawyer ? "வழக்கறிஞர்: " + c.lawyer : "", c.phone ? "📞 " + c.phone : "", c.other ? "எதிர்தரப்பு: " + c.other : ""].filter(Boolean).map(esc).join(" · ")}</p>
    ${c.notes ? `<p class="small">${esc(c.notes)}</p>` : ""}
    <div class="row"><button class="linkbtn" data-act="caseedit">விவரங்களை மாற்று</button></div>
  </section>

  <section class="card law" id="hearform">
    <div class="card-h"><h2>விசாரணை பதிவு</h2><span class="tagline">${hs.length}</span></div>
    <div class="two"><label class="f">விசாரணைத் தேதி<input type="date" id="h_date" value="${esc(calToday())}"></label>
      <label class="f">அடுத்த தேதி<input type="date" id="h_next"></label></div>
    <label class="f">என்ன நடந்தது?<textarea id="h_what" rows="3" placeholder="எ.கா. எதிர்தரப்பு counter தாக்கல் செய்ய அவகாசம் கேட்டது. ஒத்திவைப்பு."></textarea></label>
    <label class="f">அடுத்த தேதிக்குள் செய்ய வேண்டியது<input type="text" id="h_todo" placeholder="எ.கா. பட்டா நகலை வழக்கறிஞரிடம் கொடுக்க வேண்டும்"></label>
    <div class="row"><button class="btn" data-act="hearadd">பதிவு சேர்</button></div>
    ${hs.length ? `<div class="hearlist">${hs.map(h => `<div class="hearitem">
      <p><b>${esc(taDate(h.date))}</b>${h.next ? ` <span class="small muted">→ அடுத்தது ${esc(taDate(h.next))}</span>` : ""}</p>
      ${h.what ? `<p class="small">${esc(h.what)}</p>` : ""}
      ${h.todo ? `<p class="small ${h.todoDone ? "muted" : ""}">${h.todoDone ? "✔" : "☐"} ${esc(h.todo)}</p>` : ""}
      <button class="linkbtn" data-act="heardel" data-h="${esc(h.id)}">நீக்கு</button></div>`).join("")}</div>` : ""}
  </section>

  <section class="card law">
    <div class="card-h"><h2>வழக்கறிஞரிடம் கேட்க வேண்டியவை</h2><span class="tagline">${qs.filter(q => !q.done).length}</span></div>
    <div class="distract"><input type="text" id="q_new" maxlength="200" placeholder="எ.கா. அடுத்த கட்டம் என்ன? எவ்வளவு காலம் ஆகும்?"><button class="btn ghost" data-act="qadd">சேர்</button></div>
    ${qs.length ? qs.map(q => `<div class="qrow"><label class="check"><input type="checkbox" data-act="qtoggle" data-q="${esc(q.id)}" ${q.done ? "checked" : ""}><span class="${q.done ? "muted" : ""}">${esc(q.t)}${q.ans ? `<br><span class="small">பதில்: ${esc(q.ans)}</span>` : ""}</span></label>
      <button class="linkbtn" data-act="qdel" data-q="${esc(q.id)}" aria-label="கேள்வியை நீக்கு">நீக்கு</button></div>`).join("") : `<p class="small muted">அடுத்த சந்திப்புக்கு முன் கேள்விகளை இங்கே சேர்த்துக்கொண்டே வாருங்கள். கேட்டவுடன் ✔ போடுங்கள்.</p>`}
  </section>

  <section class="card law">
    <div class="card-h"><h2>இந்த வழக்கின் ஆவணங்கள்</h2></div>
    <div id="casepdfs">${casePdfRows(c)}</div>
  </section>

  <section class="card">
    <div class="row">
      <button class="btn ghost" data-act="caseclose">${c.closed ? "மீண்டும் நடப்பில் வை" : "வழக்கு முடிந்தது என்று குறி"}</button>
      <button class="btn danger" data-act="casedel">வழக்கை நீக்கு</button>
    </div>
  </section>
  <p class="disclaim">இது உங்கள் சொந்தக் குறிப்புக்கு மட்டும். அதிகாரப்பூர்வத் தேதிகளை eCourts அல்லது உங்கள் வழக்கறிஞரிடம் உறுதிசெய்யுங்கள்.</p>`;
  if (!pdfList) refreshPdfs();
  return true;
}
function caseIcs(c) {
  const d = c.next.replace(/-/g, ""), stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const escI = s => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const todo = (c.hearings || []).filter(h => h.todo && !h.todoDone).map(h => h.todo).join("; ");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//muyarchi//case//TA", "METHOD:PUBLISH", "BEGIN:VEVENT",
    "UID:muyarchi-case-" + c.id + "-" + d + "@muyarchi", "DTSTAMP:" + stamp, "DTSTART:" + d + "T103000", "DURATION:PT1H",
    "SUMMARY:" + escI("விசாரணை: " + (c.title || "") + (c.no ? " (" + c.no + ")" : "")),
    "LOCATION:" + escI(c.court || ""), "DESCRIPTION:" + escI((todo ? "செய்ய வேண்டியது: " + todo + "\n" : "") + (c.lawyer ? "வழக்கறிஞர்: " + c.lawyer + " " + (c.phone || "") : "")),
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + escI("நாளை விசாரணை: " + (c.title || "")), "TRIGGER:-PT14H30M", "END:VALARM",
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + escI("இன்று விசாரணை: " + (c.title || "")), "TRIGGER:-PT3H", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}

function renderLaw() {
  const [b, a] = lawCount();
  if (caseOpen && renderCase()) return;
  if (lawOpen) {
    let L = null, M = null;
    LAW.forEach(m => m.lessons.forEach(l => { if (l.id === lawOpen) { L = l; M = m; } }));
    if (L) {
      $app.innerHTML = `
      <header class="top"><div><p class="muted small">${esc(M.m)}</p><h1>${esc(L.t)}</h1></div>
        <button class="iconbtn" data-act="lawback" aria-label="பட்டியலுக்குத் திரும்பு">${I.left}</button></header>
      <section class="card law">
        <ul class="list">${L.p.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
        <h3 class="sub">முக்கியச் சொற்கள்</h3>
        <div class="terms">${L.k.map(x => `<span>${esc(x)}</span>`).join("")}</div>
        <h3 class="sub">சிந்தித்துப் பாருங்கள்</h3>
        <p class="goal">${esc(L.q)}</p>
        ${quizBlock(L.id)}
        <label class="f">என் குறிப்புகள்<textarea rows="4" id="lawnote" data-field="lawnote" placeholder="உங்கள் வழக்குக்கு இது எப்படிப் பொருந்துகிறது?">${esc(S.lawNotes[L.id] || "")}</textarea></label>
        <div class="row">${S.law[L.id] ? `<button class="btn done" data-act="lawdone">✔ படித்தேன்</button>` : `<button class="btn" data-act="lawdone">படித்தேன்</button>`}</div>
      </section>
      <p class="disclaim">இது கல்விக்கான சுருக்கம் மட்டுமே, சட்ட ஆலோசனை அல்ல. பிரிவு எண்களையும் கால வரம்புகளையும் அசல் சட்டத்தில் (indiacode.nic.in) சரிபார்க்கவும். உங்கள் வழக்கு பற்றி உங்கள் வழக்கறிஞரிடம் கேளுங்கள்.</p>`;
      return;
    }
    lawOpen = null;
  }
  $app.innerHTML = `
  <header class="top"><div><p class="muted small">விருப்பப் பகுதி · தினசரி கட்டாயம் இல்லை</p><h1>சட்டம்</h1></div></header>
  ${casesCard()}
  <section class="card law" id="pdfs">
    <div class="card-h"><h2>என் ஆவணங்கள் (PDF)</h2><span class="tagline" id="pdfcount">${pdfList ? pdfList.length : "…"}</span></div>
    <p class="small muted">தீர்ப்புகள், சட்டப் பிரிவுகள், உங்கள் வழக்கு ஆவணங்களை இங்கே சேர்த்து, app-க்குள்ளேயே படிக்கலாம். இவை இந்த phone-ல் மட்டும் சேமிக்கப்படும், internet இல்லாமலும் திறக்கும்.</p>
    <div class="f">வகை
      <div class="seg wrap" role="group">${PDF_CATS.map(c => `<button class="${pdfCat === c ? "on" : ""}" data-act="pdfcat" data-c="${esc(c)}" aria-pressed="${pdfCat === c}">${esc(c)}</button>`).join("")}</div></div>
    <div class="row"><label class="btn" for="pdfin">PDF சேர்</label><input type="file" id="pdfin" accept="application/pdf,.pdf" multiple hidden></div>
    <input type="text" id="pdfq" data-act="pdfsearch" value="${esc(pdfFilter)}" placeholder="தலைப்பில் தேடுங்கள்">
    <div id="pdflist" class="pdflist">${pdfRows()}</div>
  </section>
  <section class="card law">
    <div class="card-h"><h2>பாடங்கள்</h2><span class="tagline">${b} / ${a}</span></div>
    <div class="bar"><i style="width:${a ? b / a * 100 : 0}%"></i></div>
    <p class="small muted">நேரம் கிடைக்கும்போது, விரும்பிய வரிசையில் படியுங்கள். ஒவ்வொரு பாடத்திலும் உங்கள் குறிப்புகளைச் சேமிக்கலாம்.</p>
  </section>
  ${LAW.map((m, mi) => {
    const c = m.lessons.filter(l => S.law[l.id]).length;
    return `<details class="mod" ${mi === 0 ? "open" : ""}><summary><span>${esc(m.m)} <span class="small muted">${c}/${m.lessons.length}</span></span></summary>
      <div class="lessons">${m.lessons.map(l => `<button class="lesson-link" data-act="lawopen" data-id="${l.id}"><span>${esc(l.t)}</span>${S.law[l.id] ? '<span class="ok">✔</span>' : '<span class="muted">›</span>'}</button>`).join("")}</div></details>`;
  }).join("")}
  <p class="disclaim">இது கல்விக்கான சுருக்கம் மட்டுமே, சட்ட ஆலோசனை அல்ல. உங்கள் வழக்கு பற்றி உங்கள் வழக்கறிஞரிடம் கேளுங்கள்.</p>`;
  if (!pdfList) refreshPdfs();
}
/* வினாடி வினா: விடைகளின் வரிசை கேள்விக்குக் கேள்வி மாறும் (சரியானது எப்போதும் முதலில் வராது) */
function mix32(x) { x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return x >>> 0; }
function quizOrder(qtext, n) { const h = hash(qtext), k = i => mix32((h + Math.imul(i, 2654435761)) >>> 0); return [...Array(n).keys()].sort((a, b) => k(a) - k(b)); }
function quizScore(id) {
  const qs = (typeof LAW_QUIZ !== "undefined" && LAW_QUIZ[id]) || [], st = S.lawQuiz[id] || {};
  let right = 0, answered = 0;
  qs.forEach((q, i) => { if (st[i] !== undefined) { answered++; if (st[i] === q[2]) right++; } });
  return { right, answered, total: qs.length };
}
function quizBlock(id) {
  const qs = (typeof LAW_QUIZ !== "undefined" && LAW_QUIZ[id]) || [];
  if (!qs.length) return "";
  const st = S.lawQuiz[id] || {}, sc = quizScore(id);
  return `<h3 class="sub">சிறு வினாடி வினா ${sc.answered === sc.total ? `<span class="small ${sc.right === sc.total ? "ok" : "muted"}">${sc.right}/${sc.total}</span>` : ""}</h3>
    <div class="quiz">${qs.map((q, qi) => {
      const ans = st[qi];
      return `<div class="qitem"><p>${qi + 1}. ${esc(q[0])}</p>
        ${quizOrder(q[0], q[1].length).map(oi => {
          const cls = ans === undefined ? "" : oi === q[2] ? "right" : oi === ans ? "wrong" : "";
          return `<button class="qopt ${cls}" data-act="quiz" data-id="${esc(id)}" data-qi="${qi}" data-oi="${oi}" ${ans !== undefined ? "disabled" : ""}>${esc(q[1][oi])}</button>`;
        }).join("")}
        ${ans !== undefined ? `<p class="qexp">${ans === q[2] ? "✔ சரி!" : "✘ சரியான விடை: " + esc(q[1][q[2]])}${q[3] ? " · " + esc(q[3]) : ""}</p>` : ""}
      </div>`; }).join("")}
    </div>
    ${sc.answered ? `<div class="row"><button class="linkbtn" data-act="quizreset" data-id="${esc(id)}">மீண்டும் முயல்</button></div>` : ""}`;
}

function pdfRows() {
  if (!pdfList) return `<p class="muted small">ஏற்றுகிறது…</p>`;
  if (!pdfList.length) return `<p class="muted small">இன்னும் PDF இல்லை.</p>`;
  const q = pdfFilter.trim().toLowerCase();
  const groups = {};
  pdfList.filter(p => !q || (p.title + " " + (p.note || "")).toLowerCase().includes(q))
    .sort((a, b) => b.added < a.added ? -1 : 1)
    .forEach(p => (groups[p.cat] = groups[p.cat] || []).push(p));
  const out = PDF_CATS.filter(c => groups[c]).map(c => `<h3 class="sub">${esc(c)}</h3>` + groups[c].map(p => `
    <div class="pdfrow">
      <button class="pdfopen" data-act="pdfopen" data-id="${esc(p.id)}"><b>${esc(p.title)}</b><span class="small muted">${esc(fmtSize(p.size))} · ${esc(shortDate(p.added.slice(0, 10)))}${p.lastPage > 1 ? ` · பக்கம் ${p.lastPage}-ல் நிறுத்தினீர்கள்` : ""}${p.bm ? ` · 🔖 ${p.bm}` : ""}</span>${p.note ? `<span class="small">${esc(p.note)}</span>` : ""}</button>
      <button class="linkbtn" data-act="pdfedit" data-id="${esc(p.id)}">மாற்று</button>
    </div>`).join("")).join("");
  return out || `<p class="muted small">பொருந்தும் ஆவணம் இல்லை.</p>`;
}

/* ---------- IndexedDB (PDF சேமிப்பு) ---------- */
let _db = null;
function db() {
  if (_db) return _db;
  _db = new Promise((res, rej) => {
    if (!("indexedDB" in window)) return rej(new Error("no idb"));
    const r = indexedDB.open("muyarchi-files", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("pdfs", { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return _db;
}
async function idb(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction("pdfs", mode), st = tx.objectStore("pdfs");
    const r = fn(st);
    tx.oncomplete = () => res(r && "result" in r ? r.result : undefined);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  });
}
const pdfAll = () => idb("readonly", st => st.getAll());
const pdfGet = id => idb("readonly", st => st.get(id));
const pdfPut = rec => idb("readwrite", st => st.put(rec));
const pdfDel = id => idb("readwrite", st => st.delete(id));
async function refreshPdfs() {
  try { pdfList = (await pdfAll()).map(p => ({ id: p.id, title: p.title, cat: p.cat, size: p.size, added: p.added, note: p.note, lastPage: p.lastPage || 1, bm: (p.bm || []).length })); }
  catch (e) { pdfList = []; }
  const l = document.getElementById("pdflist"); if (l) l.innerHTML = pdfRows();
  const cp = document.getElementById("casepdfs"); if (cp && caseOpen && caseById(caseOpen)) cp.innerHTML = casePdfRows(caseById(caseOpen));
  const c = document.getElementById("pdfcount"); if (c) c.textContent = pdfList.length;
}
async function addPdfs(files) {
  let ok = 0;
  for (const f of files) {
    if (!/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name)) { toast(f.name + ": PDF கோப்பு இல்லை"); continue; }
    const id = "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    try {
      await pdfPut({ id, name: f.name, title: f.name.replace(/\.pdf$/i, ""), cat: pdfCat, size: f.size, added: new Date().toISOString(), note: "", lastPage: 1, blob: f });
      ok++;
    } catch (e) { toast("சேமிக்க இடம் போதவில்லை: " + f.name); }
  }
  if (ok) {
    toast(ok + " PDF சேர்க்கப்பட்டது");
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
  }
  await refreshPdfs();
}
function pdfEditBox(p) {
  const row = document.querySelector(`[data-act="pdfedit"][data-id="${CSS.escape(p.id)}"]`);
  if (!row) return;
  const box = document.createElement("div");
  box.className = "editbox";
  box.innerHTML = `<label class="f">தலைப்பு<input type="text" id="pe_title" value="${esc(p.title)}"></label>
    <div class="f">வகை<div class="seg wrap" role="group">${PDF_CATS.map(c => `<button class="${p.cat === c ? "on" : ""}" data-act="pecat" data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div></div>
    <label class="f">குறிப்பு<textarea id="pe_note" rows="3" placeholder="இந்தத் தீர்ப்பு எதைப் பற்றியது? எந்தப் பக்கம் முக்கியம்?">${esc(p.note || "")}</textarea></label>
    <div class="row"><button class="btn" data-act="pesave" data-id="${esc(p.id)}">சேமி</button><button class="btn ghost" data-act="pecancel">ரத்து</button><button class="btn danger" data-act="pedel" data-id="${esc(p.id)}">நீக்கு</button></div>`;
  box.dataset.cat = p.cat;
  document.querySelectorAll(".editbox").forEach(x => x.remove());
  row.closest(".pdfrow").after(box);
  box.querySelector("#pe_title").focus();
}

/* ---------- PDF viewer (PDF.js) ---------- */
const PDFJS_BASE = new URL("./", document.baseURI).href;   // pdfjs-dist 4.10.38 legacy build, app-க்குள்ளேயே
let pdfjsP = null;
function pdfjs() {
  if (!pdfjsP) pdfjsP = import(PDFJS_BASE + "pdf.min.mjs").then(m => { m.GlobalWorkerOptions.workerSrc = PDFJS_BASE + "pdf.worker.min.mjs"; return m; });
  return pdfjsP;
}
async function openPdf(id) {
  const rec = await pdfGet(id);
  if (!rec) { toast("ஆவணம் கிடைக்கவில்லை"); return; }
  const ov = document.createElement("div");
  ov.className = "viewer"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", rec.title);
  ov.innerHTML = `<div class="vbar">
      <button class="iconbtn" id="vx" aria-label="மூடு">${I.left}</button>
      <div class="vt"><b>${esc(rec.title)}</b><span class="small muted" id="vp">ஏற்றுகிறது…</span></div>
      <button class="iconbtn" id="vbm" aria-label="இந்தப் பக்கத்தைக் குறி" aria-pressed="false">🔖</button>
      <button class="iconbtn" id="vbl" aria-label="குறித்த பக்கங்கள்">☰</button>
      <button class="iconbtn" id="vzo" aria-label="சிறிதாக்கு">−</button><button class="iconbtn" id="vzi" aria-label="பெரிதாக்கு">+</button>
      <div class="bmpanel" id="bmp" hidden></div>
    </div><div class="vpages" id="vpages"></div>`;
  document.body.appendChild(ov);
  document.body.style.overflow = "hidden";
  const pages = ov.querySelector("#vpages"), vp = ov.querySelector("#vp");
  let doc = null, zoom = 1, io = null, cur = rec.lastPage || 1, closed = false;
  let bms = (rec.bm || []).slice();
  const bmBtn = ov.querySelector("#vbm"), bmp = ov.querySelector("#bmp");
  const saveBm = async () => { try { const r = await pdfGet(id); if (r) { r.bm = bms; await pdfPut(r); } } catch (e) {} };
  const syncBm = () => { const on = bms.some(b => b.p === cur); bmBtn.classList.toggle("on", on); bmBtn.setAttribute("aria-pressed", on); };
  const drawBm = () => {
    bms.sort((a, b) => a.p - b.p);
    bmp.innerHTML = `<b>குறித்த பக்கங்கள்</b>` + (bms.length ? bms.map((b, i) => `<div class="bmrow">
        <button class="go" data-i="${i}">பக்கம் ${b.p}${b.label ? " · " + esc(b.label) : ""}</button>
        <button class="linkbtn" data-del="${i}" aria-label="பக்கம் ${b.p} குறியை நீக்கு">நீக்கு</button></div>`).join("")
      : `<p class="small muted">இன்னும் இல்லை. ஒரு பக்கத்தில் இருக்கும்போது 🔖 அழுத்துங்கள்.</p>`);
  };
  bmBtn.onclick = () => {
    const i = bms.findIndex(b => b.p === cur);
    if (i >= 0) { bms.splice(i, 1); toast("பக்கம் " + cur + " குறி நீக்கப்பட்டது"); syncBm(); saveBm(); drawBm(); return; }
    bms.push({ p: cur, label: "" }); syncBm(); saveBm(); drawBm();
    bmp.hidden = false;
    const row = document.createElement("div");
    row.className = "f";
    row.innerHTML = `<label class="f small">பக்கம் ${cur}-க்கு ஒரு குறிப்பு (விருப்பம்)<input type="text" id="bmlabel" placeholder="எ.கா. s.63 பற்றிய பத்தி"></label>`;
    bmp.prepend(row);
    const inp = row.querySelector("input"), page = cur; inp.focus();
    const commit = () => { const b = bms.find(x => x.p === page); if (b) { b.label = inp.value.trim().slice(0, 60); saveBm(); } };
    inp.addEventListener("change", commit);
    inp.addEventListener("keydown", e => { if (e.key === "Enter") { commit(); drawBm(); bmp.hidden = true; } });
  };
  ov.querySelector("#vbl").onclick = () => { drawBm(); bmp.hidden = !bmp.hidden; };
  bmp.addEventListener("click", e => {
    const go = e.target.closest("[data-i]"), del = e.target.closest("[data-del]");
    if (go) { cur = bms[+go.dataset.i].p; const t = ov.querySelector(`.vpage[data-p="${cur}"]`); if (t) ov.querySelector("#vpages").scrollTop = t.offsetTop - 8; bmp.hidden = true; syncBm(); }
    if (del) { bms.splice(+del.dataset.del, 1); saveBm(); drawBm(); syncBm(); }
  });
  const close = async () => {
    closed = true; if (io) io.disconnect(); if (doc) doc.destroy();
    ov.remove(); document.body.style.overflow = "";
    try { const r = await pdfGet(id); if (r) { r.lastPage = cur; await pdfPut(r); } } catch (e) {}
    refreshPdfs();
  };
  ov.querySelector("#vx").onclick = close;
  ov.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  ov.querySelector("#vx").focus();
  try {
    const lib = await pdfjs();
    const buf = await rec.blob.arrayBuffer();
    doc = await lib.getDocument({ data: buf }).promise;
    if (closed) return;
    const first = await doc.getPage(1), v1 = first.getViewport({ scale: 1 });
    const build = () => {
      if (io) io.disconnect();
      pages.innerHTML = "";
      const w = Math.min(pages.clientWidth - 16, 1000) * zoom;
      for (let i = 1; i <= doc.numPages; i++) {
        const box = document.createElement("div");
        box.className = "vpage"; box.dataset.p = i;
        box.style.width = w + "px"; box.style.height = (w * v1.height / v1.width) + "px";
        box.innerHTML = `<span class="pn">${i}</span>`;
        pages.appendChild(box);
      }
      io = new IntersectionObserver(ents => ents.forEach(en => {
        const el = en.target;
        if (en.isIntersecting && !el.dataset.done) { el.dataset.done = "1"; drawPage(+el.dataset.p, el, w); }
      }), { root: pages, rootMargin: "600px 0px" });
      pages.querySelectorAll(".vpage").forEach(el => io.observe(el));
    };
    const drawPage = async (i, el, w) => {
      try {
        const pg = await doc.getPage(i);
        const base = pg.getViewport({ scale: 1 });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const vpt = pg.getViewport({ scale: w / base.width * dpr });
        const cv = document.createElement("canvas");
        cv.width = vpt.width; cv.height = vpt.height;
        cv.style.width = w + "px"; cv.style.height = (w * base.height / base.width) + "px";
        await pg.render({ canvasContext: cv.getContext("2d"), viewport: vpt }).promise;
        el.style.height = "auto"; el.prepend(cv);
      } catch (e) { el.dataset.done = ""; }
    };
    build();
    vp.textContent = "பக்கம் " + cur + " / " + doc.numPages;
    // திரையின் மேல்பகுதியில் உள்ள பக்கமே "இப்போதைய பக்கம்"
    let st = 0;
    pages.addEventListener("scroll", () => {
      clearTimeout(st);
      st = setTimeout(() => {
        const y = pages.scrollTop + pages.clientHeight * 0.3;
        let p = 1;
        pages.querySelectorAll(".vpage").forEach(el => { if (el.offsetTop <= y) p = +el.dataset.p; });
        cur = p; vp.textContent = "பக்கம் " + p + " / " + doc.numPages; syncBm();
      }, 80);
    });
    syncBm();
    const jump = () => { const t = pages.querySelector(`.vpage[data-p="${cur}"]`); if (t) pages.scrollTop = t.offsetTop - 8; };
    if (cur > 1) setTimeout(jump, 50);
    ov.querySelector("#vzi").onclick = () => { const c = cur; zoom = Math.min(zoom + 0.25, 3); build(); cur = c; setTimeout(jump, 30); };
    ov.querySelector("#vzo").onclick = () => { const c = cur; zoom = Math.max(zoom - 0.25, 0.5); build(); cur = c; setTimeout(jump, 30); };
  } catch (e) {
    vp.textContent = "";
    pages.innerHTML = `<div class="card"><p>இந்த PDF-ஐ app-க்குள் திறக்க முடியவில்லை. முதல் முறை திறக்க internet தேவை (PDF viewer ஏற்றப்பட வேண்டும்).</p>
      <div class="row"><a class="btn" id="vext" target="_blank" rel="noopener">வேறு app-ல் திற</a></div></div>`;
    const url = URL.createObjectURL(rec.blob);
    const a = pages.querySelector("#vext"); a.href = url; a.download = rec.name;
  }
}

/* ---------- நினைவூட்டல் (.ics calendar கோப்பு) ---------- */
function icsText() {
  const t = today().replace(/-/g, "");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const escI = s => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//muyarchi//reminders//TA", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  REM_ITEMS.filter(r => S.rem.on[r.k]).forEach(r => {
    const hhmm = String(S.rem[r.k] || "07:00").replace(":", "");
    lines.push("BEGIN:VEVENT", "UID:muyarchi-" + r.k + "-" + t + "@muyarchi", "DTSTAMP:" + stamp,
      "DTSTART:" + t + "T" + hhmm + "00", "DURATION:PT10M", "RRULE:FREQ=DAILY",
      "SUMMARY:" + escI(r.title), "DESCRIPTION:" + escI(r.body),
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + escI(r.title), "TRIGGER:PT0M", "END:VALARM", "END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
async function doIcs() {
  if (!REM_ITEMS.some(r => S.rem.on[r.k])) { toast("குறைந்தது ஒரு நினைவூட்டலைத் தேர்ந்தெடுங்கள்"); return; }
  const name = "muyarchi-reminders.ics";
  const file = new File([icsText()], name, { type: "text/calendar" });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "முயற்சி நினைவூட்டல்கள்" }); return; }
  } catch (e) { if (e && e.name === "AbortError") return; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast("கோப்பு சேமிக்கப்பட்டது. Downloads-ல் திறந்து Calendar-ல் சேருங்கள்.");
}

/* ---------- App பூட்டு (PIN) ----------
   இது phone-ஐ மற்றவர் பயன்படுத்தும்போது திரையை மறைக்கும் பூட்டு. தரவு phone-லேயே உள்ளது, மறையாக்கம் (encryption) இல்லை. */
async function pinHash(pin, salt) {
  const s = salt + ":" + pin;
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  }
  let h = s; for (let i = 0; i < 2000; i++) h = hash(h + i).toString(36) + h.length; return "f" + h;
}
let locked = false, hiddenAt = 0;
function showLock() {
  if (!S.lock || document.getElementById("lockov")) return;
  locked = true;
  const ov = document.createElement("div");
  ov.id = "lockov"; ov.className = "lockov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "App பூட்டு");
  ov.innerHTML = `<img src="icon-192.png" alt="" width="72" height="72">
    <h2>முயற்சி</h2><p class="muted">தொடர PIN-ஐ உள்ளிடுங்கள்</p>
    <input type="password" id="pinin" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" aria-label="PIN">
    <p class="small warnline" id="pinmsg" aria-live="polite"></p>
    <div class="row" style="justify-content:center"><button class="btn" id="pinok">திற</button></div>
    <button class="linkbtn" id="pinforgot">PIN மறந்துவிட்டேன்</button>
    <div id="forgotbox"></div>`;
  document.body.appendChild(ov);
  const inp = ov.querySelector("#pinin"), msg = ov.querySelector("#pinmsg");
  let tries = 0;
  const tryOpen = async () => {
    if ((await pinHash(inp.value, S.lock.salt)) === S.lock.hash) { ov.remove(); locked = false; render(); return; }
    tries++; inp.value = ""; msg.textContent = "PIN தவறு." + (tries >= 3 ? " மீண்டும் கவனமாக முயலுங்கள்." : "");
    if (navigator.vibrate) navigator.vibrate(120);
  };
  ov.querySelector("#pinok").onclick = tryOpen;
  inp.addEventListener("keydown", e => { if (e.key === "Enter") tryOpen(); });
  inp.addEventListener("input", () => { if (inp.value.length === (S.lock.len || 4)) tryOpen(); });
  ov.querySelector("#pinforgot").onclick = () => {
    ov.querySelector("#forgotbox").innerHTML = `<div class="banner" style="flex-direction:column;align-items:flex-start;text-align:left;max-width:360px">
      <span>PIN-ஐ மீட்க வழியில்லை. இந்த phone-ல் உள்ள app தரவு முழுவதையும் (PDF-கள் உட்பட) அழித்து, உங்கள் backup கோப்பிலிருந்து மீட்டெடுக்கலாம். Backup-ல் PIN சேமிக்கப்படுவதில்லை.</span>
      <button class="btn danger" id="wipe">எல்லாவற்றையும் அழி</button></div>`;
    const w = ov.querySelector("#wipe");
    w.onclick = () => {
      if (!w.dataset.armed) { w.dataset.armed = "1"; w.textContent = "உறுதியா? இதைத் திரும்பப் பெற முடியாது. மீண்டும் அழுத்துங்கள்"; return; }
      try { localStorage.removeItem(KEY); } catch (e) {}
      const d = indexedDB.deleteDatabase("muyarchi-files"); d.onsuccess = d.onerror = d.onblocked = () => location.reload();
    };
  };
  setTimeout(() => inp.focus(), 50);
}
let pinDraft = null;
function lockCard() {
  if (S.lock) {
    return `<section class="card" id="lockcard"><div class="card-h"><h2>App பூட்டு</h2><span class="tagline">இயக்கத்தில்</span></div>
      <p class="small muted">App திறக்கும்போதும், 1 நிமிடத்துக்கு மேல் வெளியே இருந்து திரும்பும்போதும் PIN கேட்கும்.</p>
      <label class="f">பூட்டை நீக்க, இப்போதைய PIN<input type="password" id="pincur" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off"></label>
      <div class="row"><button class="btn ghost" data-act="pinoff">பூட்டை நீக்கு</button><button class="btn ghost" data-act="pinnow">இப்போதே பூட்டு</button></div></section>`;
  }
  return `<section class="card" id="lockcard"><div class="card-h"><h2>App பூட்டு (PIN)</h2></div>
    <p class="small muted">உங்கள் வழக்கு PDF-கள், கவலை நோட்டு போன்றவற்றை மற்றவர் பார்க்காமல் இருக்க 4–6 இலக்க PIN வைக்கலாம். PIN மறந்தால் மீட்க வழியில்லை. Backup மூலம் மட்டுமே தரவை மீட்க முடியும், எனவே முதலில் backup எடுங்கள்.</p>
    <div class="two"><label class="f">புதிய PIN<input type="password" id="pin1" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password"></label>
    <label class="f">மீண்டும்<input type="password" id="pin2" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password"></label></div>
    <div class="row"><button class="btn" data-act="pinon">பூட்டை இயக்கு</button></div></section>`;
}

/* ---------- தோற்றம் ---------- */
function applyUI() {
  const r = document.documentElement;
  r.style.fontSize = (S.ui.fs || 16) + "px";
  if (S.ui.theme === "auto") r.removeAttribute("data-theme"); else r.setAttribute("data-theme", S.ui.theme);
  const dark = S.ui.theme === "dark" || (S.ui.theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = dark ? "#111716" : "#1f6f66";
}

/* ---------- Backup tab ---------- */
function renderSettings() {
  const lb = S.lastBackup ? taDate(S.lastBackup.slice(0, 10)) : "இதுவரை இல்லை";
  const canShareFile = !!(navigator.canShare && window.File && navigator.canShare({ files: [new File(["x"], "x.json", { type: "application/json" })] }));
  $app.innerHTML = `
  <header class="top"><div><p class="muted small">உங்கள் தரவு இந்த phone-ல் மட்டுமே உள்ளது</p><h1>Backup, அமைப்பு</h1></div></header>
  <section class="card">
    <div class="card-h"><h2>Backup எடு</h2><span class="small muted">கடைசி: ${esc(lb)}</span></div>
    <p>உங்கள் முன்னேற்றம், வார்த்தைகள், மீள்பார்வை நிலை, தூக்கப் பதிவு, குறிப்புகள் அனைத்தும் ஒரு கோப்பாகச் சேமிக்கப்படும். அதை Google Drive, WhatsApp (உங்களுக்கே), email என எங்காவது பத்திரமாக வையுங்கள்.</p>
    <label class="check"><input type="checkbox" id="withpdf"><span>PDF ஆவணங்களையும் சேர் (கோப்பு பெரிதாகும்)</span></label>
    <div class="row">
      <button class="btn" data-act="export">Backup கோப்பைச் சேமி</button>
      ${canShareFile ? `<button class="btn ghost" data-act="share">Drive / WhatsApp-க்கு அனுப்பு</button>` : ""}
      <button class="btn ghost" data-act="copycode">Backup குறியீட்டை நகலெடு</button>
    </div>
    <p class="small muted">வாரம் ஒருமுறை backup எடுப்பது நல்லது. குறியீட்டில் PDF-கள் சேராது.</p>
  </section>
  <section class="card">
    <div class="card-h"><h2>வேறு phone-ல் தொடர</h2></div>
    <ol class="steps">
      <li>பழைய phone-ல் "Backup கோப்பைச் சேமி" அழுத்துங்கள்.</li>
      <li>அந்தக் கோப்பை புதிய phone-க்கு அனுப்புங்கள் (Drive, WhatsApp, Bluetooth).</li>
      <li>புதிய phone-ல் இதே app இணைப்பைத் திறந்து, கீழே உள்ள "Backup கோப்பைத் திற" அழுத்துங்கள்.</li>
    </ol>
    <div class="row">
      <label class="btn" for="restorefile">Backup கோப்பைத் திற</label>
      <input type="file" id="restorefile" accept=".json,application/json,text/plain" hidden>
    </div>
    <label class="f">அல்லது backup குறியீட்டை இங்கே ஒட்டுங்கள்
      <textarea rows="3" id="restorecode" placeholder="நகலெடுத்த குறியீடு"></textarea></label>
    <div class="row"><button class="btn ghost" data-act="restorecode">குறியீட்டிலிருந்து மீட்டெடு</button></div>
    <div id="confirmbox"></div>
  </section>
  <section class="card" id="remcard">
    <div class="card-h"><h2>நினைவூட்டல்கள்</h2></div>
    <p class="small muted">நேரங்களைத் தேர்ந்தெடுத்து "Calendar-ல் சேர்" அழுத்துங்கள். ஒரு கோப்பு உருவாகும். அதைத் திறந்தால் உங்கள் phone calendar-ல் தினசரி நினைவூட்டல்கள் சேரும்.</p>
    <div class="remlist">${REM_ITEMS.map(r => `
      <div class="remrow"><label class="check"><input type="checkbox" data-act="remon" data-k="${r.k}" ${S.rem.on[r.k] ? "checked" : ""}><span>${esc(r.label)}</span></label>
      <input type="time" data-field="rem" data-k="${r.k}" value="${esc(S.rem[r.k])}" aria-label="${esc(r.label)} நேரம்"></div>`).join("")}</div>
    <div class="row"><button class="btn" data-act="ics">Calendar-ல் சேர்</button></div>
    <p class="small muted">கோப்பு தானாகத் திறக்கவில்லை என்றால்: கணினியில் calendar.google.com → Settings → Import & export → இந்தக் கோப்பைத் தேர்ந்தெடுங்கள். நேரத்தை மாற்றினால், பழைய நினைவூட்டல்களை calendar-ல் நீக்கிவிட்டுப் புதிய கோப்பைச் சேருங்கள்.</p>
  </section>
  ${lockCard()}
  <section class="card">
    <div class="card-h"><h2>தோற்றம்</h2></div>
    <div class="f">எழுத்து அளவு
      <div class="seg" role="group">${[[14, "சிறியது"], [16, "இயல்பு"], [18, "பெரியது"], [20, "மிகப் பெரியது"]].map(([v, l]) => `<button class="${S.ui.fs === v ? "on" : ""}" data-act="uifs" data-v="${v}" aria-pressed="${S.ui.fs === v}">${l}</button>`).join("")}</div></div>
    <div class="f">வண்ணம்
      <div class="seg" role="group">${[["auto", "phone போல"], ["light", "வெளிர்"], ["dark", "இருண்ட"]].map(([v, l]) => `<button class="${S.ui.theme === v ? "on" : ""}" data-act="uitheme" data-v="${v}" aria-pressed="${S.ui.theme === v}">${l}</button>`).join("")}</div></div>
  </section>
  <section class="card">
    <div class="card-h"><h2>அமைப்பு</h2></div>
    <label class="f">உங்கள் பெயர் (விருப்பம்)<input type="text" id="name" data-field="name" value="${esc(S.name)}"></label>
    <p class="small muted">தொடங்கிய நாள்: ${esc(taDate(S.created))} · இப்போதைய பயிற்சி நாள்: ${S.day}</p>
  </section>
  <section class="card">
    <div class="card-h"><h2>Phone-ல் app ஆக நிறுவ</h2></div>
    <ul class="list">
      <li>Android (Chrome): மேல் வலது ⋮ மெனு → "Add to Home screen" அல்லது "Install app".</li>
      <li>iPhone (Safari): கீழே Share பொத்தான் → "Add to Home Screen".</li>
      <li>ஒருமுறை திறந்த பிறகு internet இல்லாமலும் வேலை செய்யும்.</li>
    </ul>
  </section>
  <section class="card">
    <div class="card-h"><h2>மீண்டும் தொடங்க</h2></div>
    <p class="small muted">எல்லா முன்னேற்றமும் இந்த phone-லிருந்து அழிக்கப்படும் (PDF-கள் தவிர). முதலில் backup எடுங்கள்.</p>
    <div class="row"><button class="btn danger" data-act="reset" id="resetbtn">எல்லாவற்றையும் அழி</button></div>
  </section>`;
}

/* ---------- backup ---------- */
const blobToB64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = rej; r.readAsDataURL(b); });
function b64ToBlob(s) { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: "application/pdf" }); }
async function payload(withPdf) {
  const st = Object.assign({}, S); delete st.lock;   // PIN இந்த phone-க்கு மட்டும்; backup-ல் சேராது
  const o = { app: "muyarchi", v: 2, exported: new Date().toISOString(), state: st };
  if (withPdf) {
    const all = await pdfAll();
    o.pdfs = [];
    for (const p of all) { const { blob, ...meta } = p; o.pdfs.push(Object.assign(meta, { data: await blobToB64(blob) })); }
  }
  return JSON.stringify(o);
}
function stamp() { S.lastBackup = new Date().toISOString(); save(); }
function encode(s) { return btoa(unescape(encodeURIComponent(s))); }
function decode(s) { return decodeURIComponent(escape(atob(s.replace(/\s+/g, "")))); }
function parseBackup(text) {
  text = String(text || "").trim();
  let obj = null;
  try { obj = JSON.parse(text); } catch (e) { try { obj = JSON.parse(decode(text)); } catch (e2) {} }
  if (!obj || obj.app !== "muyarchi" || !obj.state) return null;
  const st = migrate(JSON.parse(JSON.stringify(obj.state)));
  if (!st) return null;
  obj.state = st;
  return obj;
}
const wantPdf = () => { const c = document.getElementById("withpdf"); return !!(c && c.checked); };
async function doExport() {
  const blob = new Blob([await payload(wantPdf())], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "muyarchi-backup-" + today() + ".json";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  stamp(); toast("Backup கோப்பு சேமிக்கப்பட்டது (Downloads)"); render();
}
async function doShare() {
  try {
    const f = new File([await payload(wantPdf())], "muyarchi-backup-" + today() + ".json", { type: "application/json" });
    await navigator.share({ files: [f], title: "முயற்சி backup" });
    stamp(); toast("Backup அனுப்பப்பட்டது"); render();
  } catch (e) { if (e && e.name !== "AbortError") toast("அனுப்ப முடியவில்லை. \"Backup கோப்பைச் சேமி\" பயன்படுத்துங்கள்."); }
}
async function doCopyCode() {
  const code = encode(await payload(false));
  try { await navigator.clipboard.writeText(code); stamp(); toast("குறியீடு நகலெடுக்கப்பட்டது. பத்திரமாக ஒட்டி வையுங்கள்."); render(); }
  catch (e) { const t = document.getElementById("restorecode"); t.value = code; t.select(); toast("நகலெடுக்க முடியவில்லை. பெட்டியில் உள்ளதைக் கையால் நகலெடுங்கள்."); }
}
let pending = null;
function askRestore(obj) {
  const st = obj.state, box = document.getElementById("confirmbox");
  const dn = Object.keys(st.done || {}).length, wn = Object.keys(st.w.cards).length;
  box.innerHTML = `<div class="banner" style="flex-direction:column;align-items:flex-start">
    <span><b>இந்த backup-ஐ மீட்டெடுக்கவா?</b><br>Backup தேதி: ${esc(taDate(obj.exported.slice(0, 10)))} · பயிற்சி நாள் ${st.day} · ${dn} நாள் முடிந்தது · ${wn} வார்த்தைகள்${obj.pdfs ? ` · ${obj.pdfs.length} PDF` : ""}.<br>இந்த phone-ல் உள்ள தற்போதைய முன்னேற்றம் இதனால் மாற்றப்படும்.</span>
    <div class="row"><button class="btn" data-act="restoreyes">ஆம், மீட்டெடு</button><button class="btn ghost" data-act="restoreno">வேண்டாம்</button></div></div>`;
  pending = obj;
}
async function doRestore() {
  const obj = pending; pending = null;
  const keepLock = S.lock;
  S = obj.state; S.lock = keepLock || null; save(); rollover(); viewDay = S.day; _main = null; applyUI();
  if (obj.pdfs && obj.pdfs.length) {
    let ok = 0;
    for (const p of obj.pdfs) { try { const { data, ...meta } = p; await pdfPut(Object.assign(meta, { blob: b64ToBlob(data) })); ok++; } catch (e) {} }
    pdfList = null;
    toast(ok + " PDF உட்பட மீட்டெடுக்கப்பட்டது. நாள் " + S.day + "-லிருந்து தொடருங்கள்.");
  } else toast("மீட்டெடுக்கப்பட்டது. நாள் " + S.day + "-லிருந்து தொடருங்கள்.");
  location.hash = "#today"; render();
}

/* ---------- overlays ---------- */
function timerOverlay(min, label, color, onDone) {
  const ov = document.createElement("div");
  ov.className = "overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", label + " டைமர்");
  const C = 2 * Math.PI * 54;
  ov.innerHTML = `<p class="muted">${esc(label)} · ${min} நிமிடம்</p>
    <div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" fill="none" stroke="var(--line)" stroke-width="6"/>
      <circle id="arc" cx="60" cy="60" r="54" fill="none" stroke="var(${color})" stroke-width="6" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg>
      <div class="t" id="tt">${pad(min)}:00</div></div>
    <p id="tmsg">${label === "தியானம்" ? "கண்களை மூடி, மூச்சைக் கவனியுங்கள். முடிந்ததும் மணி ஒலிக்கும்." : "தொடங்குங்கள்! முடிந்ததும் மணி ஒலிக்கும்."}</p>
    <div class="row" style="justify-content:center"><button class="btn" id="tp">இடைநிறுத்து</button><button class="btn ghost" id="tx">நிறுத்து</button></div>`;
  document.body.appendChild(ov);
  let total = min * 60 * 1000, left = total, end = Date.now() + left, running = true, iv;
  const arc = ov.querySelector("#arc"), tt = ov.querySelector("#tt");
  function tick() {
    if (running) left = Math.max(0, end - Date.now());
    const s = Math.ceil(left / 1000);
    tt.textContent = pad(Math.floor(s / 60)) + ":" + pad(s % 60);
    arc.setAttribute("stroke-dashoffset", String(C * (1 - left / total)));
    if (left <= 0) finish();
  }
  function finish() {
    clearInterval(iv); bell(); keepAwake(false);
    onDone(min);
    ov.querySelector("#tmsg").textContent = label === "தியானம்" ? "முடிந்தது. மெதுவாகக் கண்களைத் திறங்கள். 3 ஆழ்ந்த மூச்சு எடுங்கள்." : "முடிந்தது! நன்றாகச் செய்தீர்கள். தண்ணீர் குடியுங்கள்.";
    tt.textContent = "✔";
    ov.querySelector("#tp").remove();
    const x = ov.querySelector("#tx"); x.textContent = "சரி"; x.className = "btn";
  }
  bell(); keepAwake(true);
  iv = setInterval(tick, 250);
  ov.querySelector("#tp").onclick = e => {
    running = !running;
    if (running) { end = Date.now() + left; e.target.textContent = "இடைநிறுத்து"; keepAwake(true); }
    else { e.target.textContent = "தொடர்"; }
  };
  ov.querySelector("#tx").onclick = () => { clearInterval(iv); keepAwake(false); ov.remove(); render(); };
  ov.querySelector("#tp").focus();
}

function breathOverlay() {
  const ov = document.createElement("div");
  ov.className = "overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "மூச்சுப் பயிற்சி");
  ov.innerHTML = `<p class="muted">4 எண்ணிக்கை உள்ளே · 6 எண்ணிக்கை வெளியே</p>
    <div class="breath" id="bc"><span id="bl">தயார்</span></div>
    <p id="bt" class="muted">5:00</p>
    <div class="row" style="justify-content:center"><button class="btn ghost" id="bx">நிறுத்து</button></div>`;
  document.body.appendChild(ov);
  const bc = ov.querySelector("#bc"), bl = ov.querySelector("#bl"), bt = ov.querySelector("#bt");
  const end = Date.now() + 5 * 60 * 1000; let tm, iv;
  function phase(inhale) {
    if (Date.now() >= end) { bl.textContent = "முடிந்தது"; bc.style.transitionDuration = "2s"; bc.style.transform = "scale(.8)"; bell(); keepAwake(false); clearInterval(iv); return; }
    bl.textContent = inhale ? "உள்ளே…" : "வெளியே…";
    bc.style.transitionDuration = (inhale ? 4 : 6) + "s";
    bc.style.transform = inhale ? "scale(1)" : "scale(.6)";
    tm = setTimeout(() => phase(!inhale), inhale ? 4000 : 6000);
  }
  iv = setInterval(() => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); bt.textContent = Math.floor(s / 60) + ":" + pad(s % 60); }, 500);
  keepAwake(true);
  setTimeout(() => phase(true), 600);
  ov.querySelector("#bx").onclick = () => { clearTimeout(tm); clearInterval(iv); keepAwake(false); ov.remove(); };
  ov.querySelector("#bx").focus();
}

/* ---------- events ---------- */
$app.addEventListener("click", async e => {
  const el = e.target.closest("[data-act]"); if (!el) return;
  const act = el.dataset.act, n = viewDay;
  switch (act) {
    case "prev": if (viewDay > 1) { viewDay--; bodyView = null; render(); scrollTo(0, 0); } break;
    case "next": if (viewDay < S.day) { viewDay++; bodyView = null; render(); scrollTo(0, 0); } break;
    case "gocur": viewDay = S.day; render(); scrollTo(0, 0); break;
    case "goto": viewDay = +el.dataset.n; location.hash = "#today"; break;
    case "install": if (installEvt) { installEvt.prompt(); try { await installEvt.userChoice; } catch (er) {} installEvt = null; render(); } break;
    case "installhide": try { localStorage.setItem("muyarchi-install-hide", today()); } catch (er) {} render(); break;
    case "advance": S.day++; S.dayDate = pday(); viewDay = S.day; bodyView = null; save(); render(); scrollTo(0, 0); break;
    case "timer": timerOverlay(medFor(n).min, "தியானம்", "--med", m => { const d = D(n); d.med = true; d.medMin = m; save(); celebrate(); }); break;
    case "medmanual": { const d = D(n); d.med = true; d.medMin = medFor(n).min; save(); celebrate(); render(); break; }
    case "medoff": { const d = D(n); d.med = false; d.medMin = 0; save(); render(); break; }
    case "bview": bodyView = el.dataset.v; render(); break;
    // பிஸியான நாள்
    case "busyon": S.busyDay = { date: today(), med: false, body: false }; save(); render(); { const c = document.getElementById("c-busy"); if (c) c.scrollIntoView({ block: "start" }); } break;
    case "busyoff": S.busyDay = null; save(); render(); break;
    case "busymed": timerOverlay(5, "தியானம்", "--med", () => { const b = busyState(); if (b) { b.med = true; save(); checkBusy(); } }); break;
    case "busywalk": timerOverlay(10, "நடை", "--fit", () => { const b = busyState(); if (b) { b.body = true; save(); checkBusy(); } }); break;
    case "busymeddone": { const b = busyState(); if (b) { b.med = true; save(); checkBusy(); render(); } break; }
    case "busywalkdone": { const b = busyState(); if (b) { b.body = true; save(); checkBusy(); render(); } break; }
    case "walktimer": timerOverlay(walkFor(n).min, "நடை", "--fit", m => { const d = D(n); d.body = "walk"; d.bodyMin = m; save(); celebrate(); }); break;
    case "worktimer": timerOverlay(25, "உடற்பயிற்சி", "--fit", m => { const d = D(n); d.body = "work"; d.bodyMin = m; save(); celebrate(); }); break;
    case "bodydone": { const d = D(n); d.body = el.dataset.v; d.bodyMin = el.dataset.v === "walk" ? walkFor(n).min : 0; save(); celebrate(); render(); break; }
    case "bodyoff": { const d = D(n); bodyView = d.body; d.body = ""; d.bodyMin = 0; save(); celebrate(); render(); break; }
    case "speak": speak(el.dataset.text); break;
    case "learn": {
      const k = el.dataset.k;
      if (S.w.cards[k]) { if (S.w.cards[k].a === today() || S.w.cards[k].a === "v1") delete S.w.cards[k]; else toast("இது ஏற்கனவே மீள்பார்வையில் உள்ளது."); }
      else learnWord(k);
      save(); celebrate(); render(); break;
    }
    case "known": { S.w.known[el.dataset.k] = 1; save(); ensureNew(n); render(); toast("சரி. அதற்குப் பதில் புதிய வார்த்தை."); break; }
    case "eng": { const d = D(n); d.eng = el.checked; save(); celebrate(); render(); break; }
    case "reveal": revShow = true; render(); { const r = document.querySelector(".revcard"); if (r) r.scrollIntoView({ block: "nearest" }); } break;
    case "grade": {
      const k = dueList()[0]; if (k) grade(k, el.dataset.ok === "1");
      revShow = false; save(); celebrate(); render();
      { const r = document.querySelector(".revcard") || document.getElementById("c-eng"); if (r) r.scrollIntoView({ block: "nearest" }); }
      break;
    }
    case "copy": {
      const code = el.parentElement.querySelector("code").textContent;
      try { await navigator.clipboard.writeText(code); el.textContent = "நகலெடுத்தது ✔"; }
      catch (er) { const r = document.createRange(); r.selectNodeContents(el.parentElement.querySelector("code")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); el.textContent = "தேர்ந்தெடுத்தது"; }
      setTimeout(() => { el.textContent = "நகலெடு"; }, 2000); break;
    }
    case "ml": { const d = D(n); d.ml = !d.ml; save(); celebrate(); render(); break; }
    case "nchk": { const nt = N(today()), i = +el.dataset.i; nt.checks = el.checked ? [...new Set([...nt.checks, i])] : nt.checks.filter(x => x !== i); save(); break; }
    case "breath": breathOverlay(); break;
    // தூக்கம்
    case "swakes": case "sq": {
      el.parentElement.querySelectorAll("button").forEach(b => { const on = b === el; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      break;
    }
    case "sleepsave": {
      const bed = document.getElementById("sbed").value || S.sleepGoal.bed, wk = document.getElementById("swake").value || S.sleepGoal.wake;
      const wb = document.querySelector('[data-act="swakes"].on'), qb = document.querySelector('[data-act="sq"].on');
      S.sleep[today()] = { bed, wake: wk, wakes: wb ? +wb.dataset.i : 1, q: qb ? +qb.dataset.i : 3 };
      sleepEdit = false; save(); render(); toast("தூக்கம் பதிவானது"); break;
    }
    case "sleepedit": sleepEdit = true; render(); break;
    // மனநிலை
    case "moodpick": el.parentElement.querySelectorAll("button").forEach(b => { const on = b === el; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); break;
    case "moodsave": {
      const r = {};
      MOOD_ROWS.forEach(x => { const b = document.querySelector(`[data-act="moodpick"][data-k="${x.k}"].on`); r[x.k] = b ? +b.dataset.i : 3; });
      S.mood[today()] = r; moodEdit = false; save(); render(); toast("மனநிலை பதிவானது"); break;
    }
    case "moodedit": moodEdit = true; render(); break;
    case "gofears": e.preventDefault(); fearForm = fearForm || {}; location.hash = "#journey"; setTimeout(() => { const f = document.getElementById("fears"); if (f) f.scrollIntoView({ block: "start" }); }, 80); break;
    // கவனப் பயிற்சி
    case "focus": focusOverlay(+el.dataset.m); break;
    // அச்சச் சோதனை
    case "fearnew": fearForm = {}; render(); { const f = document.getElementById("fe_task"); if (f) { f.focus(); f.scrollIntoView({ block: "center" }); } } break;
    case "fearcancel": fearForm = false; render(); break;
    case "sevpick": {
      if (el.dataset.n === "exp" && fearForm) { grabFear(); fearForm.exp = +el.dataset.i; }
      else if (el.dataset.n === "act" && fearClose) { fearClose.learn = (document.getElementById("fe_learn") || {}).value || fearClose.learn; fearClose.act = +el.dataset.i; }
      el.parentElement.querySelectorAll("button").forEach(b => { const on = b === el; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      break;
    }
    case "fearsave": {
      grabFear();
      if (!fearForm.task || !fearForm.fear) { toast("என்ன செய்யப் போகிறீர்கள், என்ன பயம் என்ற இரண்டும் தேவை"); break; }
      S.fears.push({ id: "f" + Date.now().toString(36), date: today(), task: fearForm.task, fear: fearForm.fear, plan: fearForm.plan || "", exp: fearForm.exp || 5, out: null, act: 0, learn: "", closed: null });
      fearForm = false; save(); render(); toast("சேமிக்கப்பட்டது. முடிந்த பிறகு என்ன நடந்தது என்று பதிவு செய்யுங்கள்."); break;
    }
    case "fearopen": fearClose = { id: el.dataset.id, out: null, act: 0, learn: "" }; render(); break;
    case "outpick": {
      if (!fearClose) break;
      fearClose.learn = (document.getElementById("fe_learn") || {}).value || "";
      fearClose.out = el.dataset.v; if (fearClose.out === "no") fearClose.act = 0;
      render();
      { const l = document.getElementById("fe_learn"); if (l) l.value = fearClose.learn; }
      break;
    }
    case "fearclose": {
      const f = S.fears.find(x => x.id === el.dataset.id);
      if (!f || !fearClose || !fearClose.out) { toast("என்ன நடந்தது என்று முதலில் தேர்ந்தெடுங்கள்"); break; }
      f.out = fearClose.out; f.act = fearClose.out === "no" ? 0 : (fearClose.act || 5);
      f.learn = ((document.getElementById("fe_learn") || {}).value || "").slice(0, 300); f.closed = today();
      fearClose = null; save(); render();
      toast(f.out === "no" ? "பயந்தது நடக்கவில்லை. இதை நினைவில் வையுங்கள்! 💪" : "பதிவானது. நீங்கள் சமாளித்தீர்கள், அதுவே முக்கியம்.");
      break;
    }
    case "fearclosecancel": fearClose = null; render(); break;
    case "feardel": {
      if (el.dataset.armed) { S.fears = S.fears.filter(x => x.id !== el.dataset.id); save(); render(); }
      else { el.dataset.armed = "1"; el.textContent = "உறுதியா?"; }
      break;
    }
    // சொற்கள்
    case "wdaily": S.w.daily = +el.dataset.i; save(); render(); break;
    case "wstart": S.w.start = +el.dataset.i; _main = null; save(); render(); break;
    case "wpack": S.w.packs[el.dataset.p] = el.checked ? 1 : 0; _main = null; save(); render(); break;
    case "markknown": {
      const ks = [...document.querySelectorAll(".pk:checked")].map(x => x.value);
      if (!ks.length) { toast("முதலில் தெரிந்த வார்த்தைகளைக் குறியுங்கள்"); break; }
      ks.forEach(k => S.w.known[k] = 1); save(); render(); toast(ks.length + " வார்த்தைகள் தவிர்க்கப்படும்"); break;
    }
    case "addword": {
      const w = document.getElementById("nwword").value, ta = document.getElementById("nwta").value, ex = document.getElementById("nwex").value;
      if (!w.trim() || !ta.trim()) { toast("வார்த்தையும் பொருளும் தேவை"); break; }
      if (addCustom(w, ta, ex)) { save(); render(); toast("\"" + w.trim() + "\" சேர்க்கப்பட்டது"); document.getElementById("addword").scrollIntoView({ block: "start" }); }
      else toast("இந்த வார்த்தை ஏற்கனவே உள்ளது");
      break;
    }
    case "bulkadd": {
      const lines = document.getElementById("bulk").value.split("\n");
      let c = 0; lines.forEach(l => { const p = l.split("|"); if (p.length >= 2 && addCustom(p[0], p[1], p[2])) c++; });
      save(); render(); toast(c + " வார்த்தைகள் சேர்க்கப்பட்டன"); break;
    }
    case "delword": {
      const k = el.dataset.k;
      if (el.dataset.armed) { S.w.custom = S.w.custom.filter(c => c.k !== k); if (!WB.map[k]) delete S.w.cards[k]; save(); render(); }
      else { el.dataset.armed = "1"; el.textContent = "உறுதியா?"; setTimeout(() => { if (el.isConnected) { delete el.dataset.armed; el.textContent = "நீக்கு"; } }, 4000); }
      break;
    }
    // சட்டம்
    case "lawopen": lawOpen = el.dataset.id; render(); scrollTo(0, 0); break;
    case "lawback": lawOpen = null; render(); break;
    // என் வழக்கு
    case "casenew": {
      S.cases = S.cases || [];
      const c = { id: "c" + Date.now().toString(36), title: "", no: "", court: "", cnr: "", side: "", other: "", lawyer: "", phone: "", next: "", notes: "", hearings: [], qs: [], pdfs: [], closed: false, _new: true };
      S.cases.push(c); caseOpen = c.id; caseEdit = true; render(); scrollTo(0, 0);
      { const t = document.getElementById("cs_title"); if (t) t.focus(); }
      break;
    }
    case "caseopen": caseOpen = el.dataset.id; caseEdit = false; render(); scrollTo(0, 0); break;
    case "gocase": caseOpen = el.dataset.id; caseEdit = false; location.hash = "#law"; break;
    case "caseback": {
      const c = caseById(caseOpen);
      if (c && c._new) S.cases = S.cases.filter(x => x.id !== c.id);
      if (caseEdit && c && !c._new) { caseEdit = false; render(); break; }
      caseOpen = null; caseEdit = false; save(); render(); scrollTo(0, 0); break;
    }
    case "caseedit": caseEdit = true; render(); scrollTo(0, 0); break;
    case "sidepick": el.parentElement.querySelectorAll("button").forEach(b => { const on = b === el; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); break;
    case "casecancel": {
      const c = caseById(caseOpen);
      if (c && c._new) { S.cases = S.cases.filter(x => x.id !== c.id); caseOpen = null; }
      caseEdit = false; render(); scrollTo(0, 0); break;
    }
    case "casesave": {
      const c = caseById(caseOpen); if (!c) break;
      const g = k => { const e = document.getElementById("cs_" + k); return e ? e.value.trim() : ""; };
      const title = g("title");
      if (!title) { toast("வழக்கின் பெயரை எழுதுங்கள்"); break; }
      Object.assign(c, { title: title.slice(0, 80), no: g("no").slice(0, 60), court: g("court").slice(0, 100), cnr: g("cnr").replace(/\s+/g, "").toUpperCase().slice(0, 20),
        other: g("other").slice(0, 100), lawyer: g("lawyer").slice(0, 60), phone: g("phone").slice(0, 20), next: g("next"), notes: g("notes").slice(0, 1000) });
      const sb = document.querySelector('[data-act="sidepick"].on'); c.side = sb ? sb.dataset.v : c.side;
      delete c._new; caseEdit = false; save(); render(); scrollTo(0, 0); toast("சேமிக்கப்பட்டது"); break;
    }
    case "hearadd": {
      const c = caseById(caseOpen); if (!c) break;
      const date = document.getElementById("h_date").value, next = document.getElementById("h_next").value;
      const what = document.getElementById("h_what").value.trim(), todo = document.getElementById("h_todo").value.trim();
      if (!date) { toast("விசாரணைத் தேதியைத் தேர்ந்தெடுங்கள்"); break; }
      if (!what && !next && !todo) { toast("என்ன நடந்தது அல்லது அடுத்த தேதியை எழுதுங்கள்"); break; }
      if (next && next < date) { toast("அடுத்த தேதி விசாரணைத் தேதிக்குப் பின் இருக்க வேண்டும்"); break; }
      c.hearings = c.hearings || [];
      c.hearings.push({ id: "h" + Date.now().toString(36), date, next, what: what.slice(0, 1000), todo: todo.slice(0, 200), todoDone: false });
      if (next && (!c.next || next >= c.next || c.next <= date)) c.next = next;
      save(); render(); toast(next ? "பதிவானது. அடுத்த விசாரணை: " + taDate(next) : "பதிவானது");
      { const f = document.getElementById("hearform"); if (f) f.scrollIntoView({ block: "start" }); }
      break;
    }
    case "heardel": {
      const c = caseById(caseOpen); if (!c) break;
      if (!el.dataset.armed) { el.dataset.armed = "1"; el.textContent = "உறுதியா?"; break; }
      c.hearings = c.hearings.filter(h => h.id !== el.dataset.h); save(); render(); break;
    }
    case "todook": { const c = caseById(caseOpen), h = c && c.hearings.find(x => x.id === el.dataset.h); if (h) { h.todoDone = true; save(); render(); } break; }
    case "qadd": {
      const c = caseById(caseOpen), i = document.getElementById("q_new"); if (!c || !i.value.trim()) break;
      c.qs = c.qs || []; c.qs.push({ id: "q" + Date.now().toString(36), t: i.value.trim().slice(0, 200), done: false });
      save(); render(); { const n = document.getElementById("q_new"); if (n) n.focus(); } break;
    }
    case "qtoggle": { const c = caseById(caseOpen), q = c && c.qs.find(x => x.id === el.dataset.q); if (q) { q.done = el.checked; save(); render(); } break; }
    case "qdel": { const c = caseById(caseOpen); if (c) { c.qs = c.qs.filter(x => x.id !== el.dataset.q); save(); render(); } break; }
    case "caselink": {
      const c = caseById(caseOpen); if (!c) break;
      c.pdfs = c.pdfs || [];
      if (el.checked) { if (!c.pdfs.includes(el.dataset.id)) c.pdfs.push(el.dataset.id); } else c.pdfs = c.pdfs.filter(x => x !== el.dataset.id);
      save();
      { const open = el.closest("details") && el.closest("details").open; const cp = document.getElementById("casepdfs"); if (cp) { cp.innerHTML = casePdfRows(c); if (open) { const d = cp.querySelector("details"); if (d) d.open = true; } } }
      break;
    }
    case "caseics": {
      const c = caseById(caseOpen); if (!c || !c.next) break;
      const file = new File([caseIcs(c)], "hearing-" + c.next + ".ics", { type: "text/calendar" });
      try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "விசாரணை நினைவூட்டல்" }); break; } }
      catch (er) { if (er && er.name === "AbortError") break; }
      const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast("கோப்பு சேமிக்கப்பட்டது. திறந்தால் calendar-ல் சேரும் (முந்தைய நாள் இரவும், அன்று காலையும் நினைவூட்டும்)."); break;
    }
    case "copycnr": {
      const c = caseById(caseOpen); if (!c) break;
      try { await navigator.clipboard.writeText(c.cnr); toast("CNR நகலெடுக்கப்பட்டது. eCourts-ல் ஒட்டித் தேடுங்கள்."); } catch (er) { toast("CNR: " + c.cnr); }
      break;
    }
    case "caseclose": { const c = caseById(caseOpen); if (c) { c.closed = !c.closed; save(); render(); } break; }
    case "casedel": {
      if (!el.dataset.armed) { el.dataset.armed = "1"; el.textContent = "உறுதியா? எல்லாப் பதிவுகளும் அழியும். மீண்டும் அழுத்துங்கள்"; break; }
      S.cases = S.cases.filter(x => x.id !== caseOpen); caseOpen = null; save(); render(); scrollTo(0, 0); toast("வழக்கு நீக்கப்பட்டது (PDF-கள் நீக்கப்படவில்லை)"); break;
    }
    case "lawdone": S.law[lawOpen] = !S.law[lawOpen]; save(); render(); break;
    case "quiz": {
      const id = el.dataset.id, qi = +el.dataset.qi, y = el.closest(".qitem").getBoundingClientRect().top;
      (S.lawQuiz[id] = S.lawQuiz[id] || {})[qi] = +el.dataset.oi;
      const sc = quizScore(id);
      if (sc.answered === sc.total && sc.right === sc.total) S.law[id] = true;   // முழு மதிப்பெண் = படித்ததாகக் குறி
      save(); render();
      const it = document.querySelectorAll(".qitem")[qi]; if (it) scrollBy(0, it.getBoundingClientRect().top - y);
      break;
    }
    case "quizreset": delete S.lawQuiz[el.dataset.id]; save(); render(); break;
    case "pdfcat": pdfCat = el.dataset.c; el.parentElement.querySelectorAll("button").forEach(b => { const on = b === el; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); break;
    case "pdfopen": openPdf(el.dataset.id); break;
    case "pdfedit": { const p = await pdfGet(el.dataset.id); if (p) pdfEditBox(p); break; }
    case "pecat": { const box = el.closest(".editbox"); box.dataset.cat = el.dataset.c; box.querySelectorAll('[data-act="pecat"]').forEach(b => b.classList.toggle("on", b === el)); break; }
    case "pecancel": el.closest(".editbox").remove(); break;
    case "pesave": {
      const box = el.closest(".editbox"), p = await pdfGet(el.dataset.id);
      if (p) { p.title = box.querySelector("#pe_title").value.trim() || p.title; p.note = box.querySelector("#pe_note").value; p.cat = box.dataset.cat; await pdfPut(p); }
      box.remove(); refreshPdfs(); toast("சேமிக்கப்பட்டது"); break;
    }
    case "pedel": {
      if (el.dataset.armed) { await pdfDel(el.dataset.id); el.closest(".editbox").remove(); refreshPdfs(); toast("நீக்கப்பட்டது"); }
      else { el.dataset.armed = "1"; el.textContent = "உறுதியா? மீண்டும் அழுத்துங்கள்"; }
      break;
    }
    // பூட்டு
    case "pinon": {
      const a = document.getElementById("pin1").value, b = document.getElementById("pin2").value;
      if (!/^\d{4,6}$/.test(a)) { toast("PIN 4 முதல் 6 இலக்க எண்ணாக இருக்க வேண்டும்"); break; }
      if (a !== b) { toast("இரண்டு PIN-களும் ஒன்றாக இல்லை"); break; }
      const salt = Math.random().toString(36).slice(2, 10);
      S.lock = { salt, hash: await pinHash(a, salt), len: a.length }; save(); render(); toast("பூட்டு இயக்கப்பட்டது. PIN-ஐ மறக்காதீர்கள்!"); break;
    }
    case "pinoff": {
      const c = document.getElementById("pincur").value;
      if (S.lock && (await pinHash(c, S.lock.salt)) === S.lock.hash) { S.lock = null; save(); render(); toast("பூட்டு நீக்கப்பட்டது"); }
      else toast("PIN தவறு");
      break;
    }
    case "pinnow": showLock(); break;
    // நினைவூட்டல், தோற்றம்
    case "remon": S.rem.on[el.dataset.k] = el.checked ? 1 : 0; save(); break;
    case "ics": doIcs(); break;
    case "uifs": S.ui.fs = +el.dataset.v; save(); applyUI(); render(); break;
    case "uitheme": S.ui.theme = el.dataset.v; save(); applyUI(); render(); break;
    // backup
    case "export": doExport(); break;
    case "share": doShare(); break;
    case "copycode": doCopyCode(); break;
    case "restorecode": { const obj = parseBackup(document.getElementById("restorecode").value); if (obj) askRestore(obj); else toast("குறியீடு சரியில்லை. முழுதும் நகலெடுத்தீர்களா என்று பாருங்கள்."); break; }
    case "restoreyes": if (pending) doRestore(); break;
    case "restoreno": pending = null; document.getElementById("confirmbox").innerHTML = ""; break;
    case "reset": {
      if (el.dataset.armed) { try { localStorage.removeItem(KEY); } catch (er) {} S = blank(); _main = null; save(); applyUI(); viewDay = 1; toast("அழிக்கப்பட்டது. நாள் 1-லிருந்து தொடங்குங்கள்."); location.hash = "#today"; render(); }
      else { el.dataset.armed = "1"; el.textContent = "உறுதியா? மீண்டும் அழுத்துங்கள்"; setTimeout(() => { if (el.isConnected) { delete el.dataset.armed; el.textContent = "எல்லாவற்றையும் அழி"; } }, 5000); }
      break;
    }
  }
});

$app.addEventListener("input", e => {
  const el = e.target, f = el.dataset.field;
  if (el.dataset.act === "vsearch") {
    wq = el.value.trim().toLowerCase();
    document.querySelectorAll("#vocab > div").forEach(r => { r.hidden = wq && !r.dataset.k.includes(wq); });
    return;
  }
  if (el.dataset.act === "pdfsearch") { pdfFilter = el.value; const l = document.getElementById("pdflist"); if (l) l.innerHTML = pdfRows(); return; }
  if (!f) return;
  if (f === "worry") N(today()).worry = el.value;
  else if (f === "t") N(today()).t[+el.dataset.i] = el.value;
  else if (f === "good") { const nt = N(today()); nt.good = nt.good || ["", "", ""]; nt.good[+el.dataset.i] = el.value.slice(0, 140); }
  else if (f === "distract") { /* focus overlay-ல் கையாளப்படும் */ return; }
  else if (f === "lawnote") S.lawNotes[lawOpen] = el.value;
  else if (f === "name") S.name = el.value.slice(0, 40);
  else if (f === "gbed" && el.value) S.sleepGoal.bed = el.value;
  else if (f === "gwake" && el.value) S.sleepGoal.wake = el.value;
  else if (f === "rem" && el.value) S.rem[el.dataset.k] = el.value;
  save();
});

$app.addEventListener("change", e => {
  const el = e.target;
  if (el.dataset.field === "gbed" || el.dataset.field === "gwake") { render(); return; }
  if (el.id === "pdfin") { const fs = [...(el.files || [])]; el.value = ""; if (fs.length) addPdfs(fs); return; }
  if (el.id !== "restorefile") return;
  const file = el.files && el.files[0]; if (!file) return;
  const r = new FileReader();
  r.onload = () => { const obj = parseBackup(r.result); if (obj) askRestore(obj); else toast("இது முயற்சி backup கோப்பு இல்லை."); };
  r.readAsText(file);
  el.value = "";
});

/* ---------- routing ---------- */
const TABS = ["today", "words", "journey", "law", "settings"];
function route() {
  const h = (location.hash || "#today").slice(1);
  tab = TABS.includes(h) ? h : "today";
  if (tab !== "law") { lawOpen = null; caseOpen = null; caseEdit = false; }
  render();
  if (h.startsWith("c-")) { tab = "today"; render(); const t = document.getElementById(h); if (t) t.scrollIntoView(); }
}
window.addEventListener("hashchange", () => {
  const h = location.hash.slice(1);
  if (h.startsWith("c-")) {
    if (tab !== "today") { tab = "today"; render(); }
    const t = document.getElementById(h); if (t) t.scrollIntoView({ behavior: "smooth" });
    return;
  }
  route(); scrollTo(0, 0);
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") { hiddenAt = Date.now(); return; }
  /* முதலில் நாள் மாற்றம்; PIN பூட்டு இருந்தாலும் அடுத்த நாள் திறக்க வேண்டும் */
  const changed = rollover(); if (changed) viewDay = S.day;
  if (S.lock && hiddenAt && Date.now() - hiddenAt > 60000) { showLock(); render(); return; }
  if (changed) render();
});
/* app திறந்தே இருந்தாலும், நாள் மாறியதும் அடுத்த நாளைக் காட்டு */
setInterval(() => { if (document.visibilityState === "visible" && !locked && rollover()) { viewDay = S.day; render(); } }, 60000);
if (canSpeak) speechSynthesis.getVoices();

rollover();
save();
applyUI();
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyUI);
viewDay = S.day;
if (S.lock) showLock();
route();
})();
