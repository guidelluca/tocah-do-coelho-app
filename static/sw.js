/* Service worker do app da Tocah: só cuida das notificações no celular (não guarda cache de páginas). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: 'República Tocah do Coelho', body: event.data ? event.data.text() : '' };
  }
  const base = self.registration.scope;
  const title = data.title || 'República Tocah do Coelho';
  const options = {
    body: data.body || '',
    icon: base + 'icons/icon-192.png',
    badge: base + 'icons/badge-96.png',
    tag: data.tag || undefined,
    renotify: !!data.tag,
    lang: 'pt-BR',
    data: { url: data.url || base },
  };
  // O iPhone exige que todo push vire uma notificação visível.
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || self.registration.scope;
  event.waitUntil(
    (async () => {
      const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const c of janelas) {
        if (c.url.indexOf(self.registration.scope) === 0) {
          await c.focus();
          c.postMessage({ type: 'tocah:abrir', url });
          return;
        }
      }
      await self.clients.openWindow(url);
    })()
  );
});
