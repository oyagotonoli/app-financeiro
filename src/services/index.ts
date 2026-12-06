/**
 * Ponto único de entrada das telas para os dados. Junta o repositório escolhido
 * (local, memória ou, no futuro, nuvem) com os casos de uso.
 */
import type { Cartao, Categoria, Configuracao, Conta, Lancamento } from '../domain/tipos'
import type { Repositorio } from '../data/repositorio'
import type { Ambiente } from './ambiente'
import { carregarDadosExemplo } from './exemplo'
import { garantirDadosIniciais } from './inicializacao'
import { servicoLancamentos } from './lancamentos'

/** Tudo o que as telas precisam para desenhar, carregado de uma vez. */
export interface Dados {
  config: Configuracao
  contas: Conta[]
  cartoes: Cartao[]
  categorias: Categoria[]
  lancamentos: Lancamento[]
}

export function criarServicos(repo: Repositorio, amb: Ambiente) {
  return {
    ambiente: amb,
    lancamentos: servicoLancamentos(repo, amb),

    inicializar: () => garantirDadosIniciais(repo, amb),
    carregarDadosExemplo: () => carregarDadosExemplo(repo, amb),

    async carregar(): Promise<Dados> {
      const [config, contas, cartoes, categorias, lancamentos] = await Promise.all([
        repo.configuracao.obter(),
        repo.contas.listar(),
        repo.cartoes.listar(),
        repo.categorias.listar(),
        repo.lancamentos.listar(),
      ])
      if (!config) throw new Error('App não inicializado.')
      categorias.sort((a, b) => a.ordem - b.ordem)
      return { config, contas, cartoes, categorias, lancamentos }
    },

    aoMudar: (ouvinte: () => void) => repo.aoMudar(ouvinte),
  }
}

export type Servicos = ReturnType<typeof criarServicos>
