/**
 * Testes dos serviços usando o repositório em MEMÓRIA. Os mesmos serviços,
 * no app, rodam com o repositório IndexedDB — é a troca de implementação da
 * seção 8 funcionando na prática.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { criarRepositorioMemoria } from '../data/memoria/repositorioMemoria'
import type { Repositorio } from '../data/repositorio'
import type { DadosLancamento } from '../domain/lancamento'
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

  it('avisa as telas quando algo muda', async () => {
    let avisos = 0
    servicos.aoMudar(() => avisos++)
    await servicos.lancamentos.criar(await dadosBase())
    await new Promise((r) => setTimeout(r, 10))
    expect(avisos).toBe(1)
  })
})
