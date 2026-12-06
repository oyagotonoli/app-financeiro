/**
 * Implementação do repositório com IndexedDB (o banco de dados que todo
 * navegador tem), usando a biblioteca Dexie para simplificar.
 *
 * É o ÚNICO arquivo do app que sabe que o IndexedDB existe (seção 8).
 */
import Dexie, { type Table } from 'dexie'
import type {
  Cartao,
  Categoria,
  Configuracao,
  Conta,
  Entidade,
  Lancamento,
  Recorrencia,
  UUID,
} from '../../domain/tipos'
import { Notificador } from '../notificador'
import type { Colecao, Repositorio } from '../repositorio'

class BancoFinanceiro extends Dexie {
  lancamentos!: Table<Lancamento, UUID>
  categorias!: Table<Categoria, UUID>
  contas!: Table<Conta, UUID>
  cartoes!: Table<Cartao, UUID>
  recorrencias!: Table<Recorrencia, UUID>
  configuracao!: Table<Configuracao, UUID>

  constructor(nome: string) {
    super(nome)
    // "Esquema" do banco. A primeira coluna é a chave; as demais são índices
    // (colunas pelas quais dá para buscar rápido). Os outros campos são
    // gravados normalmente, só não são indexados.
    //
    // Para mudar o esquema no futuro, cria-se uma version(2) — o Dexie migra
    // os dados de quem já usa o app automaticamente.
    this.version(1).stores({
      lancamentos: 'id, data, recorrenciaId',
      categorias: 'id',
      contas: 'id',
      cartoes: 'id',
      recorrencias: 'id',
      configuracao: 'id',
    })
  }
}

class ColecaoLocal<T extends Entidade> implements Colecao<T> {
  constructor(
    private tabela: Table<T, UUID>,
    private notificador: Notificador,
  ) {}

  listar() {
    return this.tabela.toArray()
  }
  obter(id: UUID) {
    return this.tabela.get(id)
  }
  async salvar(item: T) {
    await this.tabela.put(item)
    this.notificador.avisar()
  }
  async salvarVarios(itens: T[]) {
    await this.tabela.bulkPut(itens)
    this.notificador.avisar()
  }
  async excluir(id: UUID) {
    await this.tabela.delete(id)
    this.notificador.avisar()
  }
  async limpar() {
    await this.tabela.clear()
    this.notificador.avisar()
  }
}

export function criarRepositorioLocal(nomeBanco = 'financeiro'): Repositorio {
  const db = new BancoFinanceiro(nomeBanco)
  const notificador = new Notificador()

  return {
    lancamentos: new ColecaoLocal(db.lancamentos, notificador),
    categorias: new ColecaoLocal(db.categorias, notificador),
    contas: new ColecaoLocal(db.contas, notificador),
    cartoes: new ColecaoLocal(db.cartoes, notificador),
    recorrencias: new ColecaoLocal(db.recorrencias, notificador),
    configuracao: {
      async obter() {
        return (await db.configuracao.toArray())[0]
      },
      async salvar(config) {
        await db.transaction('rw', db.configuracao, async () => {
          await db.configuracao.clear()
          await db.configuracao.put(config)
        })
        notificador.avisar()
      },
    },
    transacao(operacoes) {
      return db.transaction('rw', db.tables, operacoes)
    },
    aoMudar: (ouvinte) => notificador.inscrever(ouvinte),
  }
}
