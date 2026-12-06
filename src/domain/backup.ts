/**
 * Backup em JSON (5.3): a cópia FIEL de todos os dados, usada para restaurar.
 *
 * O arquivo leva um "carimbo" (formato + versão). Se um dia o modelo de dados
 * mudar, a versão diz ao app como converter um backup antigo.
 */
import { partes, type DataISO } from './datas'
import type { Cartao, Categoria, Configuracao, Conta, Lancamento, MomentoISO, Recorrencia } from './tipos'

export const FORMATO_BACKUP = 'app-financeiro'
export const VERSAO_BACKUP = 1
/** Dias sem backup até o app lembrar (4.5). */
export const DIAS_LEMBRETE_BACKUP = 7

export interface DadosBackup {
  configuracao: Configuracao
  contas: Conta[]
  cartoes: Cartao[]
  categorias: Categoria[]
  recorrencias: Recorrencia[]
  lancamentos: Lancamento[]
}

export interface Backup {
  formato: typeof FORMATO_BACKUP
  versao: number
  exportadoEm: MomentoISO
  dados: DadosBackup
}

export function montarBackup(dados: DadosBackup, agora: MomentoISO): Backup {
  return {
    formato: FORMATO_BACKUP,
    versao: VERSAO_BACKUP,
    exportadoEm: agora,
    // A cópia já sai marcada com a data deste backup.
    dados: { ...dados, configuracao: { ...dados.configuracao, ultimoBackupEm: agora } },
  }
}

export class ErroBackup extends Error {}

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function lista(dados: Record<string, unknown>, nome: keyof DadosBackup): Record<string, unknown>[] {
  const v = dados[nome]
  if (!Array.isArray(v)) throw new ErroBackup(`O arquivo não tem a lista "${nome}".`)
  v.forEach((item, i) => {
    if (!ehObjeto(item) || typeof item.id !== 'string' || item.id === '')
      throw new ErroBackup(`Item ${i + 1} de "${nome}" está sem identificador.`)
  })
  return v as Record<string, unknown>[]
}

/**
 * Lê e confere um arquivo de backup ANTES de qualquer dado ser apagado.
 * Qualquer problema vira uma mensagem clara, e os dados atuais ficam intactos.
 */
export function lerBackup(texto: string): Backup {
  let bruto: unknown
  try {
    bruto = JSON.parse(texto)
  } catch {
    throw new ErroBackup('O arquivo não é um JSON válido.')
  }
  if (!ehObjeto(bruto) || bruto.formato !== FORMATO_BACKUP)
    throw new ErroBackup('Este arquivo não é um backup deste app.')
  if (typeof bruto.versao !== 'number' || bruto.versao > VERSAO_BACKUP)
    throw new ErroBackup('Backup feito por uma versão mais nova do app. Atualize o app e tente de novo.')
  if (!ehObjeto(bruto.dados)) throw new ErroBackup('O arquivo não tem dados.')

  const d = bruto.dados
  if (!ehObjeto(d.configuracao) || typeof d.configuracao.diaSalario !== 'number')
    throw new ErroBackup('O arquivo não tem a configuração.')
  lista(d, 'contas')
  lista(d, 'cartoes')
  lista(d, 'categorias')
  lista(d, 'recorrencias')
  lista(d, 'lancamentos').forEach((l, i) => {
    try {
      partes(l.data as DataISO)
    } catch {
      throw new ErroBackup(`Lançamento ${i + 1} tem data inválida.`)
    }
    if (!Number.isInteger(l.valor) || (l.valor as number) <= 0)
      throw new ErroBackup(`Lançamento ${i + 1} tem valor inválido.`)
  })

  return bruto as unknown as Backup
}

/**
 * Quantos dias desde o último backup (null = nunca fez). Recebe a DATA LOCAL do
 * backup (a tela converte o momento, que é em UTC: 22h de Brasília já é o dia
 * seguinte em UTC).
 */
export function diasDesdeBackup(ultimoBackup: DataISO | null, hoje: DataISO): number | null {
  if (!ultimoBackup) return null
  const [a, b] = [ultimoBackup, hoje].map((d) => {
    const p = partes(d)
    return Date.UTC(p.ano, p.mes - 1, p.dia)
  })
  return Math.round((b! - a!) / 86_400_000)
}

/**
 * Mostrar o lembrete? Só se já houver dados para perder e o último backup
 * tiver mais de 7 dias (ou nunca tiver sido feito).
 */
export function precisaLembrarBackup(ultimoBackup: DataISO | null, hoje: DataISO, temDados: boolean): boolean {
  if (!temDados) return false
  const dias = diasDesdeBackup(ultimoBackup, hoje)
  return dias === null || dias > DIAS_LEMBRETE_BACKUP
}
