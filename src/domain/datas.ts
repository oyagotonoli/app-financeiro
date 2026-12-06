/**
 * Datas do app são textos "AAAA-MM-DD" (ex.: "2026-12-25").
 *
 * Por quê não usar o objeto Date do JavaScript direto: um Date sempre carrega
 * hora e fuso. "25/12 à meia-noite" em São Paulo é "25/12 03:00" em UTC, e um
 * cálculo descuidado faz o lançamento "voltar" para o dia 24 — trocando a
 * fatura ou o ciclo dele. Com texto puro, 25/12 é sempre 25/12.
 *
 * Bônus: nesse formato, comparar textos ("2026-12-05" < "2026-12-25") dá o
 * mesmo resultado que comparar datas.
 */
export type DataISO = string

export interface PartesData {
  ano: number
  /** 1 a 12 */
  mes: number
  dia: number
}

const FORMATO = /^(\d{4})-(\d{2})-(\d{2})$/

export function partes(data: DataISO): PartesData {
  const m = FORMATO.exec(data)
  if (!m) throw new Error(`Data inválida (esperado AAAA-MM-DD): "${data}"`)
  const p = { ano: Number(m[1]), mes: Number(m[2]), dia: Number(m[3]) }
  if (p.mes < 1 || p.mes > 12 || p.dia < 1 || p.dia > diasNoMes(p.ano, p.mes)) {
    throw new Error(`Data inexistente: "${data}"`)
  }
  return p
}

/** Aceita mês fora de 1..12 (ex.: 13 vira janeiro do ano seguinte; 0 vira dezembro do anterior). */
function normalizarMes(ano: number, mes: number): { ano: number; mes: number } {
  const total = ano * 12 + (mes - 1)
  return { ano: Math.floor(total / 12), mes: (((total % 12) + 12) % 12) + 1 }
}

export function diasNoMes(ano: number, mes: number): number {
  // Dia 0 do mês seguinte = último dia deste mês. Em UTC para não depender do fuso.
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate()
}

function montar(ano: number, mes: number, dia: number): DataISO {
  return `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

/**
 * O dia `dia` do mês informado. Se o dia não existir no mês (31 em fevereiro),
 * usa o último dia do mês (decisão L7).
 */
export function dataNoMes(ano: number, mes: number, dia: number): DataISO {
  const n = normalizarMes(ano, mes)
  return montar(n.ano, n.mes, Math.min(dia, diasNoMes(n.ano, n.mes)))
}

export function adicionarDias(data: DataISO, dias: number): DataISO {
  const p = partes(data)
  const d = new Date(Date.UTC(p.ano, p.mes - 1, p.dia + dias))
  return montar(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
}

/** Soma meses mantendo o dia; se não existir, usa o último dia do mês (31/01 + 1 mês = 28/02). */
export function adicionarMeses(data: DataISO, meses: number): DataISO {
  const p = partes(data)
  return dataNoMes(p.ano, p.mes + meses, p.dia)
}

/** "2026-12-25" → "2026-12" */
export function mesDe(data: DataISO): string {
  partes(data)
  return data.slice(0, 7)
}

/** "2026-12-25" → "25/12" */
export function formatarDataCurta(data: DataISO): string {
  const p = partes(data)
  return `${String(p.dia).padStart(2, '0')}/${String(p.mes).padStart(2, '0')}`
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** "2026-12" → "dez" */
export function nomeDoMes(competencia: string): string {
  return MESES[Number(competencia.slice(5, 7)) - 1] ?? competencia
}

/** 0 = domingo … 6 = sábado */
export function diaDaSemana(data: DataISO): number {
  const p = partes(data)
  return new Date(Date.UTC(p.ano, p.mes - 1, p.dia)).getUTCDay()
}

/** A data de hoje no fuso do aparelho. Única função "impura" deste arquivo. */
export function hojeLocal(agora: Date = new Date()): DataISO {
  return montar(agora.getFullYear(), agora.getMonth() + 1, agora.getDate())
}
