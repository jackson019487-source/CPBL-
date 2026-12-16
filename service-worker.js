
const CACHE_NAME = "baseball-strategy-offline-v6";

const APP_SHELL = [
  "./",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-180.png",

  "./music/Brothers.mp3",
  "./music/Dragons.mp3",
  "./music/Guardians.mp3",
  "./music/Lions.mp3",
  "./music/Rakuten.mp3",
  "./music/氣蓋山河.mp3"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        // 必要檔案
        await cache.add("./index.html");

        // 確保 APP_SHELL 所有檔案都成功快取
        await Promise.all(
          APP_SHELL.map((url) => cache.add(url))
        );
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {

    // 處理 Safari 的 MP3 分段讀取
    const range = request.headers.get("Range");

    if (range) {
      const cached = await caches.match(
        new Request(url.href)
      );

      if (cached) {
        const blob = await cached.blob();
        const size = blob.size;

        const match = range.match(/bytes=(\d*)-(\d*)/);

        if (match) {
          let start = Number(match[1] || 0);
          let end = match[2] ? Number(match[2]) : size - 1;

          if (match[1] === "") {
            const suffix = Number(match[2]);
            start = Math.max(0, size - suffix);
            end = size - 1;
          }

          if (start >= size || start > end) {
            return new Response(null, {
              status: 416,
              headers: {
                "Content-Range": `bytes */${size}`
              }
            });
          }

          end = Math.min(end, size - 1);

          const partial = blob.slice(start, end + 1);

          return new Response(partial, {
            status: 206,
            headers: {
              "Content-Type": cached.headers.get("Content-Type") || "audio/mpeg",
              "Content-Length": String(end - start + 1),
              "Content-Range": `bytes ${start}-${end}/${size}`,
              "Accept-Ranges": "bytes"
            }
          });
        }
      }

      return fetch(request);
    }

    const cached = await caches.match(request);

    if (cached) return cached;

    try {
      const response = await fetch(request);

      if (response && response.ok) {
        const copy = response.clone();

        caches.open(CACHE_NAME)
          .then((cache) => cache.put(request, copy));
      }

      return response;

    } catch (error) {
      if (request.mode === "navigate") {
        return caches.match("./index.html");
      }

      return new Response("", {
        status: 503,
        statusText: "Offline"
      });
    }

  })());
});

