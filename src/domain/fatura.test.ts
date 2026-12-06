import { describe, expect, it } from 'vitest'
import { criarPagamentoDeFatura, faturaDaCompra, faturasParaPagar, resumirFaturas, statusFatura } from './fatura'
import { CONTA, cartao, naConta, noCartao, pagamentoFatura } from './testes/fabrica'

describe('faturasParaPagar', () => {
  const compras = [
    noCartao({ data: '2026-12-10', valor: 40000 }), // fatura dez: fecha 24/12
    noCartao({ data: '2026-12-26', valor: 5000 }), // fatura jan: ainda aberta
  ]

  it('só aparecem faturas fechadas e não pagas', () => {
    expect(faturasParaPagar(compras, [cartao()], '2026-12-24')).toEqual([])
    expect(faturasParaPagar(compras, [cartao()], '2026-12-25').map((f) => f.competencia)).toEqual(['2026-12'])
  })

  it('some depois de paga', () => {
    const pagas = [...compras, pagamentoFatura('2026-12-25', 40000, '2026-12')]
    expect(faturasParaPagar(pagas, [cartao()], '2026-12-25')).toEqual([])
  })
})

describe('criarPagamentoDeFatura', () => {
  it('é um débito realizado na conta do cartão, sem categoria e ligado à fatura', () => {
    const l = criarPagamentoDeFatura(
      { cartao: cartao(), competencia: '2026-12', valor: 40000, data: '2026-12-25', descricao: 'Fatura dez' },
      { id: 'p1', agora: '2026-12-25T10:00:00Z' },
    )
    expect(l).toMatchObject({
      meio: 'conta',
      contaId: CONTA,
      tipo: 'debito',
      status: 'realizado',
      categoriaId: null,
      pagamentoDeFatura: { cartaoId: 'cartao-1', competencia: '2026-12' },
    })
  })

  it('recusa valor zero', () => {
    expect(() =>
      criarPagamentoDeFatura(
        { cartao: cartao(), competencia: '2026-12', valor: 0, data: '2026-12-25', descricao: 'x' },
        { id: 'p1', agora: '' },
      ),
    ).toThrow()
  })
})

const PADRAO = { diaFechamento: 24, diaVencimento: 25 }

describe('faturaDaCompra (fecha 24, vence 25)', () => {
  it('compra no dia do fechamento entra na fatura que vence no dia seguinte', () => {
    expect(faturaDaCompra('2026-12-24', PADRAO)).toEqual({
      competencia: '2026-12',
      fechamento: '2026-12-24',
      vencimento: '2026-12-25',
    })
  })

  it('compra no dia 25 já vai para a fatura do mês seguinte (3.2)', () => {
    expect(faturaDaCompra('2026-12-25', PADRAO)).toEqual({
      competencia: '2027-01',
      fechamento: '2027-01-24',
      vencimento: '2027-01-25',
    })
  })

  it('compra no começo do mês entra na fatura deste mês', () => {
    expect(faturaDaCompra('2026-12-01', PADRAO).competencia).toBe('2026-12')
  })
})

describe('faturaDaCompra com outros dias (C3)', () => {
  it('fecha 3, vence 10: vencimento no mesmo mês', () => {
    const dias = { diaFechamento: 3, diaVencimento: 10 }
    expect(faturaDaCompra('2026-12-03', dias)).toEqual({
      competencia: '2026-12',
      fechamento: '2026-12-03',
      vencimento: '2026-12-10',
    })
    expect(faturaDaCompra('2026-12-04', dias).competencia).toBe('2027-01')
  })

  it('fecha 28, vence 5: vencimento no mês seguinte ao fechamento', () => {
    const dias = { diaFechamento: 28, diaVencimento: 5 }
    expect(faturaDaCompra('2026-12-20', dias)).toEqual({
      competencia: '2027-01',
      fechamento: '2026-12-28',
      vencimento: '2027-01-05',
    })
  })

  it('fecha 31 em fevereiro usa o último dia do mês (L7)', () => {
    const dias = { diaFechamento: 31, diaVencimento: 10 }
    expect(faturaDaCompra('2027-02-28', dias).fechamento).toBe('2027-02-28')
    expect(faturaDaCompra('2027-03-01', dias).fechamento).toBe('2027-03-31')
  })
})

describe('resumirFaturas', () => {
  const cartoes = [cartao()]

  it('soma compras realizadas e previstas na fatura certa', () => {
    const faturas = resumirFaturas(
      [
        noCartao({ data: '2026-12-01', valor: 48000 }),
        noCartao({ data: '2026-12-15', valor: 15000, status: 'previsto' }),
        noCartao({ data: '2026-12-26', valor: 9999 }), // já é da fatura de janeiro
      ],
      cartoes,
    )
    expect(faturas.map((f) => [f.competencia, f.total])).toEqual([
      ['2026-12', 63000],
      ['2027-01', 9999],
    ])
  })

  it('estorno (crédito no cartão) abate do total', () => {
    const [fatura] = resumirFaturas(
      [
        noCartao({ data: '2026-12-01', valor: 10000 }),
        noCartao({ data: '2026-12-02', valor: 2500, tipo: 'credito' }),
      ],
      cartoes,
    )
    expect(fatura?.total).toBe(7500)
  })

  it('ignora lançamentos da conta corrente', () => {
    expect(resumirFaturas([naConta({ data: '2026-12-01', valor: 100 })], cartoes)).toEqual([])
  })

  it('marca como paga a fatura apontada por um débito realizado na conta', () => {
    const faturas = resumirFaturas(
      [
        noCartao({ data: '2026-11-10', valor: 120000 }),
        noCartao({ data: '2026-12-10', valor: 5000 }),
        pagamentoFatura('2026-11-25', 120000, '2026-11'),
      ],
      cartoes,
    )
    expect(faturas.map((f) => [f.competencia, f.pagamento !== null])).toEqual([
      ['2026-11', true],
      ['2026-12', false],
    ])
  })

  it('pagamento ainda previsto não conta como pago', () => {
    const pagamento = { ...pagamentoFatura('2026-11-25', 120000, '2026-11'), status: 'previsto' as const }
    const [fatura] = resumirFaturas([noCartao({ data: '2026-11-10', valor: 120000 }), pagamento], cartoes)
    expect(fatura?.pagamento).toBeNull()
  })
})

describe('statusFatura', () => {
  const [fatura] = resumirFaturas([noCartao({ data: '2026-12-10', valor: 100 })], [cartao()])

  it('aberta até o fechamento, fechada depois', () => {
    expect(statusFatura(fatura!, '2026-12-24')).toBe('aberta')
    expect(statusFatura(fatura!, '2026-12-25')).toBe('fechada')
  })

  it('paga quando tem pagamento', () => {
    expect(statusFatura({ ...fatura!, pagamento: pagamentoFatura('2026-12-25', 100, '2026-12') }, '2026-12-25')).toBe(
      'paga',
    )
  })
})
