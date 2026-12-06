/**
 * As duas rosquinhas da tela inicial (4.1), já com as decisões da revisão.
 *
 * "AGORA (até dia 25)" — só a conta corrente (C1)
 *   Total       = saldo no início do ciclo + créditos REALIZADOS do ciclo (C5)
 *   Fatias      = gastos realizados por categoria
 *               + "Fatura paga (mês)" (C2)
 *               + comprometido: débitos previstos até o fim do ciclo, inclusive
 *                 atrasados (C5), e faturas ainda não pagas que vencem até lá
 *   Disponível  = Total − fatias (pode ser negativo: "Faltam R$ X", C6)
 *
 * "PRÓXIMO SALÁRIO (dia 25)" (C3, C4)
 *   Total       = salário previsto no próximo ciclo
 *   Fatias      = faturas que vencem no próximo ciclo (realizados e previstos),
 *                 por categoria
 *               + débitos previstos da conta no próximo ciclo, por categoria
 *   Livre       = Total − fatias
 *
 * Este módulo devolve só NÚMEROS e identificadores. Cores, textos e o desenho
 * ficam na interface — assim a regra pode ser testada sem tela nenhuma.
 */
import { categoriaPrincipal, mapaDeCategorias } from './categorias'
import { cicloDe, estaNoCiclo, proximoCiclo, type Ciclo } from './ciclo'
import type { DataISO } from './datas'
import type { Centavos } from './dinheiro'
import { resumirFaturas, type ResumoFatura } from './fatura'
import { saldoAntesDe } from './saldo'
import type { Cartao, Categoria, Configuracao, Lancamento, UUID } from './tipos'

export interface EntradaRosquinhas {
  hoje: DataISO
  config: Pick<Configuracao, 'diaSalario' | 'saldoInicial' | 'dataInicio' | 'categoriaSalarioId'>
  cartoes: Cartao[]
  categorias: Categoria[]
  lancamentos: Lancamento[]
}

export interface FatiaCategoria {
  tipo: 'categoria'
  /** Categoria PRINCIPAL (subcategorias já agrupadas). null = sem categoria. */
  categoriaId: UUID | null
  valor: Centavos
  /** Quanto do valor veio de faturas do cartão e quanto de débitos da conta. */
  origem: { fatura: Centavos; conta: Centavos }
}

export type Fatia =
  | FatiaCategoria
  | { tipo: 'fatura-paga'; competencia: string; valor: Centavos }
  | { tipo: 'comprometido'; valor: Centavos }

export interface RosquinhaAgora {
  ciclo: Ciclo
  total: Centavos
  fatias: Fatia[]
  /** Negativo = "Faltam R$ X" (C6). */
  disponivel: Centavos
  /** O que compõe a fatia "comprometido", para exibir em detalhe. */
  comprometido: { debitosPrevistos: Lancamento[]; faturasAPagar: ResumoFatura[] }
  /**
   * Créditos previstos com data até hoje e ainda não confirmados (ex.: salário).
   * NÃO entram no total (C5); servem para o alerta "Salário não confirmado".
   */
  creditosPendentes: Lancamento[]
}

export interface RosquinhaProximo {
  ciclo: Ciclo
  total: Centavos
  fatias: Fatia[]
  /** Negativo = "Faltam R$ X". */
  livre: Centavos
  faturas: ResumoFatura[]
}

/** Previsto com data já passada (aparece como "atrasado" na lista, C5). */
export function estaAtrasado(l: Lancamento, hoje: DataISO): boolean {
  return l.status === 'previsto' && l.data < hoje
}

const soma = (valores: Centavos[]) => valores.reduce((a, b) => a + b, 0)
const valorComSinal = (l: Lancamento) => (l.tipo === 'debito' ? l.valor : -l.valor)

/** Agrupa por categoria principal, separando o que veio do cartão e da conta. */
function fatiasPorCategoria(lancamentos: Lancamento[], categorias: Categoria[]): FatiaCategoria[] {
  const mapa = mapaDeCategorias(categorias)
  const grupos = new Map<UUID | null, { fatura: Centavos; conta: Centavos }>()

  for (const l of lancamentos) {
    const id = categoriaPrincipal(l.categoriaId, mapa)
    const grupo = grupos.get(id) ?? { fatura: 0, conta: 0 }
    if (l.meio === 'cartao') grupo.fatura += valorComSinal(l)
    else grupo.conta += valorComSinal(l)
    grupos.set(id, grupo)
  }

  // "Sem categoria" (ou categoria desconhecida) vai para o fim.
  const ULTIMO = Number.MAX_SAFE_INTEGER
  const ordem = (id: UUID | null) => (id === null ? ULTIMO : (mapa.get(id)?.ordem ?? ULTIMO))
  return [...grupos.entries()]
    .map(([categoriaId, origem]): FatiaCategoria => ({
      tipo: 'categoria',
      categoriaId,
      valor: origem.fatura + origem.conta,
      origem,
    }))
    .filter((f) => f.valor !== 0)
    .sort((a, b) => ordem(a.categoriaId) - ordem(b.categoriaId))
}

