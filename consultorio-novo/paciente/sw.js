// Guarda só a "casca" do app para abrir rápido. Dados do paciente nunca entram aqui.
const VERSAO = 'casca-2';
const CASCA = ['./', 'index.html', 'app.css', 'app.js', 'nuvem.js', 'perguntas.js', 'config.js', 'logo.svg', 'fonte.woff2', 'manifest.webmanifest', 'icone-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(CASCA)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('casca-') && k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
// Primeiro a internet (versão nova sempre ganha); sem internet, usa a cópia.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), base = new URL('./', self.location).pathname;
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(base)) return;
  const nome = u.pathname.slice(base.length);
  if (nome && !CASCA.includes(nome)) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(VERSAO).then((k) => k.put(e.request, c))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || Response.error())));
});
