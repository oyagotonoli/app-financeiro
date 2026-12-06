/**
 * Fábrica de dados para os testes: cria entidades completas preenchendo os
 * campos que o teste não quer especificar. Assim cada teste mostra só o que
 * importa para ele.
 */
import type { Cartao, Categoria, Configuracao, Lancamento } from '../tipos'

export const CONTA = 'conta-1'
export const CARTAO = 'cartao-1'

const AGORA = '2026-12-06T00:00:00.000Z'
let seq = 0
const novoId = (prefixo: string) => `${prefixo}-${++seq}`

export function cartao(campos: Partial<Cartao> = {}): Cartao {
  return {
    id: CARTAO,
    criadoEm: AGORA,
    atualizadoEm: AGORA,
    nome: 'Cartão',
    diaFechamento: 24,
    diaVencimento: 25,
    contaPagamentoId: CONTA,
    ...campos,
  }
}

export function categoria(campos: Partial<Categoria> & Pick<Categoria, 'id'>): Categoria {
  return {
    criadoEm: AGORA,
    atualizadoEm: AGORA,
    nome: campos.id,
    cor: '#000000',
    tipo: 'despesa',
    categoriaPaiId: null,
    arquivada: false,
    ordem: 0,
    ...campos,
  }
}

export function configuracao(campos: Partial<Configuracao> = {}): Configuracao {
  return {
    id: 'config',
    criadoEm: AGORA,
    atualizadoEm: AGORA,
    diaSalario: 25,
    saldoInicial: 0,
    dataInicio: '2026-01-01',
    saldoBancoInformado: null,
    categoriaSalarioId: 'salario',
    ultimoBackupEm: null,
    ...campos,
  }
}

type CamposLancamento = Partial<Omit<Lancamento, 'meio' | 'contaId' | 'cartaoId'>> &
  Pick<Lancamento, 'data' | 'valor'>

const baseLancamento = (campos: CamposLancamento) => ({
  id: novoId('l'),
  criadoEm: AGORA,
  atualizadoEm: AGORA,
  descricao: '',
  tipo: 'debito' as const,
  categoriaId: null,
  status: 'realizado' as const,
  observacao: null,
  recorrenciaId: null,
  numeroOcorrencia: null,
  pagamentoDeFatura: null,
  repetidoDeId: null,
  ...campos,
})

/** Lançamento na conta corrente (padrão: débito realizado). */
export function naConta(campos: CamposLancamento): Lancamento {
  return { ...baseLancamento(campos), meio: 'conta', contaId: CONTA }
}

/** Lançamento no cartão (padrão: débito realizado). */
export function noCartao(campos: CamposLancamento): Lancamento {
  return { ...baseLancamento(campos), meio: 'cartao', cartaoId: CARTAO }
}

/** Débito realizado na conta que paga a fatura de uma competência ("2026-11"). */
export function pagamentoFatura(data: string, valor: number, competencia: string): Lancamento {
  return naConta({
    data,
    valor,
    descricao: `Fatura ${competencia}`,
    pagamentoDeFatura: { cartaoId: CARTAO, competencia },
  })
}
