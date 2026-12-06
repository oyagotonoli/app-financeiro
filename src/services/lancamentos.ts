/**
 * Casos de uso de lançamentos: o que as telas podem pedir.
 * Cada função: busca no repositório → aplica a regra do domínio → grava.
 */
import {
  confirmarLancamento,
  criarLancamento,
  editarLancamento,
  repetirLancamento,
  validarLancamento,
  type DadosLancamento,
} from '../domain/lancamento'
import { nomeDoMes } from '../domain/datas'
import { criarPagamentoDeFatura } from '../domain/fatura'
import { propagarValorConfirmado } from '../domain/recorrencia'
import type { Lancamento, UUID } from '../domain/tipos'
import type { Repositorio } from '../data/repositorio'
import type { Ambiente } from './ambiente'

/** Erro com mensagens prontas para mostrar ao usuário. */
export class ErroValidacao extends Error {
  constructor(public mensagens: string[]) {
    super(mensagens.join(' '))
  }
}

export function servicoLancamentos(repo: Repositorio, amb: Ambiente) {
  async function obterOuFalhar(id: UUID): Promise<Lancamento> {
    const l = await repo.lancamentos.obter(id)
    if (!l) throw new Error('Lançamento não encontrado.')
    return l
  }

  return {
    async criar(dados: DadosLancamento): Promise<Lancamento> {
      const erros = validarLancamento(dados)
      if (erros.length) throw new ErroValidacao(erros)
      const l = criarLancamento(dados, { id: amb.gerarId(), agora: amb.agora() })
      await repo.lancamentos.salvar(l)
      return l
    },

    async editar(id: UUID, dados: DadosLancamento): Promise<Lancamento> {
      const atual = await obterOuFalhar(id)
      const erros = validarLancamento(dados, atual.pagamentoDeFatura !== null)
      if (erros.length) throw new ErroValidacao(erros)
      const l = editarLancamento(atual, dados, amb.agora())
      await repo.lancamentos.salvar(l)
      return l
    },

    async excluir(id: UUID): Promise<void> {
      await repo.lancamentos.excluir(id)
    },

    /**
     * "Confirmar pagamento": grava as alterações do formulário (inclusive o
     * valor final ajustado) e marca como realizado.
     */
    async confirmar(id: UUID, dados?: DadosLancamento): Promise<Lancamento> {
      return repo.transacao(async () => {
        let l = await obterOuFalhar(id)
        if (dados) {
          const erros = validarLancamento(dados, l.pagamentoDeFatura !== null)
          if (erros.length) throw new ErroValidacao(erros)
          l = editarLancamento(l, { ...dados, status: 'previsto' }, amb.agora())
        }
        l = confirmarLancamento(l, amb.agora())
        await repo.lancamentos.salvar(l)

        // L4: numa série variável, as próximas previstas repetem o valor confirmado.
        if (l.recorrenciaId) {
          const r = await repo.recorrencias.obter(l.recorrenciaId)
          const serie = (await repo.lancamentos.listar()).filter((x) => x.recorrenciaId === l.recorrenciaId)
          const propagacao = r && propagarValorConfirmado(r, serie, l, amb.agora())
          if (propagacao) {
            await repo.recorrencias.salvar(propagacao.recorrencia)
            await repo.lancamentos.salvarVarios(propagacao.alterados)
          }
        }
        return l
      })
    },

    /** Registra o pagamento de uma fatura fechada (débito na conta, 3.2). */
    async pagarFatura(p: { cartaoId: UUID; competencia: string; valor: number; data: string }): Promise<Lancamento> {
      return repo.transacao(async () => {
        const cartao = await repo.cartoes.obter(p.cartaoId)
        if (!cartao) throw new Error('Cartão não encontrado.')
        const jaPaga = (await repo.lancamentos.listar()).some(
          (l) =>
            l.status === 'realizado' &&
            l.pagamentoDeFatura?.cartaoId === p.cartaoId &&
            l.pagamentoDeFatura.competencia === p.competencia,
        )
        if (jaPaga) throw new Error('Esta fatura já foi paga.')
        let l: Lancamento
        try {
          l = criarPagamentoDeFatura(
            { ...p, cartao, descricao: `Fatura do cartão (${nomeDoMes(p.competencia)})` },
            { id: amb.gerarId(), agora: amb.agora() },
          )
        } catch (e) {
          throw new ErroValidacao([e instanceof Error ? e.message : String(e)])
        }
        await repo.lancamentos.salvar(l)
        return l
      })
    },

    async repetir(id: UUID): Promise<Lancamento> {
      const original = await obterOuFalhar(id)
      const copia = repetirLancamento(original, amb.hoje(), { id: amb.gerarId(), agora: amb.agora() })
      await repo.lancamentos.salvar(copia)
      return copia
    },
  }
}

export type ServicoLancamentos = ReturnType<typeof servicoLancamentos>
