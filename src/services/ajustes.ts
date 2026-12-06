/**
 * Casos de uso da tela de Ajustes (4.5): saldo inicial, conferência com o
 * banco, dias do salário e do cartão, e categorias.
 */
import { ordemDaNova, validarCategoria, validarDia, type DadosCategoria } from '../domain/ajustes'
import { partes, type DataISO } from '../domain/datas'
import type { Centavos } from '../domain/dinheiro'
import type { Categoria, Configuracao, UUID } from '../domain/tipos'
import type { Repositorio } from '../data/repositorio'
import type { Ambiente } from './ambiente'
import { ErroValidacao } from './lancamentos'

export function servicoAjustes(repo: Repositorio, amb: Ambiente) {
  async function alterarConfig(mudanca: Partial<Configuracao>) {
    const config = await repo.configuracao.obter()
    if (!config) throw new Error('App não inicializado.')
    await repo.configuracao.salvar({ ...config, ...mudanca, atualizadoEm: amb.agora() })
  }

  async function obterCategoria(id: UUID): Promise<Categoria> {
    const c = await repo.categorias.obter(id)
    if (!c) throw new Error('Categoria não encontrada.')
    return c
  }

  return {
    /** Saldo da conta no início do dia `dataInicio`. Pode ser negativo (cheque especial). */
    async definirSaldoInicial(saldoInicial: Centavos, dataInicio: DataISO) {
      if (!Number.isInteger(saldoInicial)) throw new ErroValidacao(['Saldo inválido.'])
      try {
        partes(dataInicio)
      } catch {
        throw new ErroValidacao(['Data de início inválida.'])
      }
      await alterarConfig({ saldoInicial, dataInicio })
    },

    /** Saldo visto no app do banco, só para conferência. null = limpar. */
    async informarSaldoBanco(valor: Centavos | null) {
      if (valor !== null && !Number.isInteger(valor)) throw new ErroValidacao(['Saldo inválido.'])
      await alterarConfig({ saldoBancoInformado: valor })
    },

    async definirDiaSalario(dia: number) {
      const erros = validarDia(dia, 'O dia do salário')
      if (erros.length) throw new ErroValidacao(erros)
      await alterarConfig({ diaSalario: dia })
    },

    /**
     * Muda os dias do cartão. As faturas são CALCULADAS (D1), então a mudança
     * vale para todas — inclusive as passadas. Isso é aceitável porque o banco
     * raramente muda esses dias; o aviso fica na tela.
     */
    async definirDiasCartao(cartaoId: UUID, diaFechamento: number, diaVencimento: number) {
      const erros = [...validarDia(diaFechamento, 'O fechamento'), ...validarDia(diaVencimento, 'O vencimento')]
      if (erros.length) throw new ErroValidacao(erros)
      const cartao = await repo.cartoes.obter(cartaoId)
      if (!cartao) throw new Error('Cartão não encontrado.')
      await repo.cartoes.salvar({ ...cartao, diaFechamento, diaVencimento, atualizadoEm: amb.agora() })
    },

    async criarCategoria(dados: DadosCategoria): Promise<Categoria> {
      const todas = await repo.categorias.listar()
      const pai = dados.categoriaPaiId ? todas.find((c) => c.id === dados.categoriaPaiId) : undefined
      // A subcategoria herda o tipo da principal e não tem cor própria (L3).
      const final: DadosCategoria = pai ? { ...dados, tipo: pai.tipo, cor: null } : dados
      const erros = validarCategoria(final, todas)
      if (erros.length) throw new ErroValidacao(erros)
      const agora = amb.agora()
      const nova: Categoria = {
        id: amb.gerarId(),
        criadoEm: agora,
        atualizadoEm: agora,
        ...final,
        nome: final.nome.trim(),
        arquivada: false,
        ordem: ordemDaNova(final.categoriaPaiId, todas),
      }
      await repo.categorias.salvar(nova)
      return nova
    },

    async renomearCategoria(id: UUID, nome: string) {
      const [cat, todas] = await Promise.all([obterCategoria(id), repo.categorias.listar()])
      const erros = validarCategoria({ ...cat, nome }, todas, id)
      if (erros.length) throw new ErroValidacao(erros)
      await repo.categorias.salvar({ ...cat, nome: nome.trim(), atualizadoEm: amb.agora() })
    },

    /** Só principais têm cor; as subcategorias acompanham automaticamente (L3). */
    async mudarCorCategoria(id: UUID, cor: string) {
      const [cat, todas] = await Promise.all([obterCategoria(id), repo.categorias.listar()])
      if (cat.categoriaPaiId !== null) throw new ErroValidacao(['Subcategorias usam a cor da categoria principal.'])
      const erros = validarCategoria({ ...cat, cor }, todas, id)
      if (erros.length) throw new ErroValidacao(erros)
      await repo.categorias.salvar({ ...cat, cor, atualizadoEm: amb.agora() })
    },

    /**
     * Arquivar esconde a categoria na hora de lançar, mas os lançamentos antigos
     * continuam com ela (nada é apagado). Arquivar a principal esconde o grupo todo.
     */
    async arquivarCategoria(id: UUID, arquivada: boolean) {
      const cat = await obterCategoria(id)
      const config = await repo.configuracao.obter()
      const salario = config?.categoriaSalarioId ? await repo.categorias.obter(config.categoriaSalarioId) : undefined
      if (arquivada && salario && (salario.id === id || salario.categoriaPaiId === id))
        throw new ErroValidacao(['A categoria do salário não pode ser arquivada: ela identifica o salário nas rosquinhas.'])
      await repo.categorias.salvar({ ...cat, arquivada, atualizadoEm: amb.agora() })
    },
  }
}
