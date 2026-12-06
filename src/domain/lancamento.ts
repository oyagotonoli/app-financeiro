/**
 * Regras de um lançamento isolado (3.3): validar, criar, editar, confirmar e
 * repetir. Funções puras: recebem o id e o horário de fora, para os testes
 * poderem fixar esses valores.
 */
import { partes, type DataISO } from './datas'
import type { Lancamento, Meio, MomentoISO, UUID } from './tipos'

/** O que o usuário preenche no formulário. */
export type DadosLancamento = Meio & {
  data: DataISO
  descricao: string
  valor: number
  tipo: 'debito' | 'credito'
  categoriaId: UUID | null
  status: 'previsto' | 'realizado'
  observacao: string | null
}

export interface Carimbo {
  id: UUID
  agora: MomentoISO
}

/** Devolve a lista de problemas (vazia = válido). Mensagens prontas para a tela. */
export function validarLancamento(d: DadosLancamento, ehPagamentoDeFatura = false): string[] {
  const erros: string[] = []
  if (!Number.isInteger(d.valor) || d.valor <= 0) erros.push('Informe um valor maior que zero.')
  try {
    partes(d.data)
  } catch {
    erros.push('Data inválida.')
  }
  if (d.descricao.trim() === '') erros.push('Informe uma descrição.')
  // O pagamento de fatura não tem categoria de propósito (3.2).
  if (d.categoriaId === null && !ehPagamentoDeFatura) erros.push('Escolha uma categoria.')
  return erros
}

/** Data de hoje ou passada: já aconteceu. Data futura: previsto. */
export function statusPadrao(data: DataISO, hoje: DataISO): 'previsto' | 'realizado' {
  return data <= hoje ? 'realizado' : 'previsto'
}

/** Só o campo do meio escolhido sobrevive (nada de contaId "esquecido" num lançamento de cartão). */
function apenasMeio(d: Meio): Meio {
  return d.meio === 'conta' ? { meio: 'conta', contaId: d.contaId } : { meio: 'cartao', cartaoId: d.cartaoId }
}

function limpar(d: DadosLancamento): DadosLancamento {
  const { contaId: _c, cartaoId: _k, ...resto } = d as DadosLancamento & { contaId?: UUID; cartaoId?: UUID }
  return {
    ...resto,
    ...apenasMeio(d),
    descricao: d.descricao.trim(),
    observacao: d.observacao?.trim() || null,
  }
}

export function criarLancamento(d: DadosLancamento, c: Carimbo): Lancamento {
  return {
    ...limpar(d),
    id: c.id,
    criadoEm: c.agora,
    atualizadoEm: c.agora,
    recorrenciaId: null,
    numeroOcorrencia: null,
    pagamentoDeFatura: null,
    repetidoDeId: null,
  }
}

/** Aplica os dados do formulário mantendo os vínculos (recorrência, fatura…). */
export function editarLancamento(l: Lancamento, d: DadosLancamento, agora: MomentoISO): Lancamento {
  // Ao trocar de conta para cartão, o campo do meio antigo precisa sumir.
  const { contaId: _c, cartaoId: _k, ...semMeio } = l as Lancamento & { contaId?: UUID; cartaoId?: UUID }
  return { ...semMeio, ...limpar(d), atualizadoEm: agora } as Lancamento
}

/** Previsto → realizado, opcionalmente com o valor final ajustado (3.3). */
export function confirmarLancamento(l: Lancamento, agora: MomentoISO, valorFinal?: number): Lancamento {
  if (l.status === 'realizado') throw new Error('Lançamento já está realizado.')
  const valor = valorFinal ?? l.valor
  if (!Number.isInteger(valor) || valor <= 0) throw new Error('Valor final inválido.')
  return { ...l, status: 'realizado', valor, atualizadoEm: agora }
}

/**
 * Cópia avulsa com a data de hoje (L6). Não herda vínculos com recorrência
 * ou fatura: é um lançamento novo e independente.
 */
export function repetirLancamento(l: Lancamento, hoje: DataISO, c: Carimbo): Lancamento {
  return {
    ...l,
    id: c.id,
    criadoEm: c.agora,
    atualizadoEm: c.agora,
    data: hoje,
    status: 'realizado',
    recorrenciaId: null,
    numeroOcorrencia: null,
    pagamentoDeFatura: null,
    repetidoDeId: l.id,
  }
}

/** Ordem da lista: mais recente primeiro; no mesmo dia, o último criado primeiro. */
export function ordenarMaisRecentes(lancamentos: Lancamento[]): Lancamento[] {
  return [...lancamentos].sort((a, b) => b.data.localeCompare(a.data) || b.criadoEm.localeCompare(a.criadoEm))
}
