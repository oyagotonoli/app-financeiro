import { describe, expect, it } from 'vitest'
import { calcularAgora, calcularProximoSalario, estaAtrasado, type EntradaRosquinhas } from './rosquinhas'
import { cartao, categoria, configuracao, naConta, noCartao, pagamentoFatura } from './testes/fabrica'
import type { Lancamento } from './tipos'

const categorias = [
  categoria({ id: 'apto', ordem: 1 }),
  categoria({ id: 'compromissos', ordem: 2 }),
  categoria({ id: 'parcelas', categoriaPaiId: 'compromissos' }),
  categoria({ id: 'essenciais', ordem: 3 }),
  categoria({ id: 'commute', categoriaPaiId: 'essenciais' }),
  categoria({ id: 'assinaturas', categoriaPaiId: 'essenciais' }),
  categoria({ id: 'receitas', tipo: 'receita', ordem: 6 }),
  categoria({ id: 'salario', tipo: 'receita', categoriaPaiId: 'receitas' }),
]

function entrada(hoje: string, lancamentos: Lancamento[], config = {}): EntradaRosquinhas {
  return {
    hoje,
    config: configuracao({ saldoInicial: 100000, dataInicio: '2026-12-01', ...config }),
    cartoes: [cartao()],
    categorias,
    lancamentos,
  }
}

// ---------------------------------------------------------------------------
// Cenário realista com os dados de exemplo da seção 9 (hoje = 10/12/2026)
// ---------------------------------------------------------------------------
describe('cenário da seção 9 (hoje = 10/12/2026)', () => {
  const lancamentos = [
    // Conta corrente — ciclo atual (25/11 a 24/12)
    naConta({ data: '2026-11-25', valor: 598618, tipo: 'credito', categoriaId: 'salario' }),
    pagamentoFatura('2026-11-25', 120000, '2026-11'),
    naConta({ data: '2026-12-05', valor: 157424, categoriaId: 'apto', descricao: 'Trisul' }),
    naConta({ data: '2026-12-01', valor: 2270, categoriaId: 'commute' }),
    naConta({ data: '2026-12-02', valor: 2270, categoriaId: 'commute' }),
    naConta({ data: '2026-12-03', valor: 2270, categoriaId: 'commute' }),
    naConta({ data: '2026-12-20', valor: 120000, categoriaId: 'apto', status: 'previsto', descricao: 'Caixa' }),
    // Conta corrente — próximo ciclo (25/12 a 24/01)
    naConta({ data: '2026-12-25', valor: 598618, tipo: 'credito', categoriaId: 'salario', status: 'previsto' }),
    naConta({ data: '2027-01-05', valor: 157424, categoriaId: 'apto', status: 'previsto', descricao: 'Trisul' }),
    naConta({ data: '2027-01-20', valor: 120000, categoriaId: 'apto', status: 'previsto', descricao: 'Caixa' }),
    // Conta corrente — ciclo seguinte (não entra em nada)
    naConta({ data: '2027-02-05', valor: 157424, categoriaId: 'apto', status: 'previsto' }),
    // Cartão — fatura de dezembro (compras de 25/11 a 24/12, vence 25/12)
    noCartao({ data: '2026-12-01', valor: 48000, categoriaId: 'compromissos', descricao: 'Adestrador' }),
    noCartao({ data: '2026-12-01', valor: 45000, categoriaId: 'parcelas', descricao: 'Geladeira 1/10' }),
    noCartao({ data: '2026-12-01', valor: 5242, categoriaId: 'parcelas' }),
    noCartao({ data: '2026-12-01', valor: 9219, categoriaId: 'parcelas' }),
    noCartao({ data: '2026-12-15', valor: 15000, categoriaId: 'assinaturas', status: 'previsto' }),
    // Cartão — fatura de janeiro (não entra no próximo salário)
    noCartao({ data: '2027-01-01', valor: 48000, categoriaId: 'compromissos', status: 'previsto' }),
  ]
  const e = entrada('2026-12-10', lancamentos, { saldoInicial: 50000, dataInicio: '2026-11-25' })

  it('Agora: total, fatias e disponível', () => {
    const agora = calcularAgora(e)
    expect(agora.ciclo).toEqual({ inicio: '2026-11-25', fim: '2026-12-24' })
    expect(agora.total).toBe(50000 + 598618)
    expect(agora.fatias).toEqual([
      { tipo: 'categoria', categoriaId: 'apto', valor: 157424, origem: { fatura: 0, conta: 157424 } },
      { tipo: 'categoria', categoriaId: 'essenciais', valor: 6810, origem: { fatura: 0, conta: 6810 } },
      { tipo: 'fatura-paga', competencia: '2026-11', valor: 120000 },
      { tipo: 'comprometido', valor: 120000 },
    ])
    expect(agora.disponivel).toBe(244384)
  })

  it('Próximo salário: total, fatias e livre', () => {
    const prox = calcularProximoSalario(e)
    expect(prox.ciclo).toEqual({ inicio: '2026-12-25', fim: '2027-01-24' })
    expect(prox.total).toBe(598618)
    expect(prox.fatias).toEqual([
      { tipo: 'categoria', categoriaId: 'apto', valor: 277424, origem: { fatura: 0, conta: 277424 } },
      { tipo: 'categoria', categoriaId: 'compromissos', valor: 107461, origem: { fatura: 107461, conta: 0 } },
      { tipo: 'categoria', categoriaId: 'essenciais', valor: 15000, origem: { fatura: 15000, conta: 0 } },
    ])
    expect(prox.livre).toBe(198733)
    expect(prox.faturas.map((f) => f.competencia)).toEqual(['2026-12'])
  })
})

