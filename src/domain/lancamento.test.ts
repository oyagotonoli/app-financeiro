import { describe, expect, it } from 'vitest'
import {
  confirmarLancamento,
  criarLancamento,
  editarLancamento,
  ordenarMaisRecentes,
  repetirLancamento,
  statusPadrao,
  validarLancamento,
  type DadosLancamento,
} from './lancamento'
import { CARTAO, CONTA, naConta, pagamentoFatura } from './testes/fabrica'

const dados: DadosLancamento = {
  meio: 'conta',
  contaId: CONTA,
  data: '2026-12-10',
  descricao: '  Uber  ',
  valor: 2270,
  tipo: 'debito',
  categoriaId: 'commute',
  status: 'realizado',
  observacao: '   ',
}
const carimbo = { id: 'novo', agora: '2026-12-10T12:00:00.000Z' }

describe('validarLancamento', () => {
  it('aceita dados completos', () => {
    expect(validarLancamento(dados)).toEqual([])
  })

  it('aponta cada problema com mensagem para a tela', () => {
    const erros = validarLancamento({ ...dados, valor: 0, descricao: ' ', categoriaId: null, data: '2026-02-30' })
    expect(erros).toEqual([
      'Informe um valor maior que zero.',
      'Data inválida.',
      'Informe uma descrição.',
      'Escolha uma categoria.',
    ])
  })

  it('recusa valor quebrado (não inteiro em centavos)', () => {
    expect(validarLancamento({ ...dados, valor: 10.5 })).toHaveLength(1)
  })

  it('pagamento de fatura pode ficar sem categoria', () => {
    expect(validarLancamento({ ...dados, categoriaId: null }, true)).toEqual([])
  })
})

describe('statusPadrao', () => {
  it('hoje ou passado = realizado; futuro = previsto', () => {
    expect(statusPadrao('2026-12-10', '2026-12-10')).toBe('realizado')
    expect(statusPadrao('2026-12-01', '2026-12-10')).toBe('realizado')
    expect(statusPadrao('2026-12-11', '2026-12-10')).toBe('previsto')
  })
})

describe('criarLancamento', () => {
  it('limpa espaços, transforma observação vazia em null e não cria vínculos', () => {
    const l = criarLancamento(dados, carimbo)
    expect(l).toMatchObject({
      id: 'novo',
      descricao: 'Uber',
      observacao: null,
      recorrenciaId: null,
      pagamentoDeFatura: null,
      criadoEm: carimbo.agora,
    })
  })
})

describe('editarLancamento', () => {
  it('trocar de conta para cartão remove o contaId', () => {
    const original = criarLancamento(dados, carimbo)
    const editado = editarLancamento(
      original,
      { ...dados, meio: 'cartao', cartaoId: CARTAO },
      '2026-12-11T00:00:00.000Z',
    )
    expect(editado).toMatchObject({ meio: 'cartao', cartaoId: CARTAO, criadoEm: carimbo.agora })
    expect('contaId' in editado).toBe(false)
    expect(editado.atualizadoEm).toBe('2026-12-11T00:00:00.000Z')
  })

  it('mantém o vínculo com a fatura paga', () => {
    const pagamento = pagamentoFatura('2026-12-25', 1000, '2026-12')
    const editado = editarLancamento(
      pagamento,
      { ...dados, categoriaId: null, valor: 1200 },
      carimbo.agora,
    )
    expect(editado.pagamentoDeFatura).toEqual(pagamento.pagamentoDeFatura)
  })
})

describe('confirmarLancamento', () => {
  const previsto = naConta({ data: '2026-12-20', valor: 120000, status: 'previsto' })

  it('vira realizado mantendo o valor', () => {
    expect(confirmarLancamento(previsto, carimbo.agora)).toMatchObject({ status: 'realizado', valor: 120000 })
  })

  it('pode ajustar o valor final (P2: o valor previsto era estimativa)', () => {
    expect(confirmarLancamento(previsto, carimbo.agora, 118750).valor).toBe(118750)
  })

  it('não confirma duas vezes', () => {
    expect(() => confirmarLancamento({ ...previsto, status: 'realizado' }, carimbo.agora)).toThrow()
  })
})

describe('repetirLancamento (L6)', () => {
  it('copia com a data de hoje, como realizado e sem vínculos', () => {
    const original = { ...naConta({ data: '2026-12-01', valor: 2270, categoriaId: 'commute' }), recorrenciaId: 'r1' }
    const copia = repetirLancamento(original, '2026-12-10', carimbo)
    expect(copia).toMatchObject({
      id: 'novo',
      data: '2026-12-10',
      valor: 2270,
      categoriaId: 'commute',
      status: 'realizado',
      recorrenciaId: null,
      repetidoDeId: original.id,
    })
  })
})

describe('ordenarMaisRecentes', () => {
  it('data mais recente primeiro; empate pelo criado por último', () => {
    const a = { ...naConta({ data: '2026-12-01', valor: 1 }), id: 'a', criadoEm: '2026-12-01T10:00:00Z' }
    const b = { ...naConta({ data: '2026-12-05', valor: 1 }), id: 'b', criadoEm: '2026-12-05T10:00:00Z' }
    const c = { ...naConta({ data: '2026-12-05', valor: 1 }), id: 'c', criadoEm: '2026-12-05T11:00:00Z' }
    expect(ordenarMaisRecentes([a, b, c]).map((l) => l.id)).toEqual(['c', 'b', 'a'])
  })
})
