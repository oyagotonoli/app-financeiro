import { CalendarDays, Check, NotebookPen, Wallet } from 'lucide-react'
import { BarraTopo } from '../componentes/BarraTopo'
import { useMemo, useState, type FormEvent } from 'react'
import { categoriaPrincipal, mapaDeCategorias } from '../../domain/categorias'
import { statusPadrao, type DadosLancamento } from '../../domain/lancamento'
import { rotuloParcela } from '../../domain/recorrencia'
import type { Categoria, Lancamento, Recorrencia, UUID } from '../../domain/tipos'
import type { Dados } from '../../services'
import { ErroValidacao } from '../../services/lancamentos'
import { nomeDoMes } from '../apresentacao'
import {
  CampoRepeticao,
  paraRepeticao,
  REPETICAO_INICIAL,
  type EstadoRepeticao,
} from '../componentes/CampoRepeticao'
import { CampoValor } from '../componentes/CampoValor'
import { Escolha, type OpcaoEscolha } from '../componentes/Escolha'
import { Segmentado } from '../componentes/Segmentado'
import { useServicos } from '../contexto'

interface Props {
  dados: Dados
  hoje: string
  /** null = novo lançamento */
  id: UUID | null
  onFechar: () => void
}

type Tipo = 'debito' | 'credito'
type MeioEscolhido = 'conta' | 'cartao'

