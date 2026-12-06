/**
 * Recorrências e parcelamentos (3.4).
 *
 * Uma Recorrencia é o "molde" da série; os lançamentos previstos de cada mês
 * são gerados a partir dele e gravados como lançamentos comuns (com
 * `recorrenciaId` e `numeroOcorrencia`). Assim cada ocorrência pode ser
 * confirmada ou editada sozinha ("só esta").
 *
 * - fixa:      mesmo valor todo mês; data final opcional (gerada até 12 meses à frente)
 * - variavel:  valor muda mês a mês; data final obrigatória
 * - parcelada: N parcelas, TODAS geradas de uma vez ("3/10")
 */
import { adicionarMeses, dataNoMes, partes, type DataISO } from './datas'
import type { Centavos } from './dinheiro'
import { statusPadrao, type Carimbo, type DadosLancamento } from './lancamento'
import type { Lancamento, MomentoISO, Recorrencia, UUID } from './tipos'

/** Até onde as séries sem fim (ou com fim distante) são geradas: 12 meses à frente. */
export const HORIZONTE_MESES = 12

export type Repeticao =
  | { tipo: 'nenhuma' }
  | {
      tipo: 'recorrente'
      /** true = variável (valor muda); false = fixa. */
      valorVaria: boolean
      /** Data limite (inclusive). Obrigatória se valorVaria. */
      ate: DataISO | null
    }
  | {
      tipo: 'parcelado'
      totalParcelas: number
      /** Parcela da data informada (L1). 1 para compra nova. */
      parcelaAtual: number
      /** O valor digitado é o total da compra ou o valor de cada parcela (L2)? */
      valorInformado: 'total' | 'parcela'
    }

/**
 * Divide um total em N parcelas inteiras; os centavos que sobram vão na 1ª (L2).
 * R$ 10,00 em 3x → 3,34 + 3,33 + 3,33.
 */
export function dividirEmParcelas(total: Centavos, n: number): { primeira: Centavos; demais: Centavos } {
  const demais = Math.floor(total / n)
  return { primeira: total - demais * (n - 1), demais }
}

export function validarRepeticao(rep: Repeticao, dataInicio: DataISO): string[] {
  const erros: string[] = []
  if (rep.tipo === 'recorrente') {
    if (rep.valorVaria && !rep.ate) erros.push('Recorrência variável precisa de data final.')
    if (rep.ate && rep.ate < dataInicio) erros.push('A data final é anterior à primeira ocorrência.')
  }
  if (rep.tipo === 'parcelado') {
    if (!Number.isInteger(rep.totalParcelas) || rep.totalParcelas < 2 || rep.totalParcelas > 120)
      erros.push('Número de parcelas deve ser de 2 a 120.')
    else if (!Number.isInteger(rep.parcelaAtual) || rep.parcelaAtual < 1 || rep.parcelaAtual > rep.totalParcelas)
      erros.push(`Parcela atual deve ser de 1 a ${rep.totalParcelas}.`)
  }
  return erros
}

/** Data da ocorrência de índice k (0 = primeira). */
export function dataDaOcorrencia(r: Pick<Recorrencia, 'dataInicio' | 'dia'>, k: number): DataISO {
  const p = partes(r.dataInicio)
  return dataNoMes(p.ano, p.mes + k, r.dia)
}

/** Número exibido: posição da parcela (parcelaInicial + k) ou mês da série (k + 1). */
function numeroDa(r: Recorrencia, k: number): number {
  return r.tipoRecorrencia === 'parcelada' ? (r.parcelaInicial ?? 1) + k : k + 1
}

function ocorrencia(r: Recorrencia, k: number, valor: Centavos, status: Lancamento['status'], c: Carimbo): Lancamento {
  const meio = r.meio === 'conta' ? { meio: 'conta' as const, contaId: r.contaId } : { meio: 'cartao' as const, cartaoId: r.cartaoId }
  return {
    ...meio,
    id: c.id,
    criadoEm: c.agora,
    atualizadoEm: c.agora,
    data: dataDaOcorrencia(r, k),
    descricao: r.descricao,
    valor,
    tipo: r.tipo,
    categoriaId: r.categoriaId,
    status,
    observacao: null,
    recorrenciaId: r.id,
    numeroOcorrencia: numeroDa(r, k),
    pagamentoDeFatura: null,
    repetidoDeId: null,
  }
}

/**
 * Cria a série a partir do formulário. A primeira ocorrência usa o status
 * escolhido no formulário; as demais são realizadas se a data já passou
 * (ex.: parcelas antigas) e previstas se é futura.
 */
