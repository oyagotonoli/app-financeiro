/**
 * Dados de exemplo da seção 9, gerados em torno do ciclo ATUAL (seja qual for
 * o dia em que o app é aberto). Servem para ver as rosquinhas com números
 * realistas. Só é oferecido quando não há nenhum lançamento.
 *
 * Datas até hoje entram como realizadas; datas futuras, como previstas.
 * Recorrências de verdade (com "3/10" e "esta e as próximas") chegam na etapa 4;
 * aqui são lançamentos soltos.
 */
import { cicloDe, estaNoCiclo, proximoCiclo, type Ciclo } from '../domain/ciclo'
import { adicionarDias, dataNoMes, diaDaSemana, partes, type DataISO } from '../domain/datas'
import { criarLancamento, statusPadrao } from '../domain/lancamento'
import type { Lancamento } from '../domain/tipos'
import type { Repositorio } from '../data/repositorio'
import type { Ambiente } from './ambiente'

/** A data com esse dia do mês que cai dentro do ciclo. */
function diaNoCiclo(ciclo: Ciclo, dia: number): DataISO {
  const p = partes(ciclo.inicio)
  const candidata = dataNoMes(p.ano, p.mes, dia)
  return estaNoCiclo(candidata, ciclo) ? candidata : dataNoMes(p.ano, p.mes + 1, dia)
}

export async function carregarDadosExemplo(repo: Repositorio, amb: Ambiente): Promise<void> {
  const hoje = amb.hoje()
  const [config, contas, cartoes, categorias] = await Promise.all([
    repo.configuracao.obter(),
    repo.contas.listar(),
    repo.cartoes.listar(),
    repo.categorias.listar(),
  ])
  if (!config) throw new Error('App não inicializado.')
  const conta = contas[0]!
  const cartao = cartoes[0]!
  const cat = (nome: string) => {
    const c = categorias.find((x) => x.nome === nome)
    if (!c) throw new Error(`Categoria "${nome}" não existe mais.`)
    return c.id
  }

  const atual = cicloDe(hoje, config.diaSalario)
  const proximo = proximoCiclo(atual, config.diaSalario)
  const novos: Lancamento[] = []

  const lancar = (
    meio: 'conta' | 'cartao',
    data: DataISO,
    descricao: string,
    valor: number,
    categoria: string,
    tipo: 'debito' | 'credito' = 'debito',
  ) => {
    const m = meio === 'conta' ? { meio, contaId: conta.id } : { meio, cartaoId: cartao.id }
    novos.push(
      criarLancamento(
        { ...m, data, descricao, valor, tipo, categoriaId: cat(categoria), status: statusPadrao(data, hoje), observacao: null },
        { id: amb.gerarId(), agora: amb.agora() },
      ),
    )
  }

  for (const ciclo of [atual, proximo]) {
    lancar('conta', ciclo.inicio, 'Salário', 598618, 'Salário', 'credito')
    lancar('conta', diaNoCiclo(ciclo, 5), 'Trisul — entrada do apartamento', 157424, 'Entrada (Trisul)')
    lancar('conta', diaNoCiclo(ciclo, 20), 'Caixa — evolução de obra', 120000, 'Evolução de obra (Caixa)')
  }

  // Cartão: fatura do ciclo atual (paga com o próximo salário).
  lancar('cartao', diaNoCiclo(atual, 1), 'Adestrador', 48000, 'Adestrador')
  lancar('cartao', diaNoCiclo(atual, 2), 'Geladeira 1/10', 45000, 'Parcelas')
  lancar('cartao', diaNoCiclo(atual, 2), 'Parcela 2/12', 5242, 'Parcelas')
  lancar('cartao', diaNoCiclo(atual, 2), 'Parcela 1/6', 9219, 'Parcelas')
  lancar('cartao', diaNoCiclo(atual, 15), 'Assinaturas', 15000, 'Assinaturas')
  lancar('cartao', diaNoCiclo(atual, 8), 'Jantar', 18500, 'Comida e rolês')

  // Commute: Uber + ônibus de segunda a quinta, até hoje.
  for (let d = atual.inicio; d <= hoje && d <= atual.fim; d = adicionarDias(d, 1)) {
    const semana = diaDaSemana(d)
    if (semana >= 1 && semana <= 4) lancar('conta', d, 'Uber + ônibus', 2270, 'Commute')
  }

  await repo.transacao(async () => {
    // Saldo inicial no começo do ciclo, para os números ficarem coerentes.
    await repo.configuracao.salvar({ ...config, saldoInicial: 50000, dataInicio: atual.inicio, atualizadoEm: amb.agora() })
    await repo.lancamentos.salvarVarios(novos)
  })
}
