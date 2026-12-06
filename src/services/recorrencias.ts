/**
 * Casos de uso de séries (recorrências e parcelamentos).
 * Toda operação que mexe em vários lançamentos roda numa transação:
 * ou a série inteira é gravada/alterada, ou nada muda.
 */
import { validarLancamento, type DadosLancamento } from '../domain/lancamento'
import {
  aplicarEstaEProximas,
  criarSerie,
  encerrarSerie,
  estenderSerie,
  validarRepeticao,
  type Repeticao,
} from '../domain/recorrencia'
import type { Lancamento, Recorrencia, UUID } from '../domain/tipos'
import type { Repositorio } from '../data/repositorio'
import type { Ambiente } from './ambiente'
import { ErroValidacao, type ServicoLancamentos } from './lancamentos'

export function servicoRecorrencias(repo: Repositorio, amb: Ambiente, lancamentos: ServicoLancamentos) {
  const carimbo = () => ({ id: amb.gerarId(), agora: amb.agora() })

  async function serieDe(id: UUID): Promise<{ alvo: Lancamento; r: Recorrencia; serie: Lancamento[] }> {
    const alvo = await repo.lancamentos.obter(id)
    if (!alvo?.recorrenciaId) throw new Error('Este lançamento não faz parte de uma série.')
    const r = await repo.recorrencias.obter(alvo.recorrenciaId)
    if (!r) throw new Error('Recorrência não encontrada.')
    const serie = (await repo.lancamentos.listar()).filter((l) => l.recorrenciaId === r.id)
    return { alvo, r, serie }
  }

  return {
    /** Novo lançamento: avulso, recorrente ou parcelado (4.2, campo "repetir"). */
    async criar(dados: DadosLancamento, rep: Repeticao): Promise<void> {
      if (rep.tipo === 'nenhuma') {
        await lancamentos.criar(dados)
        return
      }
      const erros = [...validarLancamento(dados), ...validarRepeticao(rep, dados.data)]
      if (erros.length) throw new ErroValidacao(erros)
      const { recorrencia, lancamentos: novos } = criarSerie(dados, rep, amb.hoje(), carimbo)
      await repo.transacao(async () => {
        await repo.recorrencias.salvar(recorrencia)
        await repo.lancamentos.salvarVarios(novos)
      })
    },

    /** "Esta e as próximas" na edição. ("Só esta" é a edição comum.) */
    async editarEstaEProximas(id: UUID, dados: DadosLancamento): Promise<void> {
      await repo.transacao(async () => {
        const { alvo, r, serie } = await serieDe(id)
        const erros = validarLancamento(dados)
        if (erros.length) throw new ErroValidacao(erros)
        const res = aplicarEstaEProximas(r, serie, alvo, dados, amb.agora())
        await repo.recorrencias.salvar(res.recorrencia)
        await repo.lancamentos.salvarVarios(res.alterados)
      })
    },

    /** "Excluir esta e as próximas": apaga as previstas e encerra a série. */
    async excluirEstaEProximas(id: UUID): Promise<void> {
      await repo.transacao(async () => {
        const { alvo, r, serie } = await serieDe(id)
        const res = encerrarSerie(r, serie, alvo, amb.agora())
        await repo.recorrencias.salvar(res.recorrencia)
        for (const idExcluir of res.idsParaExcluir) await repo.lancamentos.excluir(idExcluir)
      })
    },

    /** Gera os meses que entraram no horizonte de 12 meses. Chamado ao abrir o app. */
    async estender(): Promise<void> {
      await repo.transacao(async () => {
        for (const r of await repo.recorrencias.listar()) {
          const { recorrencia, novos } = estenderSerie(r, amb.hoje(), carimbo)
          if (novos.length === 0) continue
          await repo.recorrencias.salvar(recorrencia)
          await repo.lancamentos.salvarVarios(novos)
        }
      })
    },
  }
}
