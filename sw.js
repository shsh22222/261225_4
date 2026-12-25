// オフライン用キャッシュ。自分のファイルは「通信優先・だめならキャッシュ」、書体は「キャッシュ優先」
const VER = 'kattobase-1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/main.js', 'js/match.js', 'js/derby.js', 'js/audio.js',
  'js/core/util.js', 'js/core/data.js', 'js/core/physics.js', 'js/core/play.js', 'js/core/game.js', 'js/core/season.js', 'js/core/career.js',
  'js/render/figure.js', 'js/render/stadium.js', 'js/render/view.js', 'js/vendor/three.module.min.js'];

self.addEventListener('install', e => { e.waitUntil(caches.open(VER).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kattobase-') && k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (u.origin !== location.origin && !font) return;
  const put = r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); e.waitUntil(caches.open(VER).then(k => k.put(e.request, c))); } return r; };
  if (font) e.respondWith(caches.match(e.request).then(h => h || fetch(e.request).then(put)));
  else e.respondWith(fetch(e.request).then(put).catch(() => caches.match(e.request, { ignoreSearch: true }).then(h => h || caches.match('index.html'))));
});