// ---------------------------------------------------------------------------
// Regras das decisões da revisão
// ---------------------------------------------------------------------------
describe('C1: "Agora" considera só a conta corrente', () => {
  it('compra no cartão no ciclo atual não aparece em "Agora"', () => {
    const agora = calcularAgora(entrada('2026-12-10', [noCartao({ data: '2026-12-05', valor: 30000, categoriaId: 'apto' })]))
    expect(agora.fatias).toEqual([])
    expect(agora.disponivel).toBe(100000)
  })
})

describe('C2 e C3: fatura paga e fatura a pagar em "Agora"', () => {
  const compra = noCartao({ data: '2026-12-10', valor: 40000, categoriaId: 'apto' })

  it('fatura vencida e não paga entra no comprometido', () => {
    const agora = calcularAgora(entrada('2026-12-26', [compra]))
    expect(agora.fatias).toEqual([{ tipo: 'comprometido', valor: 40000 }])
    expect(agora.comprometido.faturasAPagar.map((f) => f.competencia)).toEqual(['2026-12'])
    expect(agora.disponivel).toBe(60000)
  })

  it('depois de paga vira a fatia "Fatura paga" — e o disponível não muda', () => {
    const agora = calcularAgora(entrada('2026-12-26', [compra, pagamentoFatura('2026-12-26', 40000, '2026-12')]))
    expect(agora.fatias).toEqual([{ tipo: 'fatura-paga', competencia: '2026-12', valor: 40000 }])
    expect(agora.comprometido.faturasAPagar).toEqual([])
    expect(agora.disponivel).toBe(60000)
  })

  it('a fatura não paga ainda não vencida fica em "Próximo salário", não em "Agora"', () => {
    const e = entrada('2026-12-10', [compra])
    expect(calcularAgora(e).fatias).toEqual([])
    expect(calcularProximoSalario(e).fatias).toEqual([
      { tipo: 'categoria', categoriaId: 'apto', valor: 40000, origem: { fatura: 40000, conta: 0 } },
    ])
  })

  it('com vencimento em outro dia (fecha 3, vence 10), cada fatura cai no ciclo do seu vencimento', () => {
    const e = {
      ...entrada('2026-12-12', [
        noCartao({ data: '2026-12-02', valor: 1000, categoriaId: 'apto' }), // vence 10/12: ciclo atual
        noCartao({ data: '2026-12-05', valor: 2000, categoriaId: 'apto' }), // vence 10/01: próximo ciclo
      ]),
      cartoes: [cartao({ diaFechamento: 3, diaVencimento: 10 })],
    }
    expect(calcularAgora(e).fatias).toEqual([{ tipo: 'comprometido', valor: 1000 }])
    expect(calcularProximoSalario(e).fatias.map((f) => f.valor)).toEqual([2000])
  })
})

