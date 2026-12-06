/**
 * Liga os serviços ao React.
 *
 * - ProvedorServicos: disponibiliza os serviços para qualquer tela (via
 *   "contexto" do React), sem precisar passar de componente em componente.
 * - useDados: carrega tudo e recarrega sozinho quando o repositório avisa
 *   que algo mudou. As telas nunca pedem "atualiza a lista" manualmente.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Dados, Servicos } from '../services'

const ContextoServicos = createContext<Servicos | null>(null)

export function ProvedorServicos({ servicos, children }: { servicos: Servicos; children: ReactNode }) {
  return <ContextoServicos.Provider value={servicos}>{children}</ContextoServicos.Provider>
}

export function useServicos(): Servicos {
  const s = useContext(ContextoServicos)
  if (!s) throw new Error('useServicos fora do ProvedorServicos')
  return s
}

export function useDados(): { dados: Dados | null; erro: string | null } {
  const servicos = useServicos()
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    const carregar = () =>
      servicos
        .carregar()
        .then((d) => ativo && setDados(d))
        .catch((e: unknown) => ativo && setErro(String(e)))

    servicos
      .inicializar()
      .then(carregar)
      .catch((e: unknown) => ativo && setErro(String(e)))
    const cancelar = servicos.aoMudar(carregar)

    return () => {
      ativo = false
      cancelar()
    }
  }, [servicos])

  return { dados, erro }
}
