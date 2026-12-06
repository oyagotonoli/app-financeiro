/**
 * Subcategorias (L3): uma categoria com `categoriaPaiId` é subcategoria.
 * Gráficos agrupam pela categoria principal e usam a cor dela.
 */
import type { Categoria, UUID } from './tipos'

/** Sobe pela "árvore" até a categoria que não tem pai. */
export function categoriaPrincipal(categoriaId: UUID | null, categorias: Map<UUID, Categoria>): UUID | null {
  let atual = categoriaId
  const visitadas = new Set<UUID>()
  while (atual !== null) {
    const cat = categorias.get(atual)
    if (!cat || cat.categoriaPaiId === null) return atual
    // Proteção contra dados corrompidos (A é pai de B, que é pai de A).
    if (visitadas.has(atual)) throw new Error(`Ciclo de categorias em ${atual}`)
    visitadas.add(atual)
    atual = cat.categoriaPaiId
  }
  return null
}

export function mapaDeCategorias(categorias: Categoria[]): Map<UUID, Categoria> {
  return new Map(categorias.map((c) => [c.id, c]))
}