/** Formulário rápido de novo / editar lançamento (4.2). */
export function TelaLancamento({ dados, hoje, id, onFechar }: Props) {
  const servicos = useServicos()
  const existente = id ? dados.lancamentos.find((l) => l.id === id) : undefined

  const [tipo, setTipo] = useState<Tipo>(existente?.tipo ?? 'debito')
  const [valor, setValor] = useState(existente?.valor ?? 0)
  const [descricao, setDescricao] = useState(existente?.descricao ?? '')
  const [categoriaId, setCategoriaId] = useState<UUID | null>(existente?.categoriaId ?? null)
  const [meio, setMeio] = useState<MeioEscolhido>(existente?.meio ?? 'conta')
  const [data, setData] = useState(existente?.data ?? hoje)
  const [previsto, setPrevisto] = useState(existente ? existente.status === 'previsto' : false)
  const [observacao, setObservacao] = useState(existente?.observacao ?? '')
  const [repeticao, setRepeticao] = useState<EstadoRepeticao>(REPETICAO_INICIAL)
  const [escolha, setEscolha] = useState<{
    titulo: string
    mensagem?: string
    opcoes: OpcaoEscolha[]
  } | null>(null)
  const [erros, setErros] = useState<string[]>([])
  const [salvando, setSalvando] = useState(false)
  const recorrencia = existente?.recorrenciaId
    ? dados.recorrencias.find((r) => r.id === existente.recorrenciaId)
    : undefined

  if (id && !existente) {
    // Foi excluído enquanto a tela estava aberta.
    return (
      <main className="pagina">
        <p>Lançamento não encontrado.</p>
        <button className="botao-secundario" onClick={onFechar}>
          Voltar
        </button>
      </main>
    )
  }

  const ehPagamentoDeFatura = existente?.pagamentoDeFatura != null

  function montarDados(): DadosLancamento {
    // L9: a interface do MVP assume uma conta e um cartão.
    const meioCompleto =
      meio === 'conta'
        ? {
            meio: 'conta' as const,
            contaId: existente?.meio === 'conta' ? existente.contaId : dados.contas[0]!.id,
          }
        : {
            meio: 'cartao' as const,
            cartaoId: existente?.meio === 'cartao' ? existente.cartaoId : dados.cartoes[0]!.id,
          }
    return {
      ...meioCompleto,
      tipo,
      valor,
      descricao,
      categoriaId,
      data,
      status: previsto ? 'previsto' : 'realizado',
      observacao: observacao || null,
    }
  }

  async function executar(acao: () => Promise<unknown>) {
    setEscolha(null)
    setSalvando(true)
    setErros([])
    try {
      await acao()
      onFechar()
    } catch (e) {
      setErros(e instanceof ErroValidacao ? e.mensagens : [String(e)])
      setSalvando(false)
    }
  }

  const salvar = (e: FormEvent) => {
    e.preventDefault()
    if (!existente) {
      void executar(() => servicos.recorrencias.criar(montarDados(), paraRepeticao(repeticao)))
    } else if (recorrencia) {
      // Como num evento repetido do calendário (3.4).
      setEscolha({
        titulo: 'Aplicar a alteração a…',
        mensagem: 'Lançamentos já realizados não mudam.',
        opcoes: [
          {
            rotulo: 'Só esta',
            onEscolher: () => void executar(() => servicos.lancamentos.editar(existente.id, montarDados())),
          },
          {
            rotulo: 'Esta e as próximas',
            onEscolher: () =>
              void executar(() => servicos.recorrencias.editarEstaEProximas(existente.id, montarDados())),
          },
        ],
      })
    } else {
      void executar(() => servicos.lancamentos.editar(existente.id, montarDados()))
    }
  }

  const excluir = () => {
    if (!existente) return
    if (recorrencia) {
      setEscolha({
        titulo: `Excluir "${existente.descricao}"`,
        opcoes: [
          {
            rotulo: 'Excluir só esta',
            perigo: true,
            onEscolher: () => void executar(() => servicos.lancamentos.excluir(existente.id)),
          },
          {
            rotulo: 'Excluir esta e as próximas previstas',
            perigo: true,
            onEscolher: () => void executar(() => servicos.recorrencias.excluirEstaEProximas(existente.id)),
          },
        ],
      })
    } else if (window.confirm(`Excluir "${existente.descricao}"?`)) {
      void executar(() => servicos.lancamentos.excluir(existente.id))
    }
  }

  const trocarTipo = (novo: Tipo) => {
    setTipo(novo)
    // Categoria de despesa não serve para crédito e vice-versa.
    const atual = dados.categorias.find((c) => c.id === categoriaId)
    if (atual && atual.tipo !== (novo === 'debito' ? 'despesa' : 'receita')) setCategoriaId(null)
  }

  const trocarData = (nova: string) => {
    setData(nova)
    // Num lançamento novo, data futura sugere "previsto" (o usuário pode mudar).
    if (!existente && nova) setPrevisto(statusPadrao(nova, hoje) === 'previsto')
  }

  return (
    <main className="pagina formulario">
      <BarraTopo titulo={existente ? 'Editar lançamento' : 'Novo lançamento'} onFechar={onFechar} />
      {existente && recorrencia && <p className="serie-info">{descreverSerie(existente, recorrencia)}</p>}

      <form onSubmit={salvar}>
        <section className="valor-destaque">
          <Segmentado
            rotulo="Tipo"
            valor={tipo}
            onChange={trocarTipo}
            opcoes={[
              { valor: 'debito', rotulo: 'Débito' },
              { valor: 'credito', rotulo: 'Crédito' },
            ]}
          />

          <span>Valor do {tipo === 'debito' ? 'débito' : 'crédito'}</span>
          <CampoValor valor={valor} onChange={setValor} autoFocus={!existente} />
        </section>
        <section className="quadro bloco-form">
          <h2>
            <NotebookPen />
            Detalhes
          </h2>

          <label className="campo">
            <span>Descrição</span>
            <input
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex.: Refeição"
              autoCapitalize="sentences"
            />
          </label>

          {ehPagamentoDeFatura ? (
            <p className="aviso-fatura">
              Pagamento da fatura de {nomeDoMes(existente!.pagamentoDeFatura!.competencia)} — não tem
              categoria (3.2).
            </p>
          ) : (
            <label className="campo">
              <span>Categoria</span>
              <SeletorCategoria
                categorias={dados.categorias}
                tipo={tipo === 'debito' ? 'despesa' : 'receita'}
                valor={categoriaId}
                onChange={setCategoriaId}
              />
            </label>
          )}
        </section>
        <section className="quadro bloco-form">
          <h2>
            <Wallet />
            Movimentação
          </h2>
          {!ehPagamentoDeFatura && (
            <Segmentado
              rotulo="Meio"
              valor={meio}
              onChange={setMeio}
              opcoes={[
                { valor: 'conta', rotulo: 'Conta corrente' },
                { valor: 'cartao', rotulo: 'Cartão' },
              ]}
            />
          )}

          <label className="campo">
            <span className="rotulo-data">
              <CalendarDays size={16} />
              Data
            </span>
            <input type="date" value={data} onChange={(e) => trocarData(e.target.value)} required />
          </label>

          <label className="campo-check">
            <input type="checkbox" checked={previsto} onChange={(e) => setPrevisto(e.target.checked)} />
            <span>Previsto (ainda não {tipo === 'debito' ? 'pago' : 'recebido'})</span>
          </label>

          <label className="campo">
            <span>Observação (opcional)</span>
            <textarea value={observacao} onChange={(e) => setObservacao(e.target.value)} rows={2} />
          </label>
        </section>
        {!existente && (
          <CampoRepeticao estado={repeticao} onChange={setRepeticao} valor={valor} data={data} />
        )}

        {erros.length > 0 && (
          <ul className="erros" role="alert">
            {erros.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}

        <button type="submit" className="botao-principal" disabled={salvando}>
          <Check size={19} /> Salvar
        </button>

        {existente && (
          <AcoesDoExistente
            lancamento={existente}
            salvando={salvando}
            executar={executar}
            montarDados={montarDados}
            onExcluir={excluir}
          />
        )}
      </form>

      {escolha && <Escolha {...escolha} onCancelar={() => setEscolha(null)} />}
    </main>
  )
}

/** "Parcela 3 de 10" / "Todo mês, valor variável, até out/2027". */
function descreverSerie(l: Lancamento, r: Recorrencia): string {
  const parcela = rotuloParcela(l, r)
  if (parcela) return `Parcela ${parcela.replace('/', ' de ')} · compra parcelada`
  const valor = r.tipoRecorrencia === 'variavel' ? 'valor variável' : 'valor fixo'
  const fim = r.dataFim
    ? `até ${nomeDoMes(r.dataFim.slice(0, 7))}/${r.dataFim.slice(0, 4)}`
    : 'sem data final'
  return `Repete todo mês · ${valor} · ${fim}`
}

function AcoesDoExistente(props: {
  lancamento: Lancamento
  salvando: boolean
  executar: (acao: () => Promise<unknown>) => Promise<void>
  montarDados: () => DadosLancamento
  onExcluir: () => void
}) {
  const servicos = useServicos()
  const { lancamento: l, salvando, executar } = props

  return (
    <div className="acoes">
      {l.status === 'previsto' && (
        <button
          type="button"
          className="botao-confirmar"
          disabled={salvando}
          // Confirma com o que está no formulário: dá para ajustar o valor antes.
          onClick={() => void executar(() => servicos.lancamentos.confirmar(l.id, props.montarDados()))}
        >
          {l.tipo === 'debito' ? 'Confirmar pagamento' : 'Confirmar recebimento'}
        </button>
      )}
      <button
        type="button"
        className="botao-secundario"
        disabled={salvando}
        onClick={() => void executar(() => servicos.lancamentos.repetir(l.id))}
      >
        Repetir lançamento (hoje)
      </button>
      <button type="button" className="botao-perigo" disabled={salvando} onClick={props.onExcluir}>
        Excluir
      </button>
    </div>
  )
}

/** Lista as categorias do tipo certo, agrupando subcategorias sob a principal. */
function SeletorCategoria(props: {
  categorias: Categoria[]
  tipo: 'despesa' | 'receita'
  valor: UUID | null
  onChange: (id: UUID | null) => void
}) {
  const grupos = useMemo(() => {
    const mapa = mapaDeCategorias(props.categorias)
    const visiveis = props.categorias.filter(
      (c) => (c.tipo === props.tipo && !c.arquivada) || c.id === props.valor,
    )
    // Uma principal aparece se ela mesma está visível ou se alguma sub dela está
    // (ex.: a sub já escolhida num lançamento antigo, com a principal arquivada).
    const principais = props.categorias.filter(
      (c) =>
        c.categoriaPaiId === null &&
        (visiveis.includes(c) ||
          visiveis.some((s) => s.categoriaPaiId !== null && categoriaPrincipal(s.id, mapa) === c.id)),
    )
    return principais.map((p) => ({
      principal: p,
      subs: visiveis.filter((c) => c.categoriaPaiId !== null && categoriaPrincipal(c.id, mapa) === p.id),
    }))
  }, [props.categorias, props.tipo, props.valor])

  return (
    <select value={props.valor ?? ''} onChange={(e) => props.onChange(e.target.value || null)}>
      <option value="" disabled>
        Escolha…
      </option>
      {grupos.map(({ principal, subs }) => (
        <optgroup key={principal.id} label={principal.nome}>
          <option value={principal.id}>{principal.nome} (geral)</option>
          {subs.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}
