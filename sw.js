/* முயற்சி — offline cache. உள்ளடக்கத்தை மாற்றிய பிறகு VERSION எண்ணை மாற்றுங்கள். */
const VERSION = "muyarchi-v12";
/* பதிப்பு 12 முதல் எல்லாக் கோப்புகளும் ஒரே folder-ல் (உள் folder இல்லை), GitHub-ல் ஒரே தடவையில் upload செய்ய */
const FONTS = ["Catamaran", "NotoSansTamil", "JetBrainsMono"].flatMap(f => ["tamil", "latin", "latin-ext"].map(s => f + "-" + s))
  .filter(n => n !== "JetBrainsMono-tamil").map(n => "./" + n + ".woff2");
const SHELL = ["./", "./index.html", "./app.js", "./content.js", "./plan2.js", "./ml2a.js", "./ml2b.js", "./law2.js", "./lawquiz.js", "./wordbank.js", "./words.js", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png",
  "./pdf.min.mjs", "./pdf.worker.min.mjs", "./fonts.css"].concat(FONTS);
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