export function calcularAgora(e: EntradaRosquinhas): RosquinhaAgora {
  const { config, hoje } = e
  const ciclo = cicloDe(hoje, config.diaSalario)

  // Só conta corrente (C1), e nada antes do início do uso.
  const daConta = e.lancamentos.filter((l) => l.meio === 'conta' && l.data >= config.dataInicio)
  const realizadosNoCiclo = daConta.filter((l) => l.status === 'realizado' && estaNoCiclo(l.data, ciclo))

  const creditos = soma(realizadosNoCiclo.filter((l) => l.tipo === 'credito').map((l) => l.valor))
  const total = saldoAntesDe(ciclo.inicio, config, e.lancamentos) + creditos

  const debitosRealizados = realizadosNoCiclo.filter((l) => l.tipo === 'debito')
  const gastos = fatiasPorCategoria(
    debitosRealizados.filter((l) => !l.pagamentoDeFatura),
    e.categorias,
  )

  // Pagamentos de fatura: uma fatia cinza por fatura (C2).
  const pagasPorCompetencia = new Map<string, Centavos>()
  for (const l of debitosRealizados) {
    if (!l.pagamentoDeFatura) continue
    const c = l.pagamentoDeFatura.competencia
    pagasPorCompetencia.set(c, (pagasPorCompetencia.get(c) ?? 0) + l.valor)
  }
  const faturasPagas: Fatia[] = [...pagasPorCompetencia.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([competencia, valor]) => ({ tipo: 'fatura-paga', competencia, valor }))

  // Comprometido: débitos previstos até o fim do ciclo, inclusive atrasados (C5)…
  const debitosPrevistos = daConta.filter(
    (l) => l.status === 'previsto' && l.tipo === 'debito' && l.data <= ciclo.fim && !l.pagamentoDeFatura,
  )
  // …e faturas não pagas que vencem até o fim do ciclo (C3).
  const faturasAPagar = resumirFaturas(e.lancamentos, e.cartoes).filter(
    (f) => !f.pagamento && f.vencimento <= ciclo.fim && f.total > 0,
  )
  const valorComprometido =
    soma(debitosPrevistos.map((l) => l.valor)) + soma(faturasAPagar.map((f) => f.total))

  const fatias: Fatia[] = [...gastos, ...faturasPagas]
  if (valorComprometido > 0) fatias.push({ tipo: 'comprometido', valor: valorComprometido })

  return {
    ciclo,
    total,
    fatias,
    disponivel: total - soma(fatias.map((f) => f.valor)),
    comprometido: { debitosPrevistos, faturasAPagar },
    creditosPendentes: daConta.filter((l) => l.status === 'previsto' && l.tipo === 'credito' && l.data <= hoje),
  }
}

export function calcularProximoSalario(e: EntradaRosquinhas): RosquinhaProximo {
  const { config } = e
  const ciclo = proximoCiclo(cicloDe(e.hoje, config.diaSalario), config.diaSalario)
  const daConta = e.lancamentos.filter((l) => l.meio === 'conta' && estaNoCiclo(l.data, ciclo))

  const total = soma(
    daConta
      .filter((l) => l.tipo === 'credito' && config.categoriaSalarioId !== null && l.categoriaId === config.categoriaSalarioId)
      .map((l) => l.valor),
  )

  // Faturas que vencem no próximo ciclo e ainda não foram pagas (C3, C4).
  const faturas = resumirFaturas(e.lancamentos, e.cartoes).filter(
    (f) => !f.pagamento && estaNoCiclo(f.vencimento, ciclo),
  )
  // Débitos previstos da conta no próximo ciclo. Recorrências no cartão
  // entram só pela fatura (C4), por isso aqui é só `meio === 'conta'`.
  const debitosPrevistos = daConta.filter(
    (l) => l.status === 'previsto' && l.tipo === 'debito' && !l.pagamentoDeFatura,
  )

  const fatias = fatiasPorCategoria([...faturas.flatMap((f) => f.lancamentos), ...debitosPrevistos], e.categorias)

  return { ciclo, total, fatias, livre: total - soma(fatias.map((f) => f.valor)), faturas }
}
