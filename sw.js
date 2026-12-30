// يعرض اسم من سجّل واللوحة مغلقة. الإشعار يصل فارغاً، ثم يسأل الجهاز خادمنا عن الاسم، فلا يمر الاسم على خدمة الإشعارات
self.window = self; // config.js مكتوب للصفحات
importScripts('config.js');

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// وقت آخر تسجيل عُرض على هذا الجهاز، حتى لا يتكرر ولا يفوت أحد
const store = () => caches.open('umrah-push');
const lastSeen = async () => Number(await (await (await store()).match('last'))?.text()) || 0;

async function fetchNew() {
  const sub = await self.registration.pushManager.getSubscription();
  const res = await fetch(self.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: AbortSignal.timeout(20000),
    body: JSON.stringify({ action: 'pushnew', endpoint: sub.endpoint, since: await lastSeen() }) });
  const out = await res.json();
  if (!out.ok) throw new Error(out.error);
  return out.list;
}

const members = n => n === 2 ? 'فردان' : n <= 10 ? `${n} أفراد` : `${n} فرداً`;

async function showNew() {
  const look = { icon: 'icon-192.png', lang: 'ar', dir: 'rtl', renotify: true };
  let list = [];
  try { list = await fetchNew(); } catch { /* بلا إنترنت كافٍ: نعرض التنبيه العام */ }
  for (const g of list) {
    const family = g.family && g.count > 1;
    await self.registration.showNotification(family ? `عائلة ${g.name.split(' ').pop()} (${members(g.count)})` : g.name,
      { ...look, tag: g.id, body: family ? `سجّلهم ${g.name}، حي ${g.district}` : `سجّل للعمرة، حي ${g.district}` });
  }
  if (list.length) await (await store()).put('last', new Response(String(list[list.length - 1].at)));
  // لا بد من إظهار إشعار لكل تنبيه يصل، إلا إن كان اسمه ظاهراً من التنبيه الذي قبله
  else if (!(await self.registration.getNotifications()).length) {
    await self.registration.showNotification('سجل المعتمرين', { ...look, tag: 'new', body: 'وصلك تسجيل جديد، افتح اللوحة لمعرفة الاسم' });
  }
}

// واحداً بعد واحد، حتى لا يعرض تنبيهان متزامنان الاسم نفسه مرتين
let queue = Promise.resolve();
self.addEventListener('push', e => {
  queue = queue.then(showNew).catch(() => {}).then(async () => {
    (await self.clients.matchAll({ type: 'window' })).forEach(c => c.postMessage('new'));
    // يجلب آخر نسخة من هذا الملف مع كل إشعار، فيتحدث الجهاز من نفسه دون فتح اللوحة
    await self.registration.update().catch(() => {});
  });
  e.waitUntil(queue);
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window' })).find(c => c.url.includes('admin.html'));
    return open ? open.focus() : self.clients.openWindow('admin.html');
  })());
});
