// 毎日の振り返り：一度開けば電波が無くても開けるようにする
const CACHE = "furikaeri-20261209235810";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 電波が弱いときに待たされすぎないよう、ページは 4 秒で保存した物に切り替える
function withTimeout(p, ms) {
  return new Promise((ok, ng) => { const t = setTimeout(() => ng(new Error("timeout")), ms); p.then(r => { clearTimeout(t); ok(r); }, e => { clearTimeout(t); ng(e); }); });
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname.endsWith("script.google.com") || url.hostname.endsWith("googleusercontent.com")) return; // 受付係とのやりとりは保存しない
  const isPage = req.mode === "navigate" || (url.origin === location.origin && url.pathname.endsWith("/index.html"));
  if (isPage) {
    // 電波が遅くて 4 秒で間に合わなくても、届いたら新しい版を保存しておく（次に開いたときに新しくなる）
    const net = fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put("./index.html", copy)); }
      return res;
    });
    e.waitUntil(net.then(() => {}, () => {}));
    e.respondWith(
      withTimeout(net, 4000).catch(() => caches.match("./index.html").then(hit => hit || caches.match("./")).then(hit => hit || net))
    );
    return;
  }
  // フォント・アイコンは保存した物を優先
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});
