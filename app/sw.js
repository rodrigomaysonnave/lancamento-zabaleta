// Zabaleta Milano sem internet. As visitas moram em /tour/; aqui, /app/final-0N/ é servido do que a página guardou no aparelho.
const GUARDA = 'milano-visitas', CASCA = 'milano-casca', RAIZ = new URL('./', self.location).pathname, TOUR = RAIZ.replace(/app\/$/, 'tour/')
self.addEventListener('install', e => e.waitUntil(caches.open(CASCA).then(c => c.addAll(['./', 'lista.json', 'manifest.json', 'icone.png', 'logo.webp'].map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
// rede primeiro, para receber versão nova; Wi-Fi sem internet não pode prender a tela
async function casca(req) {
  const c = await caches.open(CASCA), rede = fetch(req.url, { cache: 'no-cache' }).then(async r => { if (!r.ok) throw 0; await c.put(req.url.split('?')[0], r.clone()); return r })
  rede.catch(() => {})
  try { return await Promise.race([rede, new Promise((_, n) => setTimeout(n, 4000))]) } catch { return await c.match(req, { ignoreSearch: true }) || rede }
}
async function visita(req, rel) {
  if (rel.endsWith('/')) rel += 'index.html'
  const r = await (await caches.open(GUARDA)).match(RAIZ + rel)
  if (!r) return fetch(TOUR + rel, req.headers.has('range') ? { headers: { range: req.headers.get('range') } } : {})
  // vídeo e som pedem pedaços do arquivo
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || ''); if (!m || !(m[1] || m[2])) return r
  const b = await r.blob(), ini = m[1] ? +m[1] : Math.max(0, b.size - +m[2]), fim = m[1] && m[2] ? Math.min(+m[2], b.size - 1) : b.size - 1
  if (ini > fim) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${b.size}` } })
  return new Response(b.slice(ini, fim + 1), { status: 206, headers: { 'Content-Type': r.headers.get('Content-Type'), 'Content-Range': `bytes ${ini}-${fim}/${b.size}`, 'Content-Length': String(fim - ini + 1), 'Accept-Ranges': 'bytes' } })
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(RAIZ)) return
  if (/^teste(\/|$)/i.test(u.pathname.slice(RAIZ.length))) return // página de teste vai direto na rede: resposta redirecionada daqui trava a navegação
  const rel = decodeURIComponent(u.pathname.slice(RAIZ.length))
  if (/^final-0[1-6]$/.test(rel)) return e.respondWith(Response.redirect(RAIZ + rel + '/' + u.search))
  e.respondWith(/^final-0[1-6]\//.test(rel) ? visita(e.request, rel) : casca(e.request))
})
