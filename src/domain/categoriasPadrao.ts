/**
 * Categorias iniciais (3.6). Criadas uma única vez, no primeiro uso; depois o
 * usuário pode editar à vontade.
 */
export interface ModeloCategoria {
  nome: string
  cor: string | null
  tipo: 'despesa' | 'receita'
  subcategorias: string[]
}

export const CATEGORIAS_PADRAO: ModeloCategoria[] = [
  {
    nome: 'Apartamento',
    cor: '#3b82f6', // azul
    tipo: 'despesa',
    subcategorias: ['Entrada (Trisul)', 'Evolução de obra (Caixa)', 'Parcela intermediária'],
  },
  { nome: 'Compromissos mensais', cor: '#f97316', tipo: 'despesa', subcategorias: ['Adestrador', 'Parcelas'] },
  { nome: 'Essenciais', cor: '#14b8a6', tipo: 'despesa', subcategorias: ['Commute', 'Saúde', 'Assinaturas'] },
  { nome: 'Lazer e compras', cor: '#eab308', tipo: 'despesa', subcategorias: ['Comida e rolês', 'Compras e roupa'] },
  { nome: 'Imprevistos', cor: '#8b5cf6', tipo: 'despesa', subcategorias: [] },
  { nome: 'Receitas', cor: '#22c55e', tipo: 'receita', subcategorias: ['Salário', 'Bônus', 'Outras entradas'] },
]

/** Nome da subcategoria que vira a "categoria do salário" na configuração (D2). */
export const NOME_CATEGORIA_SALARIO = 'Salário'