export function criarSerie(
  dados: DadosLancamento,
  rep: Exclude<Repeticao, { tipo: 'nenhuma' }>,
  hoje: DataISO,
  carimbo: () => Carimbo,
): { recorrencia: Recorrencia; lancamentos: Lancamento[] } {
  const c = carimbo()
  const dia = partes(dados.data).dia
  const meio = dados.meio === 'conta' ? { meio: 'conta' as const, contaId: dados.contaId } : { meio: 'cartao' as const, cartaoId: dados.cartaoId }

  let valorPrimeira = dados.valor
  let valorDemais = dados.valor
  let quantidade: number
  let recorrencia: Recorrencia

  const base = {
    ...meio,
    id: c.id,
    criadoEm: c.agora,
    atualizadoEm: c.agora,
    descricao: dados.descricao.trim(),
    tipo: dados.tipo,
    categoriaId: dados.categoriaId,
    dataInicio: dados.data,
    dia,
    ocorrenciasGeradas: 0,
  }

  if (rep.tipo === 'parcelado') {
    if (rep.valorInformado === 'total') {
      const div = dividirEmParcelas(dados.valor, rep.totalParcelas)
      valorDemais = div.demais
      // A sobra só vai para a 1ª parcela se ela estiver entre as geradas.
      valorPrimeira = rep.parcelaAtual === 1 ? div.primeira : div.demais
    }
    quantidade = rep.totalParcelas - rep.parcelaAtual + 1
    recorrencia = {
      ...base,
      tipoRecorrencia: 'parcelada',
      valor: valorDemais,
      dataFim: null,
      totalParcelas: rep.totalParcelas,
      parcelaInicial: rep.parcelaAtual,
    }
    recorrencia.dataFim = dataDaOcorrencia(recorrencia, quantidade - 1)
  } else {
    recorrencia = {
      ...base,
      tipoRecorrencia: rep.valorVaria ? 'variavel' : 'fixa',
      valor: dados.valor,
      dataFim: rep.ate,
      totalParcelas: null,
      parcelaInicial: null,
    }
    quantidade = 0 // calculada pela data limite em estenderSerie
  }

  const lancamentos: Lancamento[] = []
  const limite = limiteDeGeracao(recorrencia, hoje)
  const continuar = (k: number) =>
    rep.tipo === 'parcelado' ? k < quantidade : k === 0 || dataDaOcorrencia(recorrencia, k) <= limite
  for (let k = 0; continuar(k); k++) {
    const status = k === 0 ? dados.status : statusPadrao(dataDaOcorrencia(recorrencia, k), hoje)
    const l = ocorrencia(recorrencia, k, k === 0 ? valorPrimeira : valorDemais, status, carimbo())
    if (k === 0 && dados.observacao?.trim()) l.observacao = dados.observacao.trim()
    lancamentos.push(l)
  }
  recorrencia.ocorrenciasGeradas = lancamentos.length
  return { recorrencia, lancamentos }
}

/** Gera até a data final ou até o horizonte de 12 meses, o que vier primeiro. */
function limiteDeGeracao(r: Recorrencia, hoje: DataISO): DataISO {
  const horizonte = adicionarMeses(hoje, HORIZONTE_MESES)
  return r.dataFim && r.dataFim < horizonte ? r.dataFim : horizonte
}

/**
 * Continua uma série sem fim conforme o tempo passa (chamado ao abrir o app).
 * Novas ocorrências entram como previstas, com o valor atual do molde.
 */
export function estenderSerie(
  r: Recorrencia,
  hoje: DataISO,
  carimbo: () => Carimbo,
): { recorrencia: Recorrencia; novos: Lancamento[] } {
  if (r.tipoRecorrencia === 'parcelada') return { recorrencia: r, novos: [] }
  const limite = limiteDeGeracao(r, hoje)
  const novos: Lancamento[] = []
  let k = r.ocorrenciasGeradas
  while (dataDaOcorrencia(r, k) <= limite) {
    novos.push(ocorrencia(r, k, r.valor, 'previsto', carimbo()))
    k++
  }
  return { recorrencia: novos.length ? { ...r, ocorrenciasGeradas: k } : r, novos }
}

/** Ocorrências da série a partir desta (inclusive) que ainda podem mudar (L5). */
export function previstasDaquiEmDiante(serie: Lancamento[], alvo: Lancamento): Lancamento[] {
  return serie.filter(
    (l) =>
      l.recorrenciaId === alvo.recorrenciaId &&
      l.status === 'previsto' &&
      (l.numeroOcorrencia ?? 0) >= (alvo.numeroOcorrencia ?? 0),
  )
}

