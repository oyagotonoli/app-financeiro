/**
 * Primeiro uso: cria conta, cartão, categorias padrão e configuração.
 * Pode ser chamado toda vez que o app abre — se já existe configuração, não faz nada.
 */
import { CATEGORIAS_PADRAO, NOME_CATEGORIA_SALARIO } from '../domain/categoriasPadrao'
import type { Categoria } from '../domain/tipos'
import type { Repositorio } from '../data/repositorio'
import type { Ambiente } from './ambiente'

export async function garantirDadosIniciais(repo: Repositorio, amb: Ambiente): Promise<void> {
  await repo.transacao(async () => {
    if (await repo.configuracao.obter()) return

    const agora = amb.agora()
    const base = () => ({ id: amb.gerarId(), criadoEm: agora, atualizadoEm: agora })

    const conta = { ...base(), nome: 'Conta corrente' }
    await repo.contas.salvar(conta)
    await repo.cartoes.salvar({
      ...base(),
      nome: 'Cartão de crédito',
      diaFechamento: 24,
      diaVencimento: 25,
      contaPagamentoId: conta.id,
    })

    const categorias: Categoria[] = []
    CATEGORIAS_PADRAO.forEach((modelo, i) => {
      const pai: Categoria = {
        ...base(),
        nome: modelo.nome,
        cor: modelo.cor,
        tipo: modelo.tipo,
        categoriaPaiId: null,
        arquivada: false,
        ordem: (i + 1) * 100,
      }
      categorias.push(pai)
      modelo.subcategorias.forEach((nome, j) =>
        // cor null: a subcategoria sempre usa a cor atual da categoria-pai (L3).
        categorias.push({ ...pai, ...base(), nome, cor: null, categoriaPaiId: pai.id, ordem: pai.ordem + j + 1 }),
      )
    })
    await repo.categorias.salvarVarios(categorias)

    const salario = categorias.find((c) => c.nome === NOME_CATEGORIA_SALARIO)
    await repo.configuracao.salvar({
      ...base(),
      diaSalario: 25,
      saldoInicial: 0,
      dataInicio: amb.hoje(),
      saldoBancoInformado: null,
      categoriaSalarioId: salario?.id ?? null,
      ultimoBackupEm: null,
    })
  })
}
