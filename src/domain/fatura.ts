/**
 * Faturas do cartão (3.1 e 3.2).
 *
 * Uma fatura não é guardada no banco: ela é CALCULADA a partir das compras no
 * cartão. Isso garante que o total nunca fica desatualizado — se uma compra for
 * editada, excluída ou mudar de data, a fatura muda junto.
 *
 * A fatura é identificada pelo cartão + mês do vencimento ("competência"):
 * a fatura "2026-12" é a que vence em dezembro.
 *
 * Ela está "paga" quando existe um débito realizado na conta que aponta para
 * ela (campo `pagamentoDeFatura` do lançamento).
 */
import { mesDe, partes, dataNoMes, type DataISO } from './datas'
import type { Centavos } from './dinheiro'
import type { Cartao, Lancamento, RefFatura, UUID } from './tipos'

export interface DiasCartao {
  diaFechamento: number
  diaVencimento: number
}

export interface DatasFatura {
  /** Mês do vencimento, ex.: "2026-12". */
  competencia: string
  /** Último dia de compras que entram nesta fatura. */
  fechamento: DataISO
  vencimento: DataISO
}

/**
 * Datas da fatura que fecha no mês informado. Se o vencimento é um dia "depois"
 * do fechamento (fecha 24, vence 25), vence no mesmo mês; se não (fecha 24,
 * vence 10), vence no mês seguinte.
 */
function faturaQueFechaNoMes(ano: number, mes: number, dias: DiasCartao): DatasFatura {
  const fechamento = dataNoMes(ano, mes, dias.diaFechamento)
  const mesVencimento = dias.diaVencimento > dias.diaFechamento ? mes : mes + 1
  const vencimento = dataNoMes(ano, mesVencimento, dias.diaVencimento)
  return { competencia: mesDe(vencimento), fechamento, vencimento }
}

/** Em qual fatura cai uma compra feita no cartão nesta data. */
export function faturaDaCompra(dataCompra: DataISO, dias: DiasCartao): DatasFatura {
  const p = partes(dataCompra)
  const desteMes = faturaQueFechaNoMes(p.ano, p.mes, dias)
  return dataCompra <= desteMes.fechamento ? desteMes : faturaQueFechaNoMes(p.ano, p.mes + 1, dias)
}

export function chaveFatura(ref: RefFatura): string {
  return `${ref.cartaoId}|${ref.competencia}`
}

export interface ResumoFatura extends DatasFatura {
  cartaoId: UUID
  /** Compras (débitos) menos estornos (créditos), realizados e previstos. */
  total: Centavos
  lancamentos: Lancamento[]
  /** Débito realizado na conta que pagou esta fatura, se houver. */
  pagamento: Lancamento | null
}

/**
 * Agrupa as compras no cartão em faturas e indica quais já foram pagas.
 * Considera lançamentos realizados E previstos (parcelas futuras, assinaturas…).
 */
export function resumirFaturas(lancamentos: Lancamento[], cartoes: Cartao[]): ResumoFatura[] {
  const cartaoPorId = new Map(cartoes.map((c) => [c.id, c]))
  const faturas = new Map<string, ResumoFatura>()

  for (const l of lancamentos) {
    if (l.meio !== 'cartao') continue
    const cartao = cartaoPorId.get(l.cartaoId)
    if (!cartao) throw new Error(`Cartão não encontrado: ${l.cartaoId}`)

    const datas = faturaDaCompra(l.data, cartao)
    const chave = chaveFatura({ cartaoId: cartao.id, competencia: datas.competencia })
    let fatura = faturas.get(chave)
    if (!fatura) {
      fatura = { ...datas, cartaoId: cartao.id, total: 0, lancamentos: [], pagamento: null }
      faturas.set(chave, fatura)
    }
    fatura.lancamentos.push(l)
    fatura.total += l.tipo === 'debito' ? l.valor : -l.valor
  }

  for (const l of lancamentos) {
    if (l.meio !== 'conta' || l.status !== 'realizado' || !l.pagamentoDeFatura) continue
    const fatura = faturas.get(chaveFatura(l.pagamentoDeFatura))
    if (fatura) fatura.pagamento = l
  }

  return [...faturas.values()].sort((a, b) => a.vencimento.localeCompare(b.vencimento))
}

export type StatusFatura = 'aberta' | 'fechada' | 'paga'

export function statusFatura(fatura: ResumoFatura, hoje: DataISO): StatusFatura {
  if (fatura.pagamento) return 'paga'
  return hoje <= fatura.fechamento ? 'aberta' : 'fechada'
}

/** Faturas já fechadas, com valor e ainda não pagas: as que pedem o botão "Pagar". */
export function faturasParaPagar(lancamentos: Lancamento[], cartoes: Cartao[], hoje: DataISO): ResumoFatura[] {
  return resumirFaturas(lancamentos, cartoes).filter((f) => statusFatura(f, hoje) === 'fechada' && f.total > 0)
}

/**
 * O pagamento da fatura é um débito REALIZADO na conta de pagamento do cartão,
 * sem categoria e ligado à fatura (3.2) — para o gasto não contar duas vezes.
 * O valor pode diferir do total do app (ex.: compras de terceiros, P1).
 */
export function criarPagamentoDeFatura(
  p: { cartao: Cartao; competencia: string; valor: Centavos; data: DataISO; descricao: string },
  c: { id: UUID; agora: string },
): Lancamento {
  if (!Number.isInteger(p.valor) || p.valor <= 0) throw new Error('Informe um valor maior que zero.')
  partes(p.data)
  return {
    id: c.id,
    criadoEm: c.agora,
    atualizadoEm: c.agora,
    meio: 'conta',
    contaId: p.cartao.contaPagamentoId,
    data: p.data,
    descricao: p.descricao,
    valor: p.valor,
    tipo: 'debito',
    categoriaId: null,
    status: 'realizado',
    observacao: null,
    recorrenciaId: null,
    numeroOcorrencia: null,
    pagamentoDeFatura: { cartaoId: p.cartao.id, competencia: p.competencia },
    repetidoDeId: null,
  }
}
