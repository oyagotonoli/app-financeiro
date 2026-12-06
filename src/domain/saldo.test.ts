import { describe, expect, it } from 'vitest'
import { conferirSaldo, saldoAntesDe, saldoCalculado } from './saldo'
import { naConta, noCartao, pagamentoFatura } from './testes/fabrica'

const config = { saldoInicial: 100000, dataInicio: '2026-12-01' }

describe('saldoCalculado', () => {
  it('saldo inicial + créditos realizados − débitos realizados', () => {
    const saldo = saldoCalculado(config, [
      naConta({ data: '2026-12-05', valor: 30000 }),
      naConta({ data: '2026-12-06', valor: 5000, tipo: 'credito' }),
    ])
    expect(saldo).toBe(100000 - 30000 + 5000)
  })

  it('ignora previstos', () => {
    expect(saldoCalculado(config, [naConta({ data: '2026-12-05', valor: 30000, status: 'previsto' })])).toBe(100000)
  })

  it('ignora compras no cartão (só afetam a conta quando a fatura é paga)', () => {
    expect(saldoCalculado(config, [noCartao({ data: '2026-12-05', valor: 30000 })])).toBe(100000)
  })

  it('conta o pagamento da fatura, que é um débito na conta', () => {
    expect(saldoCalculado(config, [pagamentoFatura('2026-12-25', 40000, '2026-12')])).toBe(60000)
  })

  it('ignora lançamentos anteriores à data de início (já estão no saldo inicial)', () => {
    expect(saldoCalculado(config, [naConta({ data: '2026-11-30', valor: 30000 })])).toBe(100000)
  })

  it('conta lançamentos do próprio dia de início', () => {
    expect(saldoCalculado(config, [naConta({ data: '2026-12-01', valor: 30000 })])).toBe(70000)
  })
})

describe('saldoAntesDe', () => {
  const lancamentos = [
    naConta({ data: '2026-12-10', valor: 1000 }),
    naConta({ data: '2026-12-25', valor: 2000 }),
  ]

  it('não inclui os lançamentos do próprio dia', () => {
    expect(saldoAntesDe('2026-12-25', config, lancamentos)).toBe(99000)
  })

  it('antes da data de início é o próprio saldo inicial', () => {
    expect(saldoAntesDe('2026-11-25', config, lancamentos)).toBe(100000)
  })
})

describe('conferirSaldo (3.5)', () => {
  it('banco com menos que o app: faltam débitos', () => {
    expect(conferirSaldo(96300, 100000)).toEqual({ situacao: 'faltam-debitos', diferenca: 3700 })
  })

  it('banco com mais que o app: faltam créditos', () => {
    expect(conferirSaldo(100500, 100000)).toEqual({ situacao: 'faltam-creditos', diferenca: 500 })
  })

  it('valores iguais: confere', () => {
    expect(conferirSaldo(100000, 100000)).toEqual({ situacao: 'confere', diferenca: 0 })
  })
})