/**
 * "Esta e as próximas": aplica o formulário à ocorrência escolhida e às
 * próximas PREVISTAS. Realizadas nunca mudam (L5). Se o dia mudou, as
 * próximas passam a usar o novo dia, cada uma no seu próprio mês.
 *
 * O status do formulário vale só para a ocorrência escolhida.
 */
export function aplicarEstaEProximas(
  r: Recorrencia,
  serie: Lancamento[],
  alvo: Lancamento,
  dados: DadosLancamento,
  agora: MomentoISO,
): { recorrencia: Recorrencia; alterados: Lancamento[] } {
  const novoDia = partes(dados.data).dia
  const meio = dados.meio === 'conta' ? { meio: 'conta' as const, contaId: dados.contaId } : { meio: 'cartao' as const, cartaoId: dados.cartaoId }
  const comuns = {
    descricao: dados.descricao.trim(),
    valor: dados.valor,
    tipo: dados.tipo,
    categoriaId: dados.categoriaId,
  }

  const alvos = alvo.status === 'realizado' ? [alvo, ...previstasDaquiEmDiante(serie, alvo).filter((l) => l.id !== alvo.id)] : previstasDaquiEmDiante(serie, alvo)
  const alterados = alvos.map((l): Lancamento => {
    const { contaId: _c, cartaoId: _k, ...semMeio } = l as Lancamento & { contaId?: UUID; cartaoId?: UUID }
    if (l.id === alvo.id) {
      return { ...semMeio, ...meio, ...comuns, data: dados.data, status: dados.status, observacao: dados.observacao?.trim() || null, atualizadoEm: agora }
    }
    const p = partes(l.data)
    return { ...semMeio, ...meio, ...comuns, data: dataNoMes(p.ano, p.mes, novoDia), atualizadoEm: agora }
  })

  const { contaId: _c, cartaoId: _k, ...rSemMeio } = r as Recorrencia & { contaId?: UUID; cartaoId?: UUID }
  return { recorrencia: { ...rSemMeio, ...meio, ...comuns, dia: novoDia, atualizadoEm: agora }, alterados }
}

/**
 * "Excluir esta e as próximas": remove as previstas desta em diante e encerra
 * a série na véspera desta ocorrência (não gera mais nada).
 */
export function encerrarSerie(
  r: Recorrencia,
  serie: Lancamento[],
  alvo: Lancamento,
  agora: MomentoISO,
): { recorrencia: Recorrencia; idsParaExcluir: UUID[] } {
  const ids = new Set(previstasDaquiEmDiante(serie, alvo).map((l) => l.id))
  ids.add(alvo.id)
  const anterior = serie
    .filter((l) => !ids.has(l.id) && l.recorrenciaId === r.id)
    .map((l) => l.data)
    .sort()
    .at(-1)
  // Sem ocorrências restantes: o fim fica antes do início (série vazia).
  const dataFim = anterior ?? adicionarMeses(r.dataInicio, -1)
  return { recorrencia: { ...r, dataFim, atualizadoEm: agora }, idsParaExcluir: [...ids] }
}

/**
 * L4: ao confirmar uma ocorrência de série VARIÁVEL com valor novo, as
 * próximas previstas que ainda tinham o valor antigo do molde passam a usar o
 * valor confirmado. As que o usuário ajustou à mão ("só esta") ficam como estão.
 */
export function propagarValorConfirmado(
  r: Recorrencia,
  serie: Lancamento[],
  confirmado: Lancamento,
  agora: MomentoISO,
): { recorrencia: Recorrencia; alterados: Lancamento[] } | null {
  if (r.tipoRecorrencia !== 'variavel' || confirmado.valor === r.valor) return null
  const alterados = serie
    .filter(
      (l) =>
        l.recorrenciaId === r.id &&
        l.status === 'previsto' &&
        (l.numeroOcorrencia ?? 0) > (confirmado.numeroOcorrencia ?? 0) &&
        l.valor === r.valor,
    )
    .map((l) => ({ ...l, valor: confirmado.valor, atualizadoEm: agora }))
  return { recorrencia: { ...r, valor: confirmado.valor, atualizadoEm: agora }, alterados }
}

/** "3/10" para parcelas; null para o resto. */
export function rotuloParcela(l: Lancamento, r: Recorrencia | undefined): string | null {
  if (!r || r.tipoRecorrencia !== 'parcelada' || l.numeroOcorrencia === null) return null
  return `${l.numeroOcorrencia}/${r.totalParcelas}`
}