describe('C4: recorrências no cartão entram em "Próximo salário" só pela fatura', () => {
  it('adestrador no cartão da fatura de janeiro não entra no próximo salário (25/12)', () => {
    const prox = calcularProximoSalario(
      entrada('2026-12-10', [noCartao({ data: '2026-12-28', valor: 48000, categoriaId: 'compromissos', status: 'previsto' })]),
    )
    expect(prox.fatias).toEqual([])
  })
})

describe('C5: regra conservadora para previstos', () => {
  const salario = naConta({ data: '2026-12-25', valor: 500000, tipo: 'credito', categoriaId: 'salario', status: 'previsto' })
  const debitoAtrasado = naConta({ data: '2026-12-20', valor: 30000, categoriaId: 'apto', status: 'previsto' })

  it('salário previsto não entra no total até ser confirmado e gera alerta', () => {
    const agora = calcularAgora(entrada('2026-12-26', [salario]))
    expect(agora.total).toBe(100000)
    expect(agora.creditosPendentes).toEqual([salario])
  })

  it('no próprio dia do salário já aparece como pendente', () => {
    expect(calcularAgora(entrada('2026-12-25', [salario])).creditosPendentes).toEqual([salario])
  })

  it('salário confirmado entra no total e some do alerta', () => {
    const agora = calcularAgora(entrada('2026-12-26', [{ ...salario, status: 'realizado' }]))
    expect(agora.total).toBe(600000)
    expect(agora.creditosPendentes).toEqual([])
  })

  it('débito previsto atrasado (de ciclo anterior) continua no comprometido', () => {
    const agora = calcularAgora(entrada('2026-12-26', [debitoAtrasado]))
    expect(agora.fatias).toEqual([{ tipo: 'comprometido', valor: 30000 }])
    expect(agora.disponivel).toBe(70000)
  })

  it('estaAtrasado: só previstos com data anterior a hoje', () => {
    expect(estaAtrasado(debitoAtrasado, '2026-12-21')).toBe(true)
    expect(estaAtrasado(debitoAtrasado, '2026-12-20')).toBe(false)
    expect(estaAtrasado({ ...debitoAtrasado, status: 'realizado' }, '2026-12-21')).toBe(false)
  })
})

describe('C6: valores negativos', () => {
  it('disponível negativo quando os gastos passam do total', () => {
    const agora = calcularAgora(entrada('2026-12-10', [naConta({ data: '2026-12-05', valor: 103700, categoriaId: 'apto' })]))
    expect(agora.disponivel).toBe(-3700)
  })

  it('livre negativo quando os compromissos passam do salário', () => {
    const prox = calcularProximoSalario(
      entrada('2026-12-10', [
        naConta({ data: '2026-12-25', valor: 100000, tipo: 'credito', categoriaId: 'salario', status: 'previsto' }),
        naConta({ data: '2027-01-05', valor: 150000, categoriaId: 'apto', status: 'previsto' }),
      ]),
    )
    expect(prox.livre).toBe(-50000)
  })
})

describe('outros casos', () => {
  it('lançamentos antes da data de início são ignorados', () => {
    const agora = calcularAgora(
      entrada('2026-12-10', [
        naConta({ data: '2026-11-28', valor: 5000, categoriaId: 'apto' }),
        naConta({ data: '2026-11-28', valor: 5000, categoriaId: 'apto', status: 'previsto' }),
      ]),
    )
    expect(agora.total).toBe(100000)
    expect(agora.fatias).toEqual([])
  })

  it('sem categoria de salário configurada, o próximo salário é zero', () => {
    const prox = calcularProximoSalario(
      entrada(
        '2026-12-10',
        [naConta({ data: '2026-12-25', valor: 500000, tipo: 'credito', categoriaId: 'salario', status: 'previsto' })],
        { categoriaSalarioId: null },
      ),
    )
    expect(prox.total).toBe(0)
  })

  it('débito sem categoria vai para uma fatia "sem categoria" no fim', () => {
    const agora = calcularAgora(
      entrada('2026-12-10', [
        naConta({ data: '2026-12-05', valor: 100 }),
        naConta({ data: '2026-12-05', valor: 200, categoriaId: 'essenciais' }),
      ]),
    )
    expect(agora.fatias.map((f) => (f.tipo === 'categoria' ? f.categoriaId : f.tipo))).toEqual(['essenciais', null])
  })
})
