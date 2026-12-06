/**
 * Ciclo = do dia do salário de um mês até a véspera do salário do mês seguinte
 * (padrão: 25/11 a 24/12). Todas as visões do app giram em torno do ciclo (3.2).
 */
import { adicionarDias, dataNoMes, partes, type DataISO } from './datas'

export interface Ciclo {
  inicio: DataISO
  /** Último dia do ciclo (inclusive). */
  fim: DataISO
}

function cicloQueComecaEm(inicio: DataISO, diaSalario: number): Ciclo {
  const p = partes(inicio)
  const proximoInicio = dataNoMes(p.ano, p.mes + 1, diaSalario)
  return { inicio, fim: adicionarDias(proximoInicio, -1) }
}

/** O ciclo ao qual uma data pertence. */
export function cicloDe(data: DataISO, diaSalario: number): Ciclo {
  const p = partes(data)
  const salarioDesteMes = dataNoMes(p.ano, p.mes, diaSalario)
  const inicio = data >= salarioDesteMes ? salarioDesteMes : dataNoMes(p.ano, p.mes - 1, diaSalario)
  return cicloQueComecaEm(inicio, diaSalario)
}

export function proximoCiclo(ciclo: Ciclo, diaSalario: number): Ciclo {
  return cicloQueComecaEm(adicionarDias(ciclo.fim, 1), diaSalario)
}

export function estaNoCiclo(data: DataISO, ciclo: Ciclo): boolean {
  return data >= ciclo.inicio && data <= ciclo.fim
}
