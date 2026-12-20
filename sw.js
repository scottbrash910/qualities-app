/* Offline shell. Bump VERSION on every deploy so phones pick up the new app. */
const VERSION = 'qualities-v15';
const SHELL = ['./', 'index.html', 'css/app.css', 'config.js', 'js/i18n.js', 'js/icons.js', 'js/data.js', 'js/content.js', 'js/surahs.js', 'js/quran.js', 'js/api.js', 'js/live.js', 'js/app.js', 'js/panels.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/gpis-logo.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) e.respondWith(fetch(e.request.mode === 'navigate' ? e.request : new Request(e.request, { cache: 'no-cache' })).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
  else if (u.hostname.endsWith('everyayah.com')) e.respondWith(caches.open('husary').then(c => c.match(e.request).then(m => m || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
});

self.addEventListener('notificationclick', e => { e.notification.close(); const url = e.notification.data?.url || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs.find(x => 'focus' in x); if (c) { c.navigate(url).catch(() => {}); return c.focus(); } return self.clients.openWindow(url); })); });
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch { d = { title: 'Qualities', body: e.data?.text() || '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Qualities', { body: d.body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: d.url || './' }, tag: d.tag || undefined, renotify: !!d.tag, dir: 'rtl', lang: 'ar' })); });
