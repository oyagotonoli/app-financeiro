/**
 * Backup (5.3): exportar e restaurar. O JSON é a cópia fiel (restaura tudo);
 * a planilha é para ler no Numbers (não volta para o app).
 */
import { lerBackup, montarBackup, type Backup, type DadosBackup } from '../domain/backup'
import { montarAbas, type Aba } from '../domain/planilha'
import type { MomentoISO } from '../domain/tipos'
import type { Repositorio } from '../data/repositorio'
import type { Ambiente } from './ambiente'

export interface ArquivoGerado {
  nome: string
  conteudo: string
}

/** O que a tela mostra antes de pedir "Substituir tudo?". */
export interface ResumoBackup {
  exportadoEm: MomentoISO
  lancamentos: number
  recorrencias: number
  categorias: number
}

export function servicoBackup(repo: Repositorio, amb: Ambiente, aposRestaurar: () => Promise<void>) {
  async function dadosAtuais(): Promise<DadosBackup> {
    const [configuracao, contas, cartoes, categorias, recorrencias, lancamentos] = await Promise.all([
      repo.configuracao.obter(),
      repo.contas.listar(),
      repo.cartoes.listar(),
      repo.categorias.listar(),
      repo.recorrencias.listar(),
      repo.lancamentos.listar(),
    ])
    if (!configuracao) throw new Error('App não inicializado.')
    return { configuracao, contas, cartoes, categorias, recorrencias, lancamentos }
  }

  async function substituir(d: DadosBackup, esperado?: string) {
    await repo.transacao(async () => {
      if (esperado !== undefined && JSON.stringify(await dadosAtuais()) !== esperado)
        throw new Error('Dados locais alterados')
      await Promise.all([
        repo.lancamentos.limpar(),
        repo.recorrencias.limpar(),
        repo.categorias.limpar(),
        repo.cartoes.limpar(),
        repo.contas.limpar(),
      ])
      await repo.contas.salvarVarios(d.contas)
      await repo.cartoes.salvarVarios(d.cartoes)
      await repo.categorias.salvarVarios(d.categorias)
      await repo.recorrencias.salvarVarios(d.recorrencias)
      await repo.lancamentos.salvarVarios(d.lancamentos)
      await repo.configuracao.salvar(d.configuracao)
    })
  }

  return {
    snapshot: () => repo.transacao(dadosAtuais),
    substituir,
    /**
     * Gera o JSON. NÃO marca o backup como feito: a tela chama
     * `registrarBackup` só depois que o arquivo foi salvo/compartilhado
     * (se o usuário cancelar, o lembrete continua valendo).
     */
    async gerarJson(): Promise<ArquivoGerado & { momento: MomentoISO }> {
      const momento = amb.agora()
      const backup = montarBackup(await dadosAtuais(), momento)
      return { nome: `financeiro-backup-${amb.hoje()}.json`, conteudo: JSON.stringify(backup, null, 1), momento }
    },

    async registrarBackup(momento: MomentoISO) {
      const config = await repo.configuracao.obter()
      if (config) await repo.configuracao.salvar({ ...config, ultimoBackupEm: momento })
    },

    /** Conteúdo das abas da planilha; o .xlsx é montado em `planilhaXlsx.ts`. */
    async gerarAbas(): Promise<{ nome: string; abas: Aba[] }> {
      return { nome: `financeiro-${amb.hoje()}.xlsx`, abas: montarAbas(await dadosAtuais(), amb.hoje()) }
    },

    /** Lê e confere o arquivo SEM mexer em nada. Lança ErroBackup se houver problema. */
    ler(texto: string): { backup: Backup; resumo: ResumoBackup } {
      const backup = lerBackup(texto)
      return {
        backup,
        resumo: {
          exportadoEm: backup.exportadoEm,
          lancamentos: backup.dados.lancamentos.length,
          recorrencias: backup.dados.recorrencias.length,
          categorias: backup.dados.categorias.length,
        },
      }
    },

    /**
     * Substitui TUDO pelo conteúdo do backup, numa transação: ou troca tudo,
     * ou (se der erro no meio) não troca nada.
     */
    async restaurar(backup: Backup) {
      const d = backup.dados
      await substituir({ ...d, configuracao: { ...d.configuracao, ultimoBackupEm: backup.exportadoEm } })
      // Um backup antigo pode ter séries que precisam ser estendidas até hoje.
      await aposRestaurar()
    },
  }
}
