/**
 * Saldo da conta corrente (3.5).
 *
 * Saldo calculado = saldo inicial + créditos realizados − débitos realizados
 * da conta, a partir da data de início do uso. Previstos e cartão não entram:
 * só o que já saiu ou entrou de fato na conta.
 */
import type { DataISO } from './datas'
import type { Centavos } from './dinheiro'
import type { Configuracao, Lancamento } from './tipos'

type ConfigSaldo = Pick<Configuracao, 'saldoInicial' | 'dataInicio'>

/** +valor para crédito, −valor para débito. */
export function efeitoNoSaldo(l: Lancamento): Centavos {
  return l.tipo === 'credito' ? l.valor : -l.valor
}

/**
 * O lançamento mexe no saldo da conta? Só se for da conta, realizado e não
 * anterior à data de início (o saldo inicial já inclui tudo o que veio antes).
 */
export function afetaSaldo(l: Lancamento, config: ConfigSaldo): boolean {
  return l.meio === 'conta' && l.status === 'realizado' && l.data >= config.dataInicio
}

/** Saldo no começo do dia `data` (sem contar os lançamentos desse dia). */
export function saldoAntesDe(data: DataISO, config: ConfigSaldo, lancamentos: Lancamento[]): Centavos {
  return lancamentos
    .filter((l) => afetaSaldo(l, config) && l.data < data)
    .reduce((saldo, l) => saldo + efeitoNoSaldo(l), config.saldoInicial)
}

/** Saldo considerando todos os lançamentos realizados, inclusive os de hoje. */
export function saldoCalculado(config: ConfigSaldo, lancamentos: Lancamento[]): Centavos {
  return lancamentos
    .filter((l) => afetaSaldo(l, config))
    .reduce((saldo, l) => saldo + efeitoNoSaldo(l), config.saldoInicial)
}

export type Conferencia =
  | { situacao: 'confere'; diferenca: 0 }
  /** O banco tem MENOS que o app: faltam débitos no app. */
  | { situacao: 'faltam-debitos'; diferenca: Centavos }
  /** O banco tem MAIS que o app: faltam créditos no app. */
  | { situacao: 'faltam-creditos'; diferenca: Centavos }

/**
 * Compara o saldo do banco com o do app. Só INFORMA a diferença (sempre
 * positiva); nunca cria lançamento de ajuste — o app é a fonte da verdade.
 */
export function conferirSaldo(saldoBanco: Centavos, saldoApp: Centavos): Conferencia {
  const diferenca = saldoBanco - saldoApp
  if (diferenca === 0) return { situacao: 'confere', diferenca: 0 }
  if (diferenca < 0) return { situacao: 'faltam-debitos', diferenca: -diferenca }
  return { situacao: 'faltam-creditos', diferenca }
}
