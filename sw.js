/* エリアピン一覧マップ Service Worker
 * - アプリ本体（index.html など）をキャッシュし、ホーム画面から素早く起動できるようにする
 * - index.html は「ネットワーク優先」なので、公開ファイルを更新すれば次回起動時に反映される
 * - Google Maps の通信（googleapis.com / gstatic.com）はキャッシュしない（利用規約・課金の都合）
 * 更新時は CACHE のバージョンを上げてください。
 */
const CACHE = 'areapins-v1';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './sample-pins.json',
];
const CDN_HOSTS = ['unpkg.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('areapins-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // ページ本体：ネットワーク優先（オフライン時はキャッシュ）
  if (req.mode === 'navigate' && url.origin === location.origin) {
    e.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return res; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // 同じオリジンの静的ファイルと CDN のライブラリ：キャッシュを返しつつ裏で更新
  if (url.origin === location.origin || CDN_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.open(CACHE).then(async cache => {
        const cached = await cache.match(req);
        const network = fetch(req)
          .then(res => { if (res.ok) cache.put(req, res.clone()); return res; })
          .catch(() => cached);
        return cached || network;
      })
    );
  }
  // それ以外（Google Maps など）は何もしない＝通常どおりネットワークへ
});
