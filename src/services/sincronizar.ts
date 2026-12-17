import { lerBackup, type DadosBackup } from '../domain/backup'
import { partes } from '../domain/datas'
import { calcularAgora, calcularProximoSalario } from '../domain/rosquinhas'

export type Versao = { revisao: string; conteudo: string; atualizado_em: string }
export type Base = { dono: string; hash: string; revisao: string }
export interface Remoto {
  obter(): Promise<Versao | null>
  publicar(conteudo: string, revisao: string | null): Promise<Versao>
}
interface Local {
  snapshot(): Promise<DadosBackup>
  substituir(d: DadosBackup, esperado: string): Promise<void>
}
export type Escolha = { usar: 'local' | 'remoto'; hash: string; revisao: string | null }
export type Resultado =
  { base: Base } | { hash: string; remoto: Versao | null; local: DadosBackup; nuvem?: DadosBackup }

export function validarCopia(texto: string) {
  const envelope = lerBackup(texto)
  const d = envelope.dados
  const c = d.configuracao
  const dia = (v: number) => Number.isInteger(v) && v >= 1 && v <= 31
  const erro = () => {
    throw new Error('Cópia incompatível')
  }
  if (
    envelope.versao !== 1 ||
    !c.id ||
    !dia(c.diaSalario) ||
    !Number.isSafeInteger(c.saldoInicial) ||
    !d.contas.length ||
    !d.cartoes.length
  )
    erro()
  partes(c.dataInicio)
  for (const itens of [d.contas, d.cartoes, d.categorias, d.lancamentos, d.recorrencias])
    if (new Set(itens.map((i) => i.id)).size !== itens.length) erro()
  for (const t of d.cartoes)
    if (!dia(t.diaVencimento) || !dia(t.diaFechamento) || !d.contas.some((a) => a.id === t.contaPagamentoId)) erro()
  for (const cat of d.categorias)
    if (
      typeof cat.nome !== 'string' ||
      (cat.categoriaPaiId !== null &&
        !d.categorias.some((p) => p.id === cat.categoriaPaiId && p.categoriaPaiId === null))
    )
      erro()
  for (const l of [...d.lancamentos, ...d.recorrencias]) {
    if (
      typeof l.descricao !== 'string' ||
      !Number.isSafeInteger(l.valor) ||
      l.valor <= 0 ||
      !['debito', 'credito'].includes(l.tipo)
    )
      erro()
    if (
      l.meio === 'conta'
        ? !d.contas.some((a) => a.id === l.contaId)
        : l.meio !== 'cartao' || !d.cartoes.some((t) => t.id === l.cartaoId)
    )
      erro()
  }
  for (const l of d.lancamentos) if (!['realizado', 'previsto'].includes(l.status)) erro()
  for (const r of d.recorrencias) {
    partes(r.dataInicio)
    if (!dia(r.dia) || !Number.isSafeInteger(r.ocorrenciasGeradas) || r.ocorrenciasGeradas < 0) erro()
  }
  const entrada = { ...d, config: c, hoje: c.dataInicio }
  calcularAgora(entrada)
  calcularProximoSalario(entrada)
  return d
}

async function assinatura(texto: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
  return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('')
}

// Revisão condicional no servidor e comparação dentro da transação no aparelho.
export async function sincronizar(
  dono: string,
  base: Base | null,
  local: Local,
  api: Remoto,
  escolha?: Escolha,
): Promise<Resultado> {
  if (base && base.dono !== dono) throw new Error('Conta diferente')
  const dados = await local.snapshot()
  const texto = JSON.stringify(dados)
  const hash = await assinatura(texto)
  const remoto = await api.obter()
  const nuvem = remoto ? validarCopia(remoto.conteudo) : undefined
  const revisao = remoto?.revisao ?? null
  const igual = nuvem && JSON.stringify(nuvem) === texto
  const decisao = escolha?.hash === hash && escolha.revisao === revisao ? escolha.usar : undefined
  if (base && igual && remoto) return { base: { dono, hash, revisao: remoto.revisao } }
  if (decisao === 'local' || (!escolha && base && revisao === base.revisao)) {
    const conteudo = JSON.stringify({ formato: 'app-financeiro', versao: 1, dados })
    validarCopia(conteudo)
    const salvo = await api.publicar(conteudo, revisao)
    return { base: { dono, hash, revisao: salvo.revisao } }
  }
  if (remoto && nuvem && (decisao === 'remoto' || (!escolha && base?.hash === hash))) {
    await local.substituir(nuvem, texto)
    return { base: { dono, hash: await assinatura(JSON.stringify(nuvem)), revisao: remoto.revisao } }
  }
  return { local: dados, hash, remoto, nuvem }
}
