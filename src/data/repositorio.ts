/**
 * O CONTRATO do armazenamento (seção 8 dos requisitos).
 *
 * As camadas de cima (serviços e telas) só conhecem esta interface. Hoje existem
 * duas implementações:
 *   - local/   → IndexedDB no aparelho (a que o app usa de verdade)
 *   - memoria/ → tudo em memória (usada nos testes, que rodam fora do navegador)
 *
 * No futuro, uma implementação "nuvem/" (API com login) pode entrar no lugar
 * da local sem mudar uma linha dos serviços ou das telas.
 *
 * Todos os métodos são assíncronos (Promise) mesmo quando a implementação não
 * precisaria — porque uma implementação remota precisará.
 */
import type { Cartao, Categoria, Configuracao, Conta, Entidade, Lancamento, Recorrencia, UUID } from '../domain/tipos'

export interface Colecao<T extends Entidade> {
  listar(): Promise<T[]>
  obter(id: UUID): Promise<T | undefined>
  /** Insere ou substitui (pelo id). */
  salvar(item: T): Promise<void>
  salvarVarios(itens: T[]): Promise<void>
  excluir(id: UUID): Promise<void>
  /** Apaga todos os itens (usado ao restaurar um backup). */
  limpar(): Promise<void>
}

export interface Repositorio {
  lancamentos: Colecao<Lancamento>
  categorias: Colecao<Categoria>
  contas: Colecao<Conta>
  cartoes: Colecao<Cartao>
  recorrencias: Colecao<Recorrencia>
  /** Existe uma única configuração (ou nenhuma, antes do primeiro uso). */
  configuracao: {
    obter(): Promise<Configuracao | undefined>
    salvar(config: Configuracao): Promise<void>
  }

  /**
   * Executa várias operações como uma só: ou TODAS são gravadas, ou NENHUMA
   * (se algo der erro no meio). Ex.: criar as 10 parcelas de uma compra.
   */
  transacao<T>(operacoes: () => Promise<T>): Promise<T>

  /**
   * Avisa quando algum dado mudou, para as telas se atualizarem.
   * Devolve a função que cancela o aviso.
   */
  aoMudar(ouvinte: () => void): () => void
}
