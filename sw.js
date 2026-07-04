// HSK 6 — Luyện viết — Service Worker
// Tăng số phiên bản này (v1 -> v2 -> ...) mỗi khi bạn cập nhật nội dung app
// để trình duyệt lấy bản mới thay vì dùng bản đã lưu trong cache.
const CACHE_VERSION = 'v1';
const CACHE_NAME = `hsk6-cache-${CACHE_VERSION}`;

// Các file "khung" của app — cần có để mở app khi không có mạng.
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

// ---- CÀI ĐẶT: tải trước các file khung vào cache ----
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

// ---- KÍCH HOẠT: dọn cache phiên bản cũ ----
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('hsk6-cache-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// ---- FETCH ----
// - index.html (trang chính): ưu tiên lấy bản mới nhất từ mạng, nếu mất mạng thì dùng bản đã lưu.
// - Các file tĩnh khác (icon, manifest, thư viện ngoài như xlsx.js, font Google...):
//   ưu tiên lấy từ cache trước cho nhanh, không có mới tải từ mạng và lưu lại.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const isNavigation = req.mode === 'navigate' ||
    (req.destination === 'document');

  if (isNavigation) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          // Chỉ cache các response hợp lệ (bỏ qua lỗi, opaque cross-origin quá lớn nếu cần)
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
    })
  );
});
