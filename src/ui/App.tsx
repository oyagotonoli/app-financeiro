import { useSincronizacao, versaoLocal } from './sincronizacao'
import { useState } from 'react'
import type { UUID } from '../domain/tipos'
import { useDados, useServicos } from './contexto'
import { TelaAjustes } from './telas/TelaAjustes'
import { TelaInicio } from './telas/TelaInicio'
import { TelaLancamento } from './telas/TelaLancamento'

/**
 * Navegação simples por estado: qual tela está aberta. Um app de 4 telas não
 * precisa de biblioteca de rotas (como React Router); se crescer, dá para trocar.
 */
type Tela = { nome: 'inicio' } | { nome: 'lancamento'; id: UUID | null } | { nome: 'ajustes' }

export function App() {
  const servicos = useServicos()
  const { dados, erro } = useDados()
  const [aba, ir] = useState(0)
  const [tela, setTela] = useState<Tela>({ nome: 'inicio' })
  const hoje = servicos.ambiente.hoje()

  useSincronizacao(tela.nome === 'inicio', !!dados)
  if (erro) return <main className="pagina erro-geral">Erro ao abrir os dados: {erro}</main>
  if (!dados) return <main className="pagina carregando">Carregando…</main>

  if (tela.nome === 'lancamento') {
    return (
      <TelaLancamento
        key={tela.id ?? 'novo'}
        dados={dados}
        hoje={hoje}
        id={tela.id}
        onFechar={() => setTela({ nome: 'inicio' })}
      />
    )
  }

  if (tela.nome === 'ajustes') {
    return <TelaAjustes key={versaoLocal()} dados={dados} hoje={hoje} onFechar={() => setTela({ nome: 'inicio' })} />
  }

  return (
    <TelaInicio
      aba={aba}
      ir={ir}
      dados={dados}
      hoje={hoje}
      onNovo={() => setTela({ nome: 'lancamento', id: null })}
      onAbrir={(id) => setTela({ nome: 'lancamento', id })}
      onAjustes={() => setTela({ nome: 'ajustes' })}
    />
  )
}
