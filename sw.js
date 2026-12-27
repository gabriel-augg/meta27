// Treino 27: guarda uma cópia do app no aparelho para abrir sem internet.
// Com internet, busca sempre a versão mais nova. Não precisa mudar este arquivo ao atualizar o app.
const CACHE = 'treino27-1', FONTS = 'https://fonts.googleapis.com/css2?family=Barlow:wght@400;600;700&family=Barlow+Condensed:wght@700&display=swap';

const saveFonts = async cache => {
  const css = await fetch(FONTS); if (!css.ok) return; const text = await css.clone().text(); await cache.put(FONTS, css);
  const urls = text.split('/* latin */').slice(1).map(x => x.match(/url\((https:[^)]+)\)/)?.[1]).filter(Boolean);
  await Promise.allSettled(urls.map(u => cache.add(u)));
};

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.add(new Request('./', { cache: 'reload' }));
  await Promise.allSettled([cache.add('icone.png'), saveFonts(cache)]);
  self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('treino27-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

// App: tenta a internet; se falhar ou demorar mais de 3 segundos, abre a cópia guardada
const page = async e => {
  const cache = await caches.open(CACHE), saved = await cache.match('./');
  const net = fetch(e.request.url, { cache: 'no-cache' }).then(async r => { if (r.ok) await cache.put('./', r.clone()); return r; });
  e.waitUntil(net.catch(() => {}));
  if (!saved) return net;
  const slow = new Promise(f => setTimeout(f, 3000, saved.clone()));
  return Promise.race([net.then(r => r.ok ? r : saved, () => saved), slow]);
};
// Ícone e letras: usa a cópia guardada; se não houver, busca e guarda
const file = async req => {
  const cache = await caches.open(CACHE), saved = await cache.match(req.url); if (saved) return saved;
  const r = await fetch(req); if (r.ok || r.type === 'opaque') cache.put(req.url, r.clone()); return r;
};

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), root = new URL('./', self.location).pathname;
  if (e.request.mode === 'navigate') { if (u.origin === self.location.origin && (u.pathname === root || u.pathname === root + 'index.html')) e.respondWith(page(e)); }
  else if (u.href === new URL('icone.png', self.location).href || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(file(e.request));
  // o resto (login e sincronização) passa direto, sem guardar nada
});
