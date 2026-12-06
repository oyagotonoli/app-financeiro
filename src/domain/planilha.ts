/**
 * Conteúdo da planilha de exportação (5.3): uma aba por entidade, legível no
 * Numbers. Aqui só se decide O QUE vai em cada célula; o arquivo .xlsx em si é
 * montado pelo serviço de backup, com uma biblioteca.
 */
import type { DadosBackup } from './backup'
import { categoriaPrincipal, mapaDeCategorias } from './categorias'
import type { DataISO } from './datas'
import type { Centavos } from './dinheiro'
import { faturaDaCompra, resumirFaturas, statusFatura } from './fatura'
import { rotuloParcela } from './recorrencia'

/** Célula neutra: o serviço converte para o formato da biblioteca. */
export type Celula = string | number | boolean | null | { data: DataISO } | { reais: Centavos }

export interface Aba {
  nome: string
  colunas: string[]
  linhas: Celula[][]
}

const sim = (b: boolean) => (b ? 'Sim' : 'Não')
const reais = (c: Centavos | null): Celula => (c === null ? null : { reais: c })
const data = (d: DataISO | null): Celula => (d === null ? null : { data: d })

export function montarAbas(d: DadosBackup, hoje: DataISO): Aba[] {
  const cats = mapaDeCategorias(d.categorias)
  const nomeCat = (id: string | null) => (id ? (cats.get(id)?.nome ?? '') : '')
  const cartoes = new Map(d.cartoes.map((c) => [c.id, c]))
  const series = new Map(d.recorrencias.map((r) => [r.id, r]))
  const TIPO_SERIE = { fixa: 'Fixa', variavel: 'Variável', parcelada: 'Parcelada' } as const

  const lancamentos = [...d.lancamentos].sort((a, b) => a.data.localeCompare(b.data))

  return [
    {
      nome: 'Lançamentos',
      colunas: ['Data', 'Descrição', 'Tipo', 'Valor (R$)', 'Efeito no saldo (R$)', 'Meio', 'Categoria', 'Categoria principal', 'Status', 'Fatura', 'Série', 'Observação', 'ID'],
      linhas: lancamentos.map((l) => {
        const serie = l.recorrenciaId ? series.get(l.recorrenciaId) : undefined
        const cartao = l.meio === 'cartao' ? cartoes.get(l.cartaoId) : undefined
        return [
          data(l.data),
          l.descricao,
          l.tipo === 'debito' ? 'Débito' : 'Crédito',
          reais(l.valor),
          reais(l.tipo === 'debito' ? -l.valor : l.valor),
          l.meio === 'conta' ? 'Conta corrente' : 'Cartão',
          l.pagamentoDeFatura ? `Pagamento da fatura ${l.pagamentoDeFatura.competencia}` : nomeCat(l.categoriaId),
          nomeCat(categoriaPrincipal(l.categoriaId, cats)),
          l.status === 'realizado' ? 'Realizado' : 'Previsto',
          cartao ? faturaDaCompra(l.data, cartao).competencia : '',
          serie ? (rotuloParcela(l, serie) ?? `Mensal (${TIPO_SERIE[serie.tipoRecorrencia].toLowerCase()})`) : '',
          l.observacao ?? '',
          l.id,
        ]
      }),
    },
    {
      nome: 'Faturas',
      colunas: ['Competência', 'Fechamento', 'Vencimento', 'Total no app (R$)', 'Situação', 'Pago (R$)'],
      linhas: resumirFaturas(d.lancamentos, d.cartoes).map((f) => [
        f.competencia,
        data(f.fechamento),
        data(f.vencimento),
        reais(f.total),
        { aberta: 'Aberta', fechada: 'Fechada', paga: 'Paga' }[statusFatura(f, hoje)],
        reais(f.pagamento?.valor ?? null),
      ]),
    },
    {
      nome: 'Recorrências',
      colunas: ['Descrição', 'Tipo', 'Valor (R$)', 'Débito/Crédito', 'Meio', 'Categoria', 'Início', 'Fim', 'Dia', 'Parcelas', 'ID'],
      linhas: d.recorrencias.map((r) => [
        r.descricao,
        TIPO_SERIE[r.tipoRecorrencia],
        reais(r.valor),
        r.tipo === 'debito' ? 'Débito' : 'Crédito',
        r.meio === 'conta' ? 'Conta corrente' : 'Cartão',
        nomeCat(r.categoriaId),
        data(r.dataInicio),
        data(r.dataFim),
        r.dia,
        r.totalParcelas,
        r.id,
      ]),
    },
    {
      nome: 'Categorias',
      colunas: ['Nome', 'Categoria-pai', 'Tipo', 'Cor', 'Arquivada', 'Ordem', 'ID'],
      linhas: d.categorias.map((c) => [
        c.nome,
        nomeCat(c.categoriaPaiId),
        c.tipo === 'despesa' ? 'Despesa' : 'Receita',
        c.cor ?? '(da categoria-pai)',
        sim(c.arquivada),
        c.ordem,
        c.id,
      ]),
    },
    {
      nome: 'Contas e cartões',
      colunas: ['Nome', 'Tipo', 'Fechamento', 'Vencimento', 'ID'],
      linhas: [
        ...d.contas.map((c): Celula[] => [c.nome, 'Conta corrente', null, null, c.id]),
        ...d.cartoes.map((c): Celula[] => [c.nome, 'Cartão de crédito', c.diaFechamento, c.diaVencimento, c.id]),
      ],
    },
    {
      nome: 'Configuração',
      colunas: ['Item', 'Valor'],
      linhas: [
        ['Dia do salário', d.configuracao.diaSalario],
        ['Saldo inicial (R$)', reais(d.configuracao.saldoInicial)],
        ['Início do uso', data(d.configuracao.dataInicio)],
        ['Saldo informado do banco (R$)', reais(d.configuracao.saldoBancoInformado)],
        ['Categoria do salário', nomeCat(d.configuracao.categoriaSalarioId)],
      ],
    },
  ]
}
