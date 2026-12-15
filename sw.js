/* Guarda o app no aparelho para abrir mesmo sem sinal na lavoura.
   Arquivos do app: tenta a internet primeiro (pega a versão nova) e usa a cópia guardada se estiver sem sinal.
   Bibliotecas externas (Firebase, Excel, PDF, fontes): usa a cópia guardada. Os dados ficam no cache do próprio Firestore. */
const CACHE = "diario-v165";
const MAPA = "diario-mapa"; // imagens de satélite já vistas (ficam entre versões, para abrir o mapa sem sinal)
const APP = ["./", "index.html", "ponte.js", "ponte.css", "layout.css", "layout.js", "lixeira.js","lote-notas.js","lote-notas.css","relnotas.js","relnotas.css","graos-nota.js","graos-nota.css", "anexos.js", "anexos.css", "anexo-nota.js", "colar.js", "colar.css", "historico-precos.js", "historico-precos.css", "linhas.js", "form-botao.js", "linhas.css", "compartilhar.js", "regulagens.js", "regulagens.css", "ligacoes.js", "ligacoes.css", "limpar.js", "limpar.css", "saida.js", "zoom.js", "zoom.css", "colheita-estoque.js", "compartilhar.css", "financeiro.js", "financeiro.css", "danfe.js", "danfe.css", "lembretes.js", "lembretes.css", "vinculo.js", "vinculo.css", "mapa.js", "mapa.css", "ciclo.js", "ciclo.css", "corretivo.js", "rotacao.js", "aegro-atv.js", "aegro-atv.css", "inventario.js", "inventario.css", "resultado-lavoura.js", "resultado-lavoura.css", "contrato-rel.js","novidades.js","novidades.css","docs.js","docs.css","terras.js","terras.css", "contrato-rel.css", "entrega.js", "entrega.css", "agrofit.js", "versao.js", "config.js", "manifest.webmanifest", "icone-180.png", "icone-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP)).then(() => self.skipWaiting())) });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== MAPA && k !== "diario-agrofit").map(k => caches.delete(k)))).then(() => self.clients.claim())) });
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (/googleapis\.com$/.test(url.hostname) && !/fonts\.googleapis/.test(url.hostname)) return; // Firestore/Auth: não mexer
  if (url.hostname === "api.anthropic.com") return;
  if (url.hostname === "server.arcgisonline.com") {
    e.respondWith(caches.open(MAPA).then(c => c.match(req).then(r => r || fetch(req).then(resp => { if (resp.ok || resp.type === "opaque") c.put(req, resp.clone()); return resp }))));
    return;
  }
  if (url.origin === location.origin) {
    e.respondWith(fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(req, c)) } return r })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
  } else if (/gstatic\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com/.test(url.hostname)) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(resp => { const c = resp.clone(); caches.open(CACHE).then(k => k.put(req, c)); return resp })));
  }
});
