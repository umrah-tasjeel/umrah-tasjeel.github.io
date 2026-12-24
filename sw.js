// يعرض إشعار التسجيل الجديد واللوحة مغلقة. لا يحمل الإشعار أي اسم أو رقم
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => e.waitUntil((async () => {
  // إشعار واحد يعدّ التسجيلات بدل أن تتراكم
  const old = await self.registration.getNotifications({ tag: 'new' });
  const n = (old[0]?.data?.n || 0) + 1;
  await self.registration.showNotification('سجل المعتمرين', {
    body: n === 1 ? 'وصلك تسجيل جديد' : n === 2 ? 'وصلك تسجيلان جديدان' : `وصلتك ${n} تسجيلات جديدة`,
    tag: 'new', renotify: true, data: { n }, icon: 'icon-192.png', lang: 'ar', dir: 'rtl'
  });
  (await self.clients.matchAll({ type: 'window' })).forEach(c => c.postMessage('new'));
})()));

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window' })).find(c => c.url.includes('admin.html'));
    return open ? open.focus() : self.clients.openWindow('admin.html');
  })());
});
