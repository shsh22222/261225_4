// オフライン用キャッシュ。版ごとに全ファイルをまとめて保存し、新旧のファイルが混ざらないようにする
// VER は中身から決まる。ファイルを変えたら npm run stamp で更新する(忘れると npm test が知らせる)
const VER = 'kattobase-752e034afc';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/main.js', 'js/campus.js', 'js/match.js', 'js/derby.js', 'js/challenge.js', 'js/audio.js',
  'js/core/util.js', 'js/core/data.js', 'js/core/physics.js', 'js/core/play.js', 'js/core/game.js', 'js/core/season.js', 'js/core/career.js',
  'js/core/campus.js', 'js/core/story.js', 'js/core/story/main.txt.js', 'js/core/story/love1.txt.js', 'js/core/story/love2.txt.js', 'js/core/story/daily.txt.js', 'js/core/story/phone.txt.js',
  'js/render/figure.js', 'js/render/stadium.js', 'js/render/view.js', 'js/render/portrait.js', 'js/render/backdrop.js', 'js/vendor/three.module.min.js'];

self.addEventListener('install', e => { e.waitUntil(caches.open(VER).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^kattobase-(?!font)/.test(k) && k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (font) e.respondWith(caches.open('kattobase-font').then(c => c.match(e.request).then(h => h || fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }))));
  else if (u.origin === location.origin) e.respondWith(caches.open(VER).then(c => c.match(e.request, { ignoreSearch: true })).then(h => h || fetch(e.request)));
});
