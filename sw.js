/* முயற்சி — offline cache. உள்ளடக்கத்தை மாற்றிய பிறகு VERSION எண்ணை மாற்றுங்கள். */
const VERSION = "muyarchi-v10";
const WORD_FILES = ["w2", "w3", "w4", "w5", "w6", "w7", "w8", "w9", "w10", "w11", "w12", "w13", "w14", "w15", "w16", "w17", "w18", "w19", "w20", "w21", "w22", "w23", "w24", "w25", "w26", "w27", "w28", "w29", "w30", "w31", "w32", "w33", "w34", "packs"].map(f => "./words/" + f + ".js");
const VENDOR_FONTS = ["Catamaran", "NotoSansTamil", "JetBrainsMono"].flatMap(f => ["tamil", "latin", "latin-ext"].map(s => f + "-" + s))
  .filter(n => n !== "JetBrainsMono-tamil").map(n => "./vendor/fonts/" + n + ".woff2");
const SHELL = ["./", "./index.html", "./app.js", "./content.js", "./plan2.js", "./ml2a.js", "./ml2b.js", "./law2.js", "./lawquiz.js", "./wordbank.js", "./manifest.webmanifest",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png",
  "./vendor/pdfjs/pdf.min.mjs", "./vendor/pdfjs/pdf.worker.min.mjs", "./vendor/fonts/fonts.css"].concat(VENDOR_FONTS, WORD_FILES);
const CDN = [];   // பதிப்பு 7 முதல் எழுத்துருக்கள், PDF viewer எல்லாம் app-க்குள்ளேயே

/* ஒவ்வொரு கோப்பையும் தனித்தனியாகச் சேமிக்கும். ஒரு கோப்பு GitHub-ல் இல்லாவிட்டாலும் app நிறுவுவது தடைபடாது. */
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const isCdn = CDN.includes(url.hostname);
  if (url.origin !== location.origin && !isCdn) return;
  // cache-இல் இருந்து உடனே தந்து, பின்னணியில் புதுப்பிக்கும் (stale-while-revalidate)
  e.respondWith(caches.open(VERSION).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: !isCdn });
    const net = fetch(req).then(res => {
      if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone());
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
