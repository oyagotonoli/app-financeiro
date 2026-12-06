/**
 * Entrega de arquivos ao usuário (só existe no navegador, por isso fica na UI).
 *
 * No iPhone, o jeito natural de "salvar um arquivo" é a folha de
 * compartilhamento (Salvar em Arquivos, AirDrop, Mail…). No computador,
 * baixamos o arquivo normalmente.
 */
import type { Aba, Celula } from '../domain/planilha'
import { partes } from '../domain/datas'

export type ResultadoEntrega = 'entregue' | 'cancelado'

export async function entregarArquivo(nome: string, conteudo: Blob): Promise<ResultadoEntrega> {
  const arquivo = new File([conteudo], nome, { type: conteudo.type })
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo] })
      return 'entregue'
    } catch (e) {
      // AbortError = o usuário fechou a folha de compartilhamento.
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelado'
      // Outros erros (ex.: permissão): cai para o download comum.
    }
  }
  const url = URL.createObjectURL(arquivo)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'entregue'
}

/** Converte as células "neutras" do domínio para o formato da biblioteca de Excel. */
function celula(c: Celula) {
  if (c === null || typeof c !== 'object') return c
  if ('reais' in c) return { value: c.reais / 100, type: Number, format: '#,##0.00' } as const
  const p = partes(c.data)
  return { value: new Date(Date.UTC(p.ano, p.mes - 1, p.dia)), type: Date, format: 'dd/mm/yyyy' } as const
}

/**
 * Monta o .xlsx. A biblioteca só é baixada quando o usuário pede a planilha
 * (import dinâmico), então não pesa na abertura do app.
 */
export async function gerarXlsx(abas: Aba[]): Promise<Blob> {
  const { default: escreverXlsx } = await import('write-excel-file/browser')
  return escreverXlsx(
    abas.map((aba) => ({
      sheet: aba.nome,
      stickyRowsCount: 1,
      columns: aba.colunas.map((nome) => ({ width: Math.max(12, nome.length + 2) })),
      data: [aba.colunas.map((nome) => ({ value: nome, fontWeight: 'bold' as const })), ...aba.linhas.map((l) => l.map(celula))],
    })),
  ).toBlob()
}
