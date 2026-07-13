// Service worker de "Cultiva tu Hogar"
// Hace 2 cosas: 1) cachea la app para que abra offline, 2) muestra
// notificaciones locales cuando la app o el sistema se lo piden.

const CACHE_NAME = 'cultiva-tu-hogar-v1';
const APP_SHELL = ['./ordena-casa.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(()=>{})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return cached || fetch(event.request).then((res) => {
        const resClone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, resClone));
        return res;
      }).catch(() => cached);
    })
  );
});

// La app llama a esto (postMessage) para pedirle al SW que muestre
// una notificación local, incluso si la pestaña está en segundo plano.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, body, tag } = event.data;
    self.registration.showNotification(title || 'Cultiva tu Hogar', {
      body: body || 'Tienes tareas pendientes hoy 🌱',
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: tag || 'cultiva-recordatorio',
      renotify: true,
    });
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./ordena-casa.html');
    })
  );
});

// Intento best-effort de sincronización periódica en segundo plano.
// Solo funciona en Chrome/Android cuando la app está instalada y el
// usuario la usa con frecuencia; no está garantizado por el estándar.
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'cultiva-recordatorio') {
    event.waitUntil(
      self.registration.showNotification('🌱 Cultiva tu Hogar', {
        body: 'Un ratito de orden hoy también cuenta. Revisa tus misiones.',
        icon: './icon-192.png',
        tag: 'cultiva-recordatorio',
      })
    );
  }
});
