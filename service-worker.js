const CACHE_NAME = 'baseball-strategy-2026-cpbl-cheer-v7';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json?v=7',
  './icons/icon-180.png?v=7',
  './icons/icon-192.png?v=7',
  './icons/icon-512.png?v=7'
];

const MP3_ASSETS = [
  './music/Brothers.mp3',
  './music/Rakuten.mp3',
  './music/Lions.mp3',
  './music/' + encodeURIComponent('氣蓋山河.mp3'),
  './music/Guardians.mp3',
  './music/Dragons.mp3'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(CORE_ASSETS);
      await Promise.all(
        MP3_ASSETS.map(async (url) => {
          try {
            const req = new Request(url, { cache: 'reload' });
            const res = await fetch(req);
            if (res && res.ok) {
              await cache.put(url, res);
            }
          } catch (err) {
            console.warn('MP3 precache skipped:', url, err);
          }
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      )
    )
  );
  self.clients.claim();
});

async function handleRangeRequest(request, cachedResponse) {
  const rangeHeader = request.headers.get('range');
  if (!rangeHeader) {
    return cachedResponse;
  }

  const arrayBuffer = await cachedResponse.arrayBuffer();
  const totalLength = arrayBuffer.byteLength;
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);

  if (!match) {
    return new Response(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': cachedResponse.headers.get('Content-Type') || 'audio/mpeg',
        'Content-Length': String(totalLength),
        'Accept-Ranges': 'bytes'
      }
    });
  }

  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), totalLength - 1) : totalLength - 1;
  const sliced = arrayBuffer.slice(start, end + 1);

  return new Response(sliced, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': cachedResponse.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${start}-${end}/${totalLength}`,
      'Content-Length': String(sliced.byteLength),
      'Accept-Ranges': 'bytes'
    }
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith('.mp3')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request, { ignoreSearch: true }) ||
                       await cache.match(url.pathname);
        if (cached) {
          return handleRangeRequest(request, cached.clone());
        }
        try {
          const netRes = await fetch(request);
          if (netRes && netRes.status === 200) {
            cache.put(url.pathname, netRes.clone());
          }
          return netRes;
        } catch (err) {
          return new Response('', { status: 503, statusText: 'Offline Audio Unavailable' });
        }
      })()
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((netRes) => {
        if (netRes && netRes.status === 200) {
          const copy = netRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return netRes;
      });
    })
  );
});
