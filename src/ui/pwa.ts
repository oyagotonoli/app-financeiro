/**
 * Recursos de "app instalado" (PWA): service worker, atualização e
 * armazenamento persistente. Tudo aqui depende do navegador, por isso fica
 * na camada de UI e fora do domínio.
 */
import { useEffect, useState } from 'react'

// ---------------------------------------------------------------------------
// Atualização: o service worker novo fica "esperando" até o usuário aceitar.
// ---------------------------------------------------------------------------

let esperando: ServiceWorker | null = null
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((o) => o())

export function registrarServiceWorker() {
  // Só no app publicado: em desenvolvimento o cache esconderia as mudanças.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  // Quando a versão nova assume, recarrega para usar os arquivos novos.
  let recarregando = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recarregando) return
    recarregando = true
    location.reload()
  })

  void navigator.serviceWorker.register('./sw.js').then((reg) => {
    const marcarSeEsperando = () => {
      // Só é "atualização" se já havia uma versão cuidando da tela.
      if (reg.waiting && navigator.serviceWorker.controller) {
        esperando = reg.waiting
        avisar()
      }
    }
    marcarSeEsperando()
    reg.addEventListener('updatefound', () => {
      reg.installing?.addEventListener('statechange', marcarSeEsperando)
    })
    // No iPhone o app instalado quase nunca "reabre do zero": ele volta do
    // segundo plano. Então procuramos versão nova sempre que ele volta à tela.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void reg.update().catch(() => {})
    })
  })
}

/** Aplica a versão nova (a tela recarrega sozinha em seguida). */
export function atualizarAgora() {
  esperando?.postMessage('atualizar-agora')
}

export function useNovaVersao(): boolean {
  const [tem, setTem] = useState(esperando !== null)
  useEffect(() => {
    const ouvir = () => setTem(esperando !== null)
    ouvintes.add(ouvir)
    return () => void ouvintes.delete(ouvir)
  }, [])
  return tem
}

// ---------------------------------------------------------------------------
// Armazenamento persistente e instalação
// ---------------------------------------------------------------------------

/**
 * Pede ao navegador para NÃO apagar os dados quando faltar espaço (ou, no
 * Safari, após dias sem uso). Retorna null se o navegador não oferece o recurso.
 * O navegador decide sozinho; no iPhone, o app instalado na tela de início
 * costuma receber a permissão.
 */
export async function pedirArmazenamentoPersistente(): Promise<boolean | null> {
  if (!navigator.storage?.persist) return null
  try {
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return null
  }
}

/** Está aberto como app instalado (tela de início), e não numa aba do Safari? */
export function estaInstalado(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return iosStandalone || matchMedia('(display-mode: standalone)').matches
}

export function useArmazenamentoPersistente(): boolean | null | 'verificando' {
  const [estado, setEstado] = useState<boolean | null | 'verificando'>('verificando')
  useEffect(() => {
    let ativo = true
    void pedirArmazenamentoPersistente().then((r) => ativo && setEstado(r))
    return () => void (ativo = false)
  }, [])
  return estado
}
