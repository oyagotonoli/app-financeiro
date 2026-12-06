/**
 * Dados de exemplo da seção 9, gerados em torno do ciclo ATUAL (seja qual for
 * o dia em que o app é aberto). Servem para ver as rosquinhas com números
 * realistas. Só é oferecido quando não há nenhum lançamento.
 *
 * Usa séries de verdade: salário fixo, Trisul e Caixa variáveis com data
 * final, adestrador e assinaturas fixos no cartão, geladeira em 10x e duas
 * compras parceladas já em andamento (2/12 e 1/6).
 */
import { cicloDe, estaNoCiclo, type Ciclo } from '../domain/ciclo'
import { adicionarDias, dataNoMes, diaDaSemana, partes, type DataISO } from '../domain/datas'
import { criarLancamento, statusPadrao, type DadosLancamento } from '../domain/lancamento'
import type { Repeticao } from '../domain/recorrencia'
import type { Lancamento } from '../domain/tipos'
import type { Repositorio } from '../data/repositorio'
import type { Ambiente } from './ambiente'
import type { servicoRecorrencias } from './recorrencias'

/** A data com esse dia do mês que cai dentro do ciclo. */
function diaNoCiclo(ciclo: Ciclo, dia: number): DataISO {
  const p = partes(ciclo.inicio)
  const candidata = dataNoMes(p.ano, p.mes, dia)
  return estaNoCiclo(candidata, ciclo) ? candidata : dataNoMes(p.ano, p.mes + 1, dia)
}

/** Último dia do mês que fica `meses` depois da data. */
function fimDoMes(data: DataISO, meses: number): DataISO {
  const p = partes(data)
  return dataNoMes(p.ano, p.mes + meses, 31)
}

export async function carregarDadosExemplo(
  repo: Repositorio,
  amb: Ambiente,
  recorrencias: ReturnType<typeof servicoRecorrencias>,
): Promise<void> {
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

  // Saldo inicial no começo do ciclo, para os números ficarem coerentes.
  await repo.configuracao.salvar({ ...config, saldoInicial: 50000, dataInicio: atual.inicio, atualizadoEm: amb.agora() })

  const dados = (
    meio: 'conta' | 'cartao',
    data: DataISO,
    descricao: string,
    valor: number,
    categoria: string,
    tipo: 'debito' | 'credito' = 'debito',
  ): DadosLancamento => ({
    ...(meio === 'conta' ? { meio, contaId: conta.id } : { meio, cartaoId: cartao.id }),
    data,
    descricao,
    valor,
    tipo,
    categoriaId: cat(categoria),
    status: statusPadrao(data, hoje),
    observacao: null,
  })
  const fixa: Repeticao = { tipo: 'recorrente', valorVaria: false, ate: null }
  const variavelAte = (ate: DataISO): Repeticao => ({ tipo: 'recorrente', valorVaria: true, ate })
  const parcelado = (totalParcelas: number, parcelaAtual: number, valorInformado: 'total' | 'parcela'): Repeticao => ({
    tipo: 'parcelado',
    totalParcelas,
    parcelaAtual,
    valorInformado,
  })

  const series: [DadosLancamento, Repeticao][] = [
    [dados('conta', atual.inicio, 'Salário', 598618, 'Salário', 'credito'), fixa],
    [dados('conta', diaNoCiclo(atual, 5), 'Trisul — entrada do apartamento', 157424, 'Entrada (Trisul)'), variavelAte(fimDoMes(hoje, 10))],
    [dados('conta', diaNoCiclo(atual, 20), 'Caixa — evolução de obra', 120000, 'Evolução de obra (Caixa)'), variavelAte(fimDoMes(hoje, 11))],
    [dados('cartao', diaNoCiclo(atual, 1), 'Adestrador', 48000, 'Adestrador'), fixa],
    [dados('cartao', diaNoCiclo(atual, 15), 'Assinaturas', 15000, 'Assinaturas'), fixa],
    [dados('cartao', diaNoCiclo(atual, 2), 'Geladeira', 450000, 'Parcelas'), parcelado(10, 1, 'total')],
    [dados('cartao', diaNoCiclo(atual, 2), 'Fone de ouvido', 5242, 'Parcelas'), parcelado(12, 2, 'parcela')],
    [dados('cartao', diaNoCiclo(atual, 2), 'Tênis', 9219, 'Parcelas'), parcelado(6, 1, 'parcela')],
  ]
  for (const [d, rep] of series) await recorrencias.criar(d, rep)

  // Avulsos: um jantar no cartão e o commute de segunda a quinta, até hoje.
  const avulsos: Lancamento[] = []
  const avulso = (d: DadosLancamento) => avulsos.push(criarLancamento(d, { id: amb.gerarId(), agora: amb.agora() }))
  avulso(dados('cartao', diaNoCiclo(atual, 8), 'Jantar', 18500, 'Comida e rolês'))
  for (let d = atual.inicio; d <= hoje && d <= atual.fim; d = adicionarDias(d, 1)) {
    const semana = diaDaSemana(d)
    if (semana >= 1 && semana <= 4) avulso(dados('conta', d, 'Uber + ônibus', 2270, 'Commute'))
  }
  await repo.lancamentos.salvarVarios(avulsos)
}
