/* Rete prima (3 s), poi copia salvata: dati freschi con internet, app funzionante senza. */
const C = "controllo-fans-2", F = ["./", "index.html", "style.css", "core.js", "app.js", "scan.js", "lib/v1/zxing_reader.js", "lib/v1/zxing_reader.wasm", "dati.json", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("controllo-fans-") && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(C);
    if (u.pathname.includes("/lib/")) { // librerie con versione nel percorso: prima la copia salvata
      const s = await c.match(e.request); if (s) return s;
      const r = await fetch(e.request); if (r.ok) await c.put(e.request, r.clone()); return r;
    }
    const rete = fetch(e.request, { cache: "no-cache" }).then(async r => { if (r.ok) await c.put(e.request, r.clone()); return r; });
    const salva = rete.catch(() => null); e.waitUntil(salva);
    const r = await Promise.race([salva, new Promise(k => setTimeout(k, 3000, null))]);
    return (r && r.ok) ? r : (await c.match(e.request, { ignoreSearch: true })) || rete;
  })());
});
