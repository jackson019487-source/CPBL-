const CACHE_NAME = 'baseball-strategy-2026-cheer-v13';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json?v=9',
  './icons/icon-180.png?v=9',
  './icons/icon-192.png?v=9',
  './icons/icon-512.png?v=9'
];

const MP3_FILES = [
  'Brothers.mp3',
  'Rakuten.mp3',
  'Lions.mp3',
  '氣蓋山河.mp3',
  'Guardians.mp3',
  'Dragons.mp3',
  'Taiwan.mp3',
  'Japan.mp3',
  'Korea.mp3',
  'America.mp3',
  'Dominican.mp3',
  'Venezuela.mp3'
];

function getMp3Urls() {
  return MP3_FILES.map((name) => new URL('./music/' + encodeURIComponent(name), self.location).href);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(CORE_ASSETS);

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

      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
          })
        )
      )
      .then(() => self.clients.claim())
  );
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

  if (url.pathname.toLowerCase().endsWith('.mp3')) {
    const normalizedUrl = url.origin + url.pathname;
    event.respondWith(
      (async () => {
        try {
          const cache = await caches.open(CACHE_NAME);
          let cached = await cache.match(normalizedUrl);
          if (!cached) {
            cached = await cache.match(request, { ignoreSearch: true });
          }
          if (!cached) {
            const decodedPath = decodeURIComponent(url.pathname);
            const encodedPath = encodeURI(decodedPath);
            cached = await cache.match(url.origin + encodedPath) || await cache.match(url.origin + decodedPath);
          }
          if (cached) {
            return await buildRangeResponse(request, cached.clone());
          }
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
            try {
              await cache.put(normalizedUrl, storeRes.clone());
            } catch (putErr) {}
            return await buildRangeResponse(request, storeRes);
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
  (async () => {
    try {
      const netRes = await fetch(request, { cache: 'no-store' });

      if (netRes && netRes.status === 200) {
        const copy = netRes.clone();
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, copy);
      }

      return netRes;
    } catch (err) {
      const cached = await caches.match(request, { ignoreSearch: true });

      if (cached) return cached;

      return new Response('Offline page unavailable', {
        status: 503,
        statusText: 'Offline'
      });
    }
   })()
  });
});
