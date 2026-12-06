/**
 * Service worker: um "porteiro" que o navegador instala junto com o app e que
 * fica entre o app e a internet. É ele que faz o app abrir SEM internet.
 *
 * Como funciona:
 * 1. Na instalação, baixa e guarda (no "cache") todos os arquivos do app.
 * 2. Quando o app pede um arquivo, entrega a cópia guardada — mesmo offline.
 * 3. Quando sai uma versão nova, o navegador percebe que este arquivo mudou,
 *    instala a nova versão em segundo plano e ela fica "esperando". O app
 *    mostra "Nova versão disponível"; ao tocar, a nova assume e a tela recarrega.
 *
 * Os dados (lançamentos etc.) NÃO passam por aqui: ficam no IndexedDB.
 *
 * As duas constantes abaixo são preenchidas no build (pwa/plugin.ts).
 */
const VERSAO = '__VERSAO__'
const ARQUIVOS = __ARQUIVOS__

const CACHE = `financeiro-${VERSAO}`
// ignoreVary: alguns servidores marcam os arquivos com 'Vary: Origin', e o cache
// passaria a exigir pedidos idênticos nesse detalhe. Aqui todos os arquivos são
// do próprio site e não mudam conforme quem pede, então é seguro ignorar.
const BUSCA = { cacheName: CACHE, ignoreVary: true }

self.addEventListener('install', (evento) => {
  // cache: 'reload' = buscar na rede de verdade, ignorando o cache HTTP do navegador.
  evento.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ARQUIVOS.map((url) => new Request(url, { cache: 'reload' })))),
  )
})

self.addEventListener('activate', (evento) => {
  // Apaga as cópias das versões antigas e passa a cuidar das telas já abertas.
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('financeiro-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})

// O app pede para a versão nova assumir (quando o usuário toca em "Atualizar").
self.addEventListener('message', (evento) => {
  if (evento.data === 'atualizar-agora') self.skipWaiting()
})

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request
  if (pedido.method !== 'GET' || new URL(pedido.url).origin !== self.location.origin) return

  // Abrir o app (qualquer endereço da página): sempre a página principal guardada.
  if (pedido.mode === 'navigate') {
    evento.respondWith(caches.match('./', BUSCA).then((r) => r ?? fetch(pedido)))
    return
  }

  // Demais arquivos: a cópia guardada; se não houver, busca na rede.
  evento.respondWith(caches.match(pedido, BUSCA).then((r) => r ?? fetch(pedido)))
})
