/**
 * Regras da tela de Ajustes (4.5): validação dos dias e das categorias.
 */
import type { Categoria, UUID } from './tipos'

/** Dia do mês: inteiro de 1 a 31. Dia 31 em mês curto vira o último dia (L7). */
export function validarDia(dia: number, rotulo: string): string[] {
  return Number.isInteger(dia) && dia >= 1 && dia <= 31 ? [] : [`${rotulo} deve ser um dia entre 1 e 31.`]
}

export interface DadosCategoria {
  nome: string
  /** Só nas principais; subcategorias usam a cor da principal (L3). */
  cor: string | null
  tipo: 'despesa' | 'receita'
  categoriaPaiId: UUID | null
}

const COR_HEX = /^#[0-9a-f]{6}$/i
const normalizar = (s: string) => s.trim().toLocaleLowerCase('pt-BR')

/**
 * Confere nome e cor. Não pode haver duas categorias com o mesmo nome no mesmo
 * nível (duas "Mercado" dentro de Essenciais confundiriam os relatórios).
 */
export function validarCategoria(dados: DadosCategoria, todas: Categoria[], idAtual: UUID | null = null): string[] {
  const erros: string[] = []
  if (!dados.nome.trim()) erros.push('Informe o nome da categoria.')
  const irmas = todas.filter((c) => c.categoriaPaiId === dados.categoriaPaiId && c.id !== idAtual)
  if (irmas.some((c) => normalizar(c.nome) === normalizar(dados.nome)))
    erros.push(`Já existe uma categoria "${dados.nome.trim()}" neste grupo.`)
  if (dados.categoriaPaiId === null && (dados.cor === null || !COR_HEX.test(dados.cor)))
    erros.push('Escolha uma cor para a categoria.')
  if (dados.categoriaPaiId !== null) {
    const pai = todas.find((c) => c.id === dados.categoriaPaiId)
    if (!pai) erros.push('Categoria principal não encontrada.')
    else if (pai.categoriaPaiId !== null) erros.push('Subcategoria só pode ficar dentro de uma categoria principal.')
  }
  return erros
}

/**
 * Posição de uma categoria nova: principais vão para o fim (de 100 em 100);
 * subcategorias entram logo depois da última irmã.
 */
export function ordemDaNova(categoriaPaiId: UUID | null, todas: Categoria[]): number {
  if (categoriaPaiId === null) {
    const maior = Math.max(0, ...todas.filter((c) => c.categoriaPaiId === null).map((c) => c.ordem))
    return (Math.floor(maior / 100) + 1) * 100
  }
  const grupo = todas.filter((c) => c.id === categoriaPaiId || c.categoriaPaiId === categoriaPaiId)
  return Math.max(...grupo.map((c) => c.ordem)) + 1
}
