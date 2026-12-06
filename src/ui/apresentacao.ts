/**
 * Ajudantes de exibição: transformam dados do domínio em textos e cores.
 */
import { categoriaPrincipal } from '../domain/categorias'
import { formatarDataCurta, nomeDoMes } from '../domain/datas'
import { formatarReais } from '../domain/dinheiro'
import type { Fatia } from '../domain/rosquinhas'
import type { Categoria, UUID } from '../domain/tipos'
import type { FatiaVisual } from './componentes/Rosquinha'

export const COR_SEM_CATEGORIA = '#94a3b8'

/** A cor exibida é sempre a da categoria principal (L3). */
export function corDaCategoria(id: UUID | null, mapa: Map<UUID, Categoria>): string {
  const principal = categoriaPrincipal(id, mapa)
  return (principal !== null && mapa.get(principal)?.cor) || COR_SEM_CATEGORIA
}

export function nomeDaCategoria(id: UUID | null, mapa: Map<UUID, Categoria>): string {
  if (id === null) return 'Sem categoria'
  return mapa.get(id)?.nome ?? 'Categoria removida'
}

export { nomeDoMes } from '../domain/datas'

/** Cinza da fatia "Fatura paga" (C2). */
export const COR_FATURA_PAGA = '#94a3b8'

/**
 * Converte as fatias do domínio (números e ids) em fatias para desenhar
 * (rótulo, cor, detalhe). É aqui — e não no domínio — que entram textos e cores.
 */
export function fatiasVisuais(fatias: Fatia[], mapa: Map<UUID, Categoria>, fimDoCiclo: string): FatiaVisual[] {
  return fatias.map((f): FatiaVisual => {
    switch (f.tipo) {
      case 'categoria': {
        const chave = `cat-${f.categoriaId ?? 'nenhuma'}`
        const { fatura, conta } = f.origem
        const detalhe =
          fatura !== 0 && conta !== 0
            ? `fatura ${formatarReais(fatura)} + conta ${formatarReais(conta)}`
            : undefined
        return { chave, rotulo: nomeDaCategoria(f.categoriaId, mapa), detalhe, valor: f.valor, cor: corDaCategoria(f.categoriaId, mapa) }
      }
      case 'fatura-paga':
        return {
          chave: `paga-${f.competencia}`,
          rotulo: `Fatura paga (${nomeDoMes(f.competencia)})`,
          valor: f.valor,
          cor: COR_FATURA_PAGA,
        }
      case 'comprometido':
        return {
          chave: 'comprometido',
          rotulo: `Comprometido até ${formatarDataCurta(fimDoCiclo)}`,
          detalhe: 'débitos previstos e faturas a pagar',
          valor: f.valor,
          cor: '#64748b',
          listrado: true,
        }
    }
  })
}
