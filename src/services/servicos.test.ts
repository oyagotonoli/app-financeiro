/**
 * Testes dos serviços usando o repositório em MEMÓRIA. Os mesmos serviços,
 * no app, rodam com o repositório IndexedDB — é a troca de implementação da
 * seção 8 funcionando na prática.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { criarRepositorioMemoria } from '../data/memoria/repositorioMemoria'
import type { Repositorio } from '../data/repositorio'
import type { DadosLancamento } from '../domain/lancamento'
import { calcularAgora, calcularProximoSalario } from '../domain/rosquinhas'
import type { Ambiente } from './ambiente'
import { criarServicos, type Servicos } from './index'
import { ErroValidacao } from './lancamentos'

function ambienteDeTeste(hoje = '2026-12-10'): Ambiente {
  let n = 0
  return { gerarId: () => `id-${++n}`, agora: () => `${hoje}T12:00:00.000Z`, hoje: () => hoje }
}

let repo: Repositorio
let servicos: Servicos

beforeEach(async () => {
  repo = criarRepositorioMemoria()
  servicos = criarServicos(repo, ambienteDeTeste())
  await servicos.inicializar()
})

async function dadosBase(): Promise<DadosLancamento> {
  const { contas, categorias } = await servicos.carregar()
  return {
    meio: 'conta',
    contaId: contas[0]!.id,
    data: '2026-12-10',
    descricao: 'Uber',
    valor: 2270,
    tipo: 'debito',
    categoriaId: categorias.find((c) => c.nome === 'Commute')!.id,
    status: 'realizado',
    observacao: null,
  }
}

describe('inicialização', () => {
  it('cria conta, cartão 24/25, categorias padrão e configuração', async () => {
    const d = await servicos.carregar()
    expect(d.contas).toHaveLength(1)
    expect(d.cartoes[0]).toMatchObject({ diaFechamento: 24, diaVencimento: 25, contaPagamentoId: d.contas[0]!.id })
    expect(d.categorias.filter((c) => c.categoriaPaiId === null).map((c) => c.nome)).toEqual([
      'Apartamento',
      'Compromissos mensais',
      'Essenciais',
      'Lazer e compras',
      'Imprevistos',
      'Receitas',
    ])
    expect(d.config).toMatchObject({ diaSalario: 25, saldoInicial: 0, dataInicio: '2026-12-10' })
  })

  it('a categoria do salário aponta para a subcategoria "Salário" (D2)', async () => {
    const d = await servicos.carregar()
    const salario = d.categorias.find((c) => c.id === d.config.categoriaSalarioId)
    expect(salario?.nome).toBe('Salário')
    expect(d.categorias.find((c) => c.id === salario?.categoriaPaiId)?.nome).toBe('Receitas')
  })

  it('subcategorias não guardam cor própria (L3)', async () => {
    const d = await servicos.carregar()
    expect(d.categorias.filter((c) => c.categoriaPaiId !== null).every((c) => c.cor === null)).toBe(true)
  })

  it('rodar de novo não duplica nada', async () => {
    await servicos.inicializar()
    const d = await servicos.carregar()
    expect(d.contas).toHaveLength(1)
    expect(d.categorias).toHaveLength(6 + 13)
  })
})

describe('dados de exemplo (seção 9)', () => {
  it('geram as duas rosquinhas com valores coerentes', async () => {
    await servicos.carregarDadosExemplo()
    const d = await servicos.carregar()
    const entrada = { hoje: '2026-12-10', config: d.config, cartoes: d.cartoes, categorias: d.categorias, lancamentos: d.lancamentos }
    const agora = calcularAgora(entrada)
    const prox = calcularProximoSalario(entrada)

    expect(d.config.dataInicio).toBe('2026-11-25')
    expect(agora.total).toBe(50000 + 598618)
    expect(prox.total).toBe(598618)
    // Próximo salário: fatura (480 + 450 + 52,42 + 92,19 + 150 + 185) + Trisul + Caixa
    expect(prox.livre).toBe(598618 - (48000 + 45000 + 5242 + 9219 + 15000 + 18500) - 157424 - 120000)
  })
})

describe('lançamentos', () => {
  it('criar, editar e excluir', async () => {
    const dados = await dadosBase()
    const criado = await servicos.lancamentos.criar(dados)
    expect((await servicos.carregar()).lancamentos).toHaveLength(1)

    await servicos.lancamentos.editar(criado.id, { ...dados, valor: 2500 })
    expect((await servicos.carregar()).lancamentos[0]?.valor).toBe(2500)

    await servicos.lancamentos.excluir(criado.id)
    expect((await servicos.carregar()).lancamentos).toEqual([])
  })

  it('dados inválidos não são gravados e trazem mensagens', async () => {
    const dados = await dadosBase()
    await expect(servicos.lancamentos.criar({ ...dados, valor: 0 })).rejects.toBeInstanceOf(ErroValidacao)
    expect((await servicos.carregar()).lancamentos).toEqual([])
  })

  it('confirmar com valor ajustado no formulário', async () => {
    const dados = await dadosBase()
    const previsto = await servicos.lancamentos.criar({ ...dados, status: 'previsto', valor: 120000 })
    const confirmado = await servicos.lancamentos.confirmar(previsto.id, { ...dados, valor: 118750 })
    expect(confirmado).toMatchObject({ status: 'realizado', valor: 118750 })
  })

  it('confirmação com erro não grava nada (transação)', async () => {
    const dados = await dadosBase()
    const previsto = await servicos.lancamentos.criar({ ...dados, status: 'previsto', valor: 120000 })
    await expect(servicos.lancamentos.confirmar(previsto.id, { ...dados, descricao: '' })).rejects.toThrow()
    expect((await repo.lancamentos.obter(previsto.id))?.status).toBe('previsto')
  })

  it('repetir cria uma cópia com a data de hoje (L6)', async () => {
    const dados = await dadosBase()
    const original = await servicos.lancamentos.criar({ ...dados, data: '2026-12-01' })
    const copia = await servicos.lancamentos.repetir(original.id)
    expect(copia).toMatchObject({ data: '2026-12-10', valor: 2270, repetidoDeId: original.id })
    expect((await servicos.carregar()).lancamentos).toHaveLength(2)
  })

  it('pagar fatura cria o débito ligado à fatura e não deixa pagar duas vezes', async () => {
    const { cartoes } = await servicos.carregar()
    const pedido = { cartaoId: cartoes[0]!.id, competencia: '2026-12', valor: 40000, data: '2026-12-25' }
    const pagamento = await servicos.lancamentos.pagarFatura(pedido)
    expect(pagamento).toMatchObject({
      descricao: 'Fatura do cartão (dez)',
      meio: 'conta',
      categoriaId: null,
      pagamentoDeFatura: { cartaoId: cartoes[0]!.id, competencia: '2026-12' },
    })
    await expect(servicos.lancamentos.pagarFatura(pedido)).rejects.toThrow('já foi paga')
  })

  it('pagar fatura com valor zero é erro de validação', async () => {
    const { cartoes } = await servicos.carregar()
    await expect(
      servicos.lancamentos.pagarFatura({ cartaoId: cartoes[0]!.id, competencia: '2026-12', valor: 0, data: '2026-12-25' }),
    ).rejects.toBeInstanceOf(ErroValidacao)
  })

  it('avisa as telas quando algo muda', async () => {
    let avisos = 0
    servicos.aoMudar(() => avisos++)
    await servicos.lancamentos.criar(await dadosBase())
    await new Promise((r) => setTimeout(r, 10))
    expect(avisos).toBe(1)
  })
})

describe('séries (recorrências e parcelas)', () => {
  it('compra parcelada grava a recorrência e todas as parcelas juntas', async () => {
    const dados = await dadosBase()
    await servicos.recorrencias.criar(
      { ...dados, valor: 450000 },
      { tipo: 'parcelado', totalParcelas: 10, parcelaAtual: 1, valorInformado: 'total' },
    )
    const d = await servicos.carregar()
    expect(d.recorrencias).toHaveLength(1)
    expect(d.lancamentos).toHaveLength(10)
  })

  it('repetição inválida não grava nada', async () => {
    const dados = await dadosBase()
    await expect(
      servicos.recorrencias.criar(dados, { tipo: 'recorrente', valorVaria: true, ate: null }),
    ).rejects.toBeInstanceOf(ErroValidacao)
    const d = await servicos.carregar()
    expect(d.recorrencias).toEqual([])
    expect(d.lancamentos).toEqual([])
  })

  it('"esta e as próximas" e depois "excluir esta e as próximas"', async () => {
    const dados = await dadosBase()
    await servicos.recorrencias.criar(
      { ...dados, data: '2026-12-20', status: 'previsto' },
      { tipo: 'recorrente', valorVaria: false, ate: '2027-05-31' },
    )
    let serie = (await servicos.carregar()).lancamentos.sort((a, b) => a.data.localeCompare(b.data))
    expect(serie).toHaveLength(6)

    await servicos.recorrencias.editarEstaEProximas(serie[2]!.id, { ...dados, data: serie[2]!.data, valor: 9999, status: 'previsto' })
    serie = (await servicos.carregar()).lancamentos.sort((a, b) => a.data.localeCompare(b.data))
    expect(serie.map((l) => l.valor)).toEqual([2270, 2270, 9999, 9999, 9999, 9999])

    await servicos.recorrencias.excluirEstaEProximas(serie[4]!.id)
    const d = await servicos.carregar()
    expect(d.lancamentos).toHaveLength(4)
    expect(d.recorrencias[0]?.dataFim).toBe('2027-03-20')
  })

  it('confirmar ocorrência de série variável com valor novo atualiza as próximas (L4)', async () => {
    const dados = await dadosBase()
    await servicos.recorrencias.criar(
      { ...dados, data: '2026-12-20', valor: 120000, status: 'previsto' },
      { tipo: 'recorrente', valorVaria: true, ate: '2027-02-28' },
    )
    const serie = (await servicos.carregar()).lancamentos.sort((a, b) => a.data.localeCompare(b.data))
    await servicos.lancamentos.confirmar(serie[0]!.id, { ...dados, data: serie[0]!.data, valor: 118750 })
    const depois = (await servicos.carregar()).lancamentos.sort((a, b) => a.data.localeCompare(b.data))
    expect(depois.map((l) => [l.status, l.valor])).toEqual([
      ['realizado', 118750],
      ['previsto', 118750],
      ['previsto', 118750],
    ])
  })

  it('estender ao abrir o app não duplica ocorrências', async () => {
    const dados = await dadosBase()
    await servicos.recorrencias.criar(dados, { tipo: 'recorrente', valorVaria: false, ate: null })
    const antes = (await servicos.carregar()).lancamentos.length
    await servicos.inicializar()
    await servicos.inicializar()
    expect((await servicos.carregar()).lancamentos).toHaveLength(antes)
  })
})
