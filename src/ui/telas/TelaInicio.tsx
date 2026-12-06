import { cicloDe, estaNoCiclo } from '../../domain/ciclo'
import { formatarDataCurta } from '../../domain/datas'
import { formatarReais } from '../../domain/dinheiro'
import { ordenarMaisRecentes } from '../../domain/lancamento'
import { saldoCalculado } from '../../domain/saldo'
import type { UUID } from '../../domain/tipos'
import type { Dados } from '../../services'
import { ListaLancamentos } from '../componentes/ListaLancamentos'

interface Props {
  dados: Dados
  hoje: string
  onNovo: () => void
  onAbrir: (id: UUID) => void
}

/** Tela inicial PROVISÓRIA (etapa 2): as rosquinhas chegam na etapa 3. */
export function TelaInicio({ dados, hoje, onNovo, onAbrir }: Props) {
  const ciclo = cicloDe(hoje, dados.config.diaSalario)
  const doCiclo = ordenarMaisRecentes(dados.lancamentos.filter((l) => estaNoCiclo(l.data, ciclo)))

  return (
    <main className="pagina inicio">
      <header className="cabecalho">
        <h1>Financeiro</h1>
        <p className="suave">
          Ciclo {formatarDataCurta(ciclo.inicio)} a {formatarDataCurta(ciclo.fim)}
        </p>
      </header>

      <section className="cartao-resumo">
        <span className="suave">Saldo em conta (calculado)</span>
        <strong className="valor-grande">{formatarReais(saldoCalculado(dados.config, dados.lancamentos))}</strong>
        <span className="suave pequeno">As rosquinhas chegam na etapa 3.</span>
      </section>

      <button className="botao-principal" onClick={onNovo}>
        + Novo lançamento
      </button>

      <section className="quadro">
        <h2>Lançamentos do ciclo</h2>
        <ListaLancamentos lancamentos={doCiclo} categorias={dados.categorias} hoje={hoje} onAbrir={onAbrir} />
      </section>

      <footer className="rodape suave pequeno">Build: {__BUILD_TIME__}</footer>
    </main>
  )
}
