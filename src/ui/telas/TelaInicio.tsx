import { useNuvem } from '../sincronizacao'
import { Painel } from './Painel'
import { saldoCalculado } from '../../domain/saldo'
import { formatarReais } from '../../domain/dinheiro'
import { useEffect, useMemo, useState } from 'react'
import { mapaDeCategorias } from '../../domain/categorias'
import { estaNoCiclo } from '../../domain/ciclo'
import { precisaLembrarBackup } from '../../domain/backup'
import { formatarDataCurta, hojeLocal, partes } from '../../domain/datas'
import { faturasParaPagar } from '../../domain/fatura'
import { ordenarMaisRecentes } from '../../domain/lancamento'
import { calcularAgora, calcularProximoSalario } from '../../domain/rosquinhas'
import type { UUID } from '../../domain/tipos'
import type { Dados } from '../../services'
import { fatiasVisuais } from '../apresentacao'
import { CartaoFatura } from '../componentes/CartaoFatura'
import { ListaLancamentos } from '../componentes/ListaLancamentos'
import { Rosquinha } from '../componentes/Rosquinha'
import { useServicos } from '../contexto'
import { atualizarAgora, useNovaVersao } from '../pwa'

interface Props {
  aba?: number
  ir?: (n: number) => void
  dados: Dados
  hoje: string
  onNovo: () => void
  onAbrir: (id: UUID) => void
  onAjustes: () => void
}

/** Tela inicial (4.1): rosquinhas, botão de novo lançamento e lista do ciclo. */
export function TelaInicio({ aba = 0, ir = () => {}, dados, hoje, onNovo, onAbrir, onAjustes }: Props) {
  // useMemo: só recalcula quando os dados mudam, não a cada toque na tela.
  const calculo = useMemo(() => {
    const entrada = { hoje, ...dados }
    return {
      agora: calcularAgora(entrada),
      proximo: calcularProximoSalario(entrada),
      paraPagar: faturasParaPagar(dados.lancamentos, dados.cartoes, hoje),
      mapa: mapaDeCategorias(dados.categorias),
    }
  }, [dados, hoje])
  const { agora, proximo, paraPagar, mapa } = calculo

  const lista = ordenarMaisRecentes(dados.lancamentos.filter((l) => estaNoCiclo(l.data, agora.ciclo)))
  const diaSalario = partes(proximo.ciclo.inicio).dia

  const pendentes = agora.creditosPendentes
  const salarioPendente = pendentes.find((l) => l.categoriaId === dados.config.categoriaSalarioId)
  const novaVersao = useNovaVersao()
  const { ultimoBackupEm } = dados.config
  const lembrarBackup = precisaLembrarBackup(
    ultimoBackupEm ? hojeLocal(new Date(ultimoBackupEm)) : null,
    hoje,
    dados.lancamentos.length > 0,
  )

  const [web, setWeb] = useState(() => window.matchMedia('(min-width: 940px)').matches)
  useEffect(() => {
    const m = window.matchMedia('(min-width: 940px)')
    const atualizar = () => setWeb(m.matches)
    m.addEventListener('change', atualizar)
    return () => m.removeEventListener('change', atualizar)
  }, [])
  const nuvem = useNuvem()
  const alertas = (
    <>
      {(nuvem.escolha || (!web && nuvem.email)) && (
        <button className="alerta alerta-info" onClick={onAjustes}>
          {nuvem.status}
        </button>
      )}
      {pendentes.length > 0 && (
        <button className="alerta" onClick={() => onAbrir((salarioPendente ?? pendentes[0]!).id)}>
          <strong>
            {salarioPendente
              ? 'Salário não confirmado'
              : pendentes.length === 1
                ? '1 entrada não confirmada'
                : `${pendentes.length} entradas não confirmadas`}
          </strong>
          <span>Só entra no disponível depois de confirmado. Toque para confirmar.</span>
        </button>
      )}

      {novaVersao && (
        <button className="alerta alerta-info" onClick={atualizarAgora}>
          <strong>Nova versão disponível</strong>
          <span>Toque para atualizar. Seus dados não são afetados.</span>
        </button>
      )}

      {lembrarBackup && (
        <button className="alerta alerta-suave" onClick={onAjustes}>
          <strong>{ultimoBackupEm ? 'Backup atrasado' : 'Nenhum backup ainda'}</strong>
          <span>Guarde uma cópia em JSON para poder restaurar seus dados.</span>
        </button>
      )}

      {paraPagar.map((f) => (
        <CartaoFatura key={`${f.cartaoId}-${f.competencia}`} fatura={f} hoje={hoje} />
      ))}
    </>
  )
  const graficos = (
    <div className="rosquinhas">
      <Rosquinha
        titulo={`Agora (até dia ${diaSalario})`}
        fatias={fatiasVisuais(agora.fatias, mapa, agora.ciclo.fim)}
        contexto={
          web ? 'Saldo em conta · ' + formatarReais(saldoCalculado(dados.config, dados.lancamentos)) : undefined
        }
        restante={agora.disponivel}
        rotuloRestante="Disponível"
      />
      <Rosquinha
        titulo={`Próximo salário (dia ${diaSalario})`}
        fatias={fatiasVisuais(proximo.fatias, mapa, proximo.ciclo.fim)}
        contexto={web ? 'Salário previsto · ' + formatarReais(proximo.total) : undefined}
        restante={proximo.livre}
        rotuloRestante="Livre"
      />
    </div>
  )
  if (web)
    return (
      <Painel
        aba={aba}
        ir={ir}
        dados={dados}
        hoje={hoje}
        lista={lista}
        alertas={alertas}
        graficos={graficos}
        onNovo={onNovo}
        onAbrir={onAbrir}
        onAjustes={onAjustes}
        exemplo={dados.lancamentos.length === 0 && <BotaoExemplo />}
        ciclo={
          formatarDataCurta(agora.ciclo.inicio) +
          ' a ' +
          formatarDataCurta(agora.ciclo.fim) +
          '/' +
          agora.ciclo.fim.slice(0, 4)
        }
      />
    )
  return (
    <main className="pagina inicio">
      <header className="cabecalho">
        <div>
          <h1>Financeiro</h1>
          <p className="suave">
            Ciclo {formatarDataCurta(agora.ciclo.inicio)} a {formatarDataCurta(agora.ciclo.fim)}
          </p>
        </div>
        <button className="botao-icone" onClick={onAjustes} aria-label="Ajustes">
          ⚙︎
        </button>
      </header>

      {alertas}
      {graficos}
      <button className="botao-principal" onClick={onNovo}>
        + Novo lançamento
      </button>

      <section className="quadro">
        <h2>Lançamentos do ciclo</h2>
        <ListaLancamentos
          lancamentos={lista}
          categorias={dados.categorias}
          recorrencias={dados.recorrencias}
          hoje={hoje}
          onAbrir={onAbrir}
        />
        {dados.lancamentos.length === 0 && <BotaoExemplo />}
      </section>

      <footer className="rodape suave pequeno">Build: {__BUILD_TIME__}</footer>
    </main>
  )
}

/** Só aparece com o app vazio: carrega os dados da seção 9 para experimentar. */
function BotaoExemplo() {
  const servicos = useServicos()
  const [carregando, setCarregando] = useState(false)
  return (
    <button
      className="botao-secundario"
      disabled={carregando}
      onClick={() => {
        setCarregando(true)
        void servicos.carregarDadosExemplo()
      }}
    >
      Carregar dados de exemplo
    </button>
  )
}
