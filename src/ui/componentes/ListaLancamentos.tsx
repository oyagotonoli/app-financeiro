import { useMemo } from 'react'
import { mapaDeCategorias } from '../../domain/categorias'
import { formatarDataCurta } from '../../domain/datas'
import { formatarReais } from '../../domain/dinheiro'
import { estaAtrasado } from '../../domain/rosquinhas'
import { rotuloParcela } from '../../domain/recorrencia'
import type { Categoria, Lancamento, Recorrencia, UUID } from '../../domain/tipos'
import { corDaCategoria, nomeDaCategoria, nomeDoMes } from '../apresentacao'

interface Props {
  lancamentos: Lancamento[]
  categorias: Categoria[]
  recorrencias: Recorrencia[]
  hoje: string
  onAbrir: (id: UUID) => void
}

/** Quadro com rolagem interna (4.1, item 3). */
export function ListaLancamentos({ lancamentos, categorias, recorrencias, hoje, onAbrir }: Props) {
  const mapa = useMemo(() => mapaDeCategorias(categorias), [categorias])
  const series = useMemo(() => new Map(recorrencias.map((r) => [r.id, r])), [recorrencias])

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
        const serie = l.recorrenciaId ? series.get(l.recorrenciaId) : undefined
        // "3/10" nas parcelas; "↻" nas recorrências mensais.
        const marca = serie ? (rotuloParcela(l, serie) ?? '↻') : null
        return (
          <li key={l.id}>
            <button className="linha" onClick={() => onAbrir(l.id)}>
              <span className="bolinha" style={{ background: corDaCategoria(l.categoriaId, mapa) }} />
              <span className="linha-meio">
                <span className="linha-descricao">
                  {l.descricao}
                  {marca && <span className="marca-serie"> {marca}</span>}
                </span>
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
