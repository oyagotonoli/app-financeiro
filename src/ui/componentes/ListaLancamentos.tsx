import { useMemo } from 'react'
import { mapaDeCategorias } from '../../domain/categorias'
import { formatarDataCurta } from '../../domain/datas'
import { formatarReais } from '../../domain/dinheiro'
import { estaAtrasado } from '../../domain/rosquinhas'
import type { Categoria, Lancamento, UUID } from '../../domain/tipos'
import { corDaCategoria, nomeDaCategoria, nomeDoMes } from '../apresentacao'

interface Props {
  lancamentos: Lancamento[]
  categorias: Categoria[]
  hoje: string
  onAbrir: (id: UUID) => void
}

/** Quadro com rolagem interna (4.1, item 3). */
export function ListaLancamentos({ lancamentos, categorias, hoje, onAbrir }: Props) {
  const mapa = useMemo(() => mapaDeCategorias(categorias), [categorias])

  if (lancamentos.length === 0) {
    return <p className="lista-vazia suave">Nenhum lançamento neste ciclo.</p>
  }

  return (
    <ul className="lista">
      {lancamentos.map((l) => {
        const categoria = l.pagamentoDeFatura
          ? `Fatura de ${nomeDoMes(l.pagamentoDeFatura.competencia)}`
          : nomeDaCategoria(l.categoriaId, mapa)
        const atrasado = estaAtrasado(l, hoje)
        return (
          <li key={l.id}>
            <button className="linha" onClick={() => onAbrir(l.id)}>
              <span className="bolinha" style={{ background: corDaCategoria(l.categoriaId, mapa) }} />
              <span className="linha-meio">
                <span className="linha-descricao">{l.descricao}</span>
                <span className="linha-detalhe suave">
                  {formatarDataCurta(l.data)} · {categoria} · {l.meio === 'conta' ? 'Conta' : 'Cartão'}
                </span>
              </span>
              <span className="linha-direita">
                <span className={l.tipo === 'credito' ? 'valor credito' : 'valor'}>
                  {l.tipo === 'credito' ? '+' : '−'}
                  {formatarReais(l.valor).replace('R$ ', '')}
                </span>
                {l.status === 'previsto' && (
                  <span className={atrasado ? 'etiqueta atrasado' : 'etiqueta'}>
                    {atrasado ? 'Atrasado' : 'Previsto'}
                  </span>
                )}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
