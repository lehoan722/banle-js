// SMART CONNECTION V1.0: chỉ cache ảnh icon tĩnh, không cache API/Auth/HTML/JS.
const CACHE_NAME = 'hoantuyet-icons-v4';
const ICONS = new Set(['/favicon.ico','/icons/icon-192.png','/icons/icon-512.png']);
self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await caches.delete('banle-offline-v3');
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin ||
      url.search || req.mode === 'navigate' || !ICONS.has(url.pathname)) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(req);
      if (response.ok) {
        try { await (await caches.open(CACHE_NAME)).put(req,response.clone()); } catch (_) {}
      }
      return response;
    } catch (error) {
      const cached = await caches.match(req,{cacheName:CACHE_NAME});
      if (cached) return cached;
      throw error;
    }
  })());
});
// Giữ nguyên xử lý push và notificationclick hiện có.
self.addEventListener('push', event => {
  let item = {};
  try { item = event.data ? event.data.json() : {}; }
  catch (_) { item = {body: event.data ? event.data.text() : ''}; }
  const path = typeof item.url === 'string' && item.url.startsWith('/') && !item.url.startsWith('//')
    ? item.url : '/chamcong_v3_cs1.html';
  event.waitUntil(self.registration.showNotification(item.title || 'HOÀN TUYẾT', {
    body: item.body || 'Bạn có thông báo mới',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: item.event_key || undefined,
    data: {url: path}
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const raw = event.notification.data;
  const relative = typeof raw === 'string' ? raw : (raw && raw.url) || '/';
  const target = new URL(relative, self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(self.clients.matchAll({type:'window', includeUncontrolled:true}).then(async list => {
    const client = list.find(c => { try {return new URL(c.url).pathname === target.pathname;} catch (_) {return false;} });
    if (client) { await client.focus(); if ('navigate' in client) await client.navigate(target.href); return; }
    if (self.clients.openWindow) return self.clients.openWindow(target.href);
  }));
});
