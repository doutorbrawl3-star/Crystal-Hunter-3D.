// sw.js — Service Worker do Crystal Hunter 3D.
// Estratégia: cache-first para os arquivos do jogo (app shell), com
// versionamento do cache. Ao publicar uma versão nova, suba o número em
// VERSAO: o worker antigo é descartado e o novo assume, sem misturar
// arquivos de versões diferentes. Navegações sem rede caem no index.html
// em cache. Nada aqui toca no save do jogador (localStorage).
// O cache é "melhor esforço" arquivo a arquivo: a mesma versão do worker
// serve o layout em vários arquivos (index.html + style.css + js/ +
// vendor/) e o layout de arquivo único do GitHub Pages (só index.html +
// manifest + ícones) — o que não existir é ignorado, sem quebrar a
// instalação do worker.
const VERSAO = 114;
const CACHE = "crystal-hunter-v" + VERSAO;

// Arquivos do jogo, sempre relativos à raiz do app (o escopo do worker é
// a pasta onde ele está servido).
const NUCLEO = [
  "./",
  "./index.html",
  "./style.css",
  "./manifest.json",
  "./vendor/three-r128.min.js",
  "./fonts/chakra-petch-500.woff2",
  "./fonts/chakra-petch-600.woff2",
  "./fonts/chakra-petch-700.woff2",
  "./fonts/rubik-400-700.woff2",
  "./js/dados.js",
  "./js/logica.js",
  "./js/save.js",
  "./js/jogo.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-48.png",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        // Melhor esforço: cada arquivo é tentado sozinho; um 404 (ex.:
        // os js/ no layout de arquivo único) não derruba os outros.
        Promise.all(
          NUCLEO.map((url) => cache.add(url).catch(function () {}))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((chaves) =>
        Promise.all(
          chaves
            .filter((chave) => chave !== CACHE)
            .map((chave) => caches.delete(chave))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (evento) => {
  const req = evento.request;
  if (req.method !== "GET") return;
  // Só o que é do nosso domínio entra no cache.
  if (new URL(req.url).origin !== self.location.origin) return;
  evento.respondWith(
    caches.match(req, { ignoreSearch: true }).then((emCache) => {
      if (emCache) return emCache;
      return fetch(req)
        .then((resp) => {
          // Guarda uma cópia do que veio da rede para a próxima vez.
          if (resp && resp.ok) {
            const copia = resp.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copia));
          }
          return resp;
        })
        .catch(() => {
          // Sem rede e sem cache: a navegação abre o jogo em cache.
          if (req.mode === "navigate") return caches.match("./index.html");
          return new Response("", { status: 504 });
        });
    })
  );
});
