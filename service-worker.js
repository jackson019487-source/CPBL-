const CACHE_NAME = 'baseball-strategy-2026-cpbl-cheer-v8';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json?v=7',
  './icons/icon-180.png?v=7',
  './icons/icon-192.png?v=7',
  './icons/icon-512.png?v=7'
];

const MP3_FILES = [
  'Brothers.mp3',
  'Rakuten.mp3',
  'Lions.mp3',
  '氣蓋山河.mp3',
  'Guardians.mp3',
  'Dragons.mp3'
];

// 統一轉成標準化完整 URL 字串，避免相對路徑與中文 encodeURIComponent 比對落差
function getMp3Urls() {
  return MP3_FILES.map((name) => new URL('./music/' + encodeURIComponent(name), self.location).href);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(CORE_ASSETS);

      // 改為逐首循序下載並存入完整 Blob/Response，避免並發過載導致手機端寫入失敗
      const mp3Urls = getMp3Urls();
      for (const fullUrl of mp3Urls) {
        try {
          const res = await fetch(fullUrl, { cache: 'reload' });
          if (res && res.ok) {
            const buf = await res.arrayBuffer();
            const cleanRes = new Response(buf, {
              status: 200,
              statusText: 'OK',
              headers: {
                'Content-Type': 'audio/mpeg',
                'Content-Length': String(buf.byteLength),
                'Accept-Ranges': 'bytes'
              }
            });
            await cache.put(fullUrl, cleanRes);
          }
        } catch (err) {
          console.warn('MP3 precache failed:', fullUrl, err);
        }
      }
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

async function buildRangeResponse(request, cachedResponse) {
  const arrayBuffer = await cachedResponse.arrayBuffer();
  const totalLength = arrayBuffer.byteLength;
  const rangeHeader = request.headers.get('range');

  if (!rangeHeader) {
    return new Response(arrayBuffer, {
      status: 200,
      statusText: 'OK',
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(totalLength),
        'Accept-Ranges': 'bytes'
      }
    });
  }

  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
  if (!match) {
    return new Response(arrayBuffer, {
      status: 200,
      statusText: 'OK',
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(totalLength),
        'Accept-Ranges': 'bytes'
      }
    });
  }

  const start = Math.min(Number(match[1]), totalLength - 1);
  const end = match[2] ? Math.min(Number(match[2]), totalLength - 1) : totalLength - 1;
  const sliced = arrayBuffer.slice(start, end + 1);

  return new Response(sliced, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': 'audio/mpeg',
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

  // 音檔請求：一律使用不含 Range header 的標準 URL 字串查詢快取
  if (url.pathname.toLowerCase().endsWith('.mp3')) {
    const normalizedUrl = url.origin + url.pathname;
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(normalizedUrl);
        if (cached) {
          return buildRangeResponse(request, cached.clone());
        }
        try {
          const netRes = await fetch(normalizedUrl);
          if (netRes && netRes.ok) {
            const buf = await netRes.arrayBuffer();
            const storeRes = new Response(buf, {
              status: 200,
              headers: {
                'Content-Type': 'audio/mpeg',
                'Content-Length': String(buf.byteLength),
                'Accept-Ranges': 'bytes'
              }
            });
            await cache.put(normalizedUrl, storeRes.clone());
            return buildRangeResponse(request, storeRes);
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
