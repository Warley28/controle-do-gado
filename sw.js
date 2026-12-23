/* Guarda o aplicativo no aparelho para abrir sem internet.
   Ao mudar qualquer arquivo, aumente a VERSAO. */
const PREFIXO = 'controle-do-gado-';
const VERSAO = PREFIXO + 'v1';
const ARQUIVOS = ['./', 'index.html', 'estilo.css', 'numeros.js', 'regras.js', 'app.js', 'manifest.webmanifest',
  'icones/icone-192.png', 'icones/icone-512.png', 'icones/mascara-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO)
    .then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Só apaga versões antigas deste app: outros apps do mesmo site têm os seus.
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIXO) && k !== VERSAO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(VERSAO).then(async c =>
    (await c.match(e.request, { ignoreSearch: true })) ||
    (e.request.mode === 'navigate' && await c.match('index.html')) ||
    fetch(e.request)));
});
