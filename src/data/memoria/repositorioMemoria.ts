/**
 * Implementação em memória do repositório. Usada nos testes dos serviços:
 * é rápida, começa vazia a cada teste e não precisa de navegador.
 */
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

// Cópia profunda: quem lê não consegue alterar o que está "gravado" sem salvar,
// exatamente como acontece com um banco de verdade.
const copiar = <T>(v: T): T => structuredClone(v)

class ColecaoMemoria<T extends Entidade> implements Colecao<T> {
  itens = new Map<UUID, T>()
  constructor(private notificador: Notificador) {}

  async listar() {
    return [...this.itens.values()].map(copiar)
  }
  async obter(id: UUID) {
    const item = this.itens.get(id)
    return item && copiar(item)
  }
  async salvar(item: T) {
    this.itens.set(item.id, copiar(item))
    this.notificador.avisar()
  }
  async salvarVarios(itens: T[]) {
    for (const item of itens) this.itens.set(item.id, copiar(item))
    this.notificador.avisar()
  }
  async excluir(id: UUID) {
    this.itens.delete(id)
    this.notificador.avisar()
  }
  async limpar() {
    this.itens = new Map()
    this.notificador.avisar()
  }
}

export function criarRepositorioMemoria(): Repositorio {
  const notificador = new Notificador()
  const colecoes = {
    lancamentos: new ColecaoMemoria<Lancamento>(notificador),
    categorias: new ColecaoMemoria<Categoria>(notificador),
    contas: new ColecaoMemoria<Conta>(notificador),
    cartoes: new ColecaoMemoria<Cartao>(notificador),
    recorrencias: new ColecaoMemoria<Recorrencia>(notificador),
  }
  const todas: ColecaoMemoria<Entidade>[] = Object.values(colecoes)
  let config: Configuracao | undefined

  return {
    ...colecoes,
    configuracao: {
      async obter() {
        return config && copiar(config)
      },
      async salvar(c) {
        config = copiar(c)
        notificador.avisar()
      },
    },
    async transacao(operacoes) {
      // Tira uma "foto" de tudo; se der erro, volta para a foto.
      const fotos = todas.map((c) => new Map(c.itens))
      const fotoConfig = config
      try {
        return await operacoes()
      } catch (erro) {
        todas.forEach((c, i) => (c.itens = fotos[i]!))
        config = fotoConfig
        throw erro
      }
    },
    aoMudar: (ouvinte) => notificador.inscrever(ouvinte),
  }
}
