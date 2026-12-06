/**
 * Ponto único de entrada das telas para os dados. Junta o repositório escolhido
 * (local, memória ou, no futuro, nuvem) com os casos de uso.
 */
import type { Cartao, Categoria, Configuracao, Conta, Lancamento, Recorrencia } from '../domain/tipos'
import type { Repositorio } from '../data/repositorio'
import type { Ambiente } from './ambiente'
import { servicoAjustes } from './ajustes'
import { servicoBackup } from './backup'
import { carregarDadosExemplo } from './exemplo'
import { garantirDadosIniciais } from './inicializacao'
import { servicoLancamentos } from './lancamentos'
import { servicoRecorrencias } from './recorrencias'

/** Tudo o que as telas precisam para desenhar, carregado de uma vez. */
export interface Dados {
  config: Configuracao
  contas: Conta[]
  cartoes: Cartao[]
  categorias: Categoria[]
  lancamentos: Lancamento[]
  recorrencias: Recorrencia[]
}

export function criarServicos(repo: Repositorio, amb: Ambiente) {
  const lancamentos = servicoLancamentos(repo, amb)
  const recorrencias = servicoRecorrencias(repo, amb, lancamentos)
  const ajustes = servicoAjustes(repo, amb)
  const backup = servicoBackup(repo, amb, () => recorrencias.estender())

  return {
    ambiente: amb,
    lancamentos,
    recorrencias,
    ajustes,
    backup,

    /** Ao abrir o app: cria o básico no primeiro uso e estende as séries sem fim. */
    async inicializar() {
      await garantirDadosIniciais(repo, amb)
      await recorrencias.estender()
    },
    carregarDadosExemplo: () => carregarDadosExemplo(repo, amb, recorrencias),

    async carregar(): Promise<Dados> {
      const [config, contas, cartoes, categorias, lancamentosGravados, recorrenciasGravadas] = await Promise.all([
        repo.configuracao.obter(),
        repo.contas.listar(),
        repo.cartoes.listar(),
        repo.categorias.listar(),
        repo.lancamentos.listar(),
        repo.recorrencias.listar(),
      ])
      if (!config) throw new Error('App não inicializado.')
      categorias.sort((a, b) => a.ordem - b.ordem)
      return { config, contas, cartoes, categorias, lancamentos: lancamentosGravados, recorrencias: recorrenciasGravadas }
    },

    aoMudar: (ouvinte: () => void) => repo.aoMudar(ouvinte),
  }
}

export type Servicos = ReturnType<typeof criarServicos>
