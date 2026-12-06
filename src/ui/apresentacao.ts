/**
 * Ajudantes de exibição: transformam dados do domínio em textos e cores.
 */
import { categoriaPrincipal } from '../domain/categorias'
import type { Categoria, UUID } from '../domain/tipos'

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

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** "2026-12" → "dez" */
export function nomeDoMes(competencia: string): string {
  return MESES[Number(competencia.slice(5, 7)) - 1] ?? competencia
}
