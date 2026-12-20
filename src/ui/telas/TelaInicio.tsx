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
import { Resumo } from '../componentes/Resumo'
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
      {(nuvem.escolha || (!web && nuvem.email && !nuvem.status.startsWith('Sincronizado'))) && (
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
  const [proxima, verProxima] = useState(false)
  const graficos = (
    <section className="quadro distribuicao">
      <div className="faixa">
        <h2>Distribuição</h2>
        <div className="periodos">
          <button aria-pressed={!proxima} onClick={() => verProxima(false)}>
            Agora
          </button>
          <button aria-pressed={proxima} onClick={() => verProxima(true)}>
            Próximo
          </button>
        </div>
      </div>
      {!proxima ? (
        <Rosquinha
          key="agora"
          titulo={`Agora · até ${formatarDataCurta(agora.ciclo.fim)}`}
          fatias={fatiasVisuais(agora.fatias, mapa, agora.ciclo.fim)}
          contexto={'Saldo em conta · ' + formatarReais(saldoCalculado(dados.config, dados.lancamentos))}
          restante={agora.disponivel}
          rotuloRestante="Disponível"
        />
      ) : (
        <Rosquinha
          key="proximo"
          titulo={`Próximo salário (dia ${diaSalario})`}
          fatias={fatiasVisuais(proximo.fatias, mapa, proximo.ciclo.fim)}
          contexto={'Salário previsto · ' + formatarReais(proximo.total)}
          restante={proximo.livre}
          rotuloRestante="Livre"
        />
      )}
    </section>
  )
  return (
    <Painel
      web={web}
      resumo={<Resumo {...{ dados, hoje, agora, proximo, ir, onAjustes }} />}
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
