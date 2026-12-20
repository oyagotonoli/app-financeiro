import { Cloud, Wallet, CalendarDays, Tags, HardDriveDownload, Info } from 'lucide-react'
import { BarraTopo } from '../componentes/BarraTopo'
import { ContaNuvem } from '../sincronizacao'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { diasDesdeBackup, ErroBackup, type Backup } from '../../domain/backup'
import { formatarDataCurta, hojeLocal, type DataISO } from '../../domain/datas'
import { formatarReais, type Centavos } from '../../domain/dinheiro'
import { conferirSaldo, saldoCalculado } from '../../domain/saldo'
import type { Categoria, MomentoISO, UUID } from '../../domain/tipos'
import type { Dados } from '../../services'
import type { ResumoBackup } from '../../services/backup'
import { ErroValidacao } from '../../services/lancamentos'
import { entregarArquivo, gerarXlsx } from '../arquivos'
import { CampoValor } from '../componentes/CampoValor'
import { Escolha } from '../componentes/Escolha'
import { Segmentado } from '../componentes/Segmentado'
import { useServicos } from '../contexto'
import { estaInstalado, useArmazenamentoPersistente } from '../pwa'

interface Props {
  dados: Dados
  hoje: DataISO
  onFechar: () => void
}

const secoes = {
  conta: [Cloud, 'Conta', 'Conta e sincronização'],
  saldo: [Wallet, 'Saldo', 'Saldo da conta'],
  datas: [CalendarDays, 'Datas', 'Salário e cartão'],
  categorias: [Tags, 'Categorias', 'Categorias'],
  backup: [HardDriveDownload, 'Backup', 'Backup'],
  sobre: [Info, 'Sobre', 'Sobre o app'],
} as const

/** Ajustes (4.5): saldo, dias, categorias e backup. */
export function TelaAjustes({ dados, hoje, onFechar }: Props) {
  return (
    <main className="pagina ajustes">
      <BarraTopo titulo="Ajustes" onFechar={onFechar} />
      <div className="painel-ajustes">
        <nav aria-label="Seções de ajustes">
          {Object.entries(secoes).map(([id, [Icone, nome]]) => (
            <button
              key={id}
              onClick={() => {
                const alvo = document.getElementById(id)
                alvo?.focus({ preventScroll: true })
                alvo?.scrollIntoView({ block: 'start' })
              }}
            >
              <Icone />
              {nome}
            </button>
          ))}
        </nav>
        <div className="grupos-ajustes">
          <div id="conta" tabIndex={-1}>
            <ContaNuvem />
          </div>
          <SecaoSaldo dados={dados} />
          <SecaoDias dados={dados} />
          <SecaoCategorias categorias={dados.categorias} />
          {/* Depois de restaurar, volta ao início: os campos desta tela mostravam os dados antigos. */}
          <SecaoBackup dados={dados} hoje={hoje} onRestaurado={onFechar} />
          <SecaoSobre />
        </div>
      </div>
    </main>
  )
}

// ---------------------------------------------------------------------------
// Utilitários de tela
// ---------------------------------------------------------------------------

/** Mensagem de erro legível a partir do que o serviço lançou. */
function mensagemDe(e: unknown): string {
  if (e instanceof ErroValidacao) return e.mensagens.join(' ')
  if (e instanceof ErroBackup) return e.message
  return e instanceof Error ? e.message : String(e)
}

/**
 * Executa uma ação do serviço guardando erro e aviso de "salvo".
 * Cada seção tem o seu, para a mensagem aparecer perto do botão tocado.
 */
function useAcao() {
  const [erro, setErro] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  async function executar(acao: () => Promise<unknown>, mensagemOk?: string) {
    setErro(null)
    setOk(null)
    setOcupado(true)
    try {
      await acao()
      if (mensagemOk) setOk(mensagemOk)
    } catch (e) {
      setErro(mensagemDe(e))
    } finally {
      setOcupado(false)
    }
  }
  const avisos = (
    <>
      {erro && <p className="erros">{erro}</p>}
      {ok && <p className="ok">{ok}</p>}
    </>
  )
  return { executar, ocupado, avisos }
}

function Quadro({ id, children }: { id: Exclude<keyof typeof secoes, 'conta'>; children: ReactNode }) {
  const [Icone, , titulo] = secoes[id]
  return (
    <section id={id} tabIndex={-1} className="quadro secao-ajustes">
      <h2>
        <Icone />
        {titulo}
      </h2>
      {children}
    </section>
  )
}

/** Valor com sinal: o saldo pode estar negativo (cheque especial). */
function CampoSaldo({ valor, onChange }: { valor: Centavos; onChange: (v: Centavos) => void }) {
  const negativo = valor < 0
  return (
    <div className="campo-saldo">
      <Segmentado
        rotulo="Sinal"
        opcoes={[
          { valor: '+', rotulo: 'Positivo' },
          { valor: '-', rotulo: 'Negativo' },
        ]}
        valor={negativo ? '-' : '+'}
        onChange={(s) => onChange(s === '-' ? -Math.abs(valor) : Math.abs(valor))}
      />
      <CampoValor valor={Math.abs(valor)} onChange={(c) => onChange(negativo ? -c : c)} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Saldo
// ---------------------------------------------------------------------------

function SecaoSaldo({ dados }: { dados: Dados }) {
  const { ajustes } = useServicos()
  const { config } = dados
  const saldoApp = saldoCalculado(config, dados.lancamentos)
  const [banco, setBanco] = useState<Centavos>(config.saldoBancoInformado ?? saldoApp)
  const [inicial, setInicial] = useState<Centavos>(config.saldoInicial)
  const [inicio, setInicio] = useState<DataISO>(config.dataInicio)
  const conferencia = useAcao()
  const saldoInicial = useAcao()

  const resultado =
    config.saldoBancoInformado === null ? null : conferirSaldo(config.saldoBancoInformado, saldoApp)

  return (
    <Quadro id="saldo">
      <div className="cartao-resumo sem-borda">
        <span className="suave">Saldo calculado pelo app</span>
        <strong className={saldoApp < 0 ? 'valor-grande negativo' : 'valor-grande'}>
          {formatarReais(saldoApp)}
        </strong>
        <span className="suave pequeno">
          Saldo inicial + tudo o que foi realizado na conta desde {formatarDataCurta(config.dataInicio)}.
        </span>
      </div>

      <h3>Conferir com o banco</h3>
      <p className="suave pequeno">
        Digite o saldo que aparece no app do banco. O app só mostra a diferença; nada é ajustado sozinho.
      </p>
      <CampoSaldo valor={banco} onChange={setBanco} />
      <button
        className="botao-secundario"
        disabled={conferencia.ocupado}
        onClick={() => void conferencia.executar(() => ajustes.informarSaldoBanco(banco))}
      >
        Conferir
      </button>
      {resultado && (
        <p className={resultado.situacao === 'confere' ? 'ok' : 'conferencia-diferenca'}>
          {resultado.situacao === 'confere'
            ? `Confere: o banco mostra ${formatarReais(config.saldoBancoInformado!)}, igual ao app. ✓`
            : resultado.situacao === 'faltam-debitos'
              ? `O banco tem ${formatarReais(resultado.diferenca)} a MENOS que o app. Provavelmente falta lançar alguma saída (ou confirmar um débito previsto).`
              : `O banco tem ${formatarReais(resultado.diferenca)} a MAIS que o app. Provavelmente falta lançar alguma entrada (ou confirmar um crédito previsto).`}
        </p>
      )}
      {conferencia.avisos}

      <h3>Saldo inicial</h3>
      <p className="suave pequeno">
        O saldo da conta no início do dia em que você começou a usar o app. Lançamentos anteriores a essa data
        não mexem no saldo.
      </p>
      <CampoSaldo valor={inicial} onChange={setInicial} />
      <label className="campo">
        Data de início
        <input type="date" value={inicio} required onChange={(e) => setInicio(e.target.value)} />
      </label>
      <button
        className="botao-secundario"
        disabled={saldoInicial.ocupado || (inicial === config.saldoInicial && inicio === config.dataInicio)}
        onClick={() =>
          void saldoInicial.executar(
            () => ajustes.definirSaldoInicial(inicial, inicio),
            'Saldo inicial salvo.',
          )
        }
      >
        Salvar saldo inicial
      </button>
      {saldoInicial.avisos}
    </Quadro>
  )
}

// ---------------------------------------------------------------------------
// Dias do salário e do cartão
// ---------------------------------------------------------------------------

function CampoDia({
  rotulo,
  valor,
  onChange,
}: {
  rotulo: string
  valor: string
  onChange: (v: string) => void
}) {
  return (
    <label className="campo">
      {rotulo}
      <input
        type="text"
        inputMode="numeric"
        maxLength={2}
        value={valor}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
      />
    </label>
  )
}

function SecaoDias({ dados }: { dados: Dados }) {
  const { ajustes } = useServicos()
  const cartao = dados.cartoes[0]
  const [salario, setSalario] = useState(String(dados.config.diaSalario))
  const [fechamento, setFechamento] = useState(String(cartao?.diaFechamento ?? ''))
  const [vencimento, setVencimento] = useState(String(cartao?.diaVencimento ?? ''))
  const acao = useAcao()

  const mudou =
    Number(salario) !== dados.config.diaSalario ||
    (cartao !== undefined &&
      (Number(fechamento) !== cartao.diaFechamento || Number(vencimento) !== cartao.diaVencimento))

  return (
    <Quadro id="datas">
      <CampoDia rotulo="Dia do salário (início do ciclo)" valor={salario} onChange={setSalario} />
      {cartao && (
        <div className="campos-lado-a-lado">
          <CampoDia rotulo="Fechamento do cartão" valor={fechamento} onChange={setFechamento} />
          <CampoDia rotulo="Vencimento do cartão" valor={vencimento} onChange={setVencimento} />
        </div>
      )}
      <p className="suave pequeno">
        Dia 31 em mês mais curto vira o último dia do mês. As faturas são recalculadas com os dias novos,
        inclusive as antigas.
      </p>
      <button
        className="botao-secundario"
        disabled={acao.ocupado || !mudou}
        onClick={() =>
          void acao.executar(async () => {
            await ajustes.definirDiaSalario(Number(salario))
            if (cartao) await ajustes.definirDiasCartao(cartao.id, Number(fechamento), Number(vencimento))
          }, 'Dias salvos.')
        }
      >
        Salvar dias
      </button>
      {acao.avisos}
    </Quadro>
  )
}

// ---------------------------------------------------------------------------
// Categorias
// ---------------------------------------------------------------------------

const CORES_SUGERIDAS = [
  '#3b82f6',
  '#f97316',
  '#14b8a6',
  '#eab308',
  '#8b5cf6',
  '#22c55e',
  '#ef4444',
  '#ec4899',
  '#64748b',
]

function SecaoCategorias({ categorias }: { categorias: Categoria[] }) {
  const [aberta, setAberta] = useState<UUID | null>(null)
  const [mostrarArquivadas, setMostrarArquivadas] = useState(false)
  const principais = categorias.filter((c) => c.categoriaPaiId === null)
  const arquivadas = categorias.filter((c) => c.arquivada).length
  const visiveis = principais.filter((c) => mostrarArquivadas || !c.arquivada)

  return (
    <Quadro id="categorias">
      <p className="suave pequeno">
        Toque numa categoria para renomear, mudar a cor, arquivar ou criar subcategorias.
      </p>
      <ul className="lista-categorias">
        {visiveis.map((p) => (
          <ItemCategoria
            key={p.id}
            categoria={p}
            subs={categorias.filter((c) => c.categoriaPaiId === p.id && (mostrarArquivadas || !c.arquivada))}
            todas={categorias}
            aberta={aberta === p.id}
            onAlternar={() => setAberta(aberta === p.id ? null : p.id)}
          />
        ))}
      </ul>
      {arquivadas > 0 && (
        <button className="botao-texto" onClick={() => setMostrarArquivadas(!mostrarArquivadas)}>
          {mostrarArquivadas ? 'Esconder arquivadas' : `Mostrar arquivadas (${arquivadas})`}
        </button>
      )}
      <NovaCategoria principais={principais.length} />
    </Quadro>
  )
}

function ItemCategoria(props: {
  categoria: Categoria
  subs: Categoria[]
  todas: Categoria[]
  aberta: boolean
  onAlternar: () => void
}) {
  const { ajustes } = useServicos()
  const { categoria: p } = props
  const acao = useAcao()
  const [novaSub, setNovaSub] = useState('')

  return (
    <li className={p.arquivada ? 'item-categoria arquivada' : 'item-categoria'}>
      <button className="linha-categoria" onClick={props.onAlternar} aria-expanded={props.aberta}>
        <span className="bolinha" style={{ background: p.cor ?? undefined }} />
        <span className="linha-categoria-nome">
          {p.nome}
          {p.arquivada && <span className="etiqueta">arquivada</span>}
        </span>
        <span className="suave pequeno">
          {p.tipo === 'receita' ? 'receita · ' : ''}
          {props.subs.length} sub
        </span>
        <span className="suave">{props.aberta ? '▾' : '▸'}</span>
      </button>

      {props.aberta && (
        <div className="editor-categoria">
          <EditorNome categoria={p} executar={acao.executar} />
          <div className="cores" role="radiogroup" aria-label="Cor">
            {CORES_SUGERIDAS.map((cor) => (
              <button
                key={cor}
                role="radio"
                aria-checked={p.cor === cor}
                aria-label={cor}
                className={p.cor === cor ? 'cor ativa' : 'cor'}
                style={{ background: cor }}
                onClick={() => void acao.executar(() => ajustes.mudarCorCategoria(p.id, cor))}
              />
            ))}
            <label className="cor cor-livre" aria-label="Outra cor">
              <input
                type="color"
                value={p.cor ?? '#000000'}
                onChange={(e) => void acao.executar(() => ajustes.mudarCorCategoria(p.id, e.target.value))}
              />
            </label>
          </div>

          {props.subs.length > 0 && (
            <ul className="lista-subcategorias">
              {props.subs.map((s) => (
                <li key={s.id} className={s.arquivada ? 'arquivada' : ''}>
                  <EditorNome categoria={s} executar={acao.executar} />
                  <button
                    className="botao-texto"
                    onClick={() => void acao.executar(() => ajustes.arquivarCategoria(s.id, !s.arquivada))}
                  >
                    {s.arquivada ? 'Desarquivar' : 'Arquivar'}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form
            className="linha-form"
            onSubmit={(e) => {
              e.preventDefault()
              void acao.executar(async () => {
                await ajustes.criarCategoria({ nome: novaSub, cor: null, tipo: p.tipo, categoriaPaiId: p.id })
                setNovaSub('')
              })
            }}
          >
            <input
              placeholder="Nova subcategoria"
              value={novaSub}
              onChange={(e) => setNovaSub(e.target.value)}
            />
            <button className="botao-pequeno" disabled={!novaSub.trim()}>
              Criar
            </button>
          </form>

          <button
            className="botao-texto"
            onClick={() => void acao.executar(() => ajustes.arquivarCategoria(p.id, !p.arquivada))}
          >
            {p.arquivada
              ? 'Desarquivar categoria'
              : 'Arquivar categoria (some da hora de lançar; o histórico fica)'}
          </button>
          {acao.avisos}
        </div>
      )}
    </li>
  )
}

/** Campo de nome que só salva quando o texto mudou (ao tocar "Salvar"). */
function EditorNome({
  categoria,
  executar,
}: {
  categoria: Categoria
  executar: (a: () => Promise<unknown>) => Promise<void>
}) {
  const { ajustes } = useServicos()
  const [nome, setNome] = useState(categoria.nome)
  return (
    <form
      className="linha-form"
      onSubmit={(e) => {
        e.preventDefault()
        void executar(() => ajustes.renomearCategoria(categoria.id, nome))
      }}
    >
      <input aria-label="Nome" value={nome} onChange={(e) => setNome(e.target.value)} />
      <button className="botao-pequeno" disabled={nome.trim() === categoria.nome || !nome.trim()}>
        Salvar
      </button>
    </form>
  )
}

function NovaCategoria({ principais }: { principais: number }) {
  const { ajustes } = useServicos()
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<'despesa' | 'receita'>('despesa')
  const [cor, setCor] = useState(CORES_SUGERIDAS[principais % CORES_SUGERIDAS.length]!)
  const acao = useAcao()

  return (
    <form
      className="nova-categoria"
      onSubmit={(e) => {
        e.preventDefault()
        void acao.executar(async () => {
          await ajustes.criarCategoria({ nome, cor, tipo, categoriaPaiId: null })
          setNome('')
        }, 'Categoria criada.')
      }}
    >
      <h3>Nova categoria principal</h3>
      <Segmentado
        rotulo="Tipo"
        opcoes={[
          { valor: 'despesa', rotulo: 'Despesa' },
          { valor: 'receita', rotulo: 'Receita' },
        ]}
        valor={tipo}
        onChange={setTipo}
      />
      <div className="linha-form">
        <label className="cor cor-livre" aria-label="Cor" style={{ background: cor }}>
          <input type="color" value={cor} onChange={(e) => setCor(e.target.value)} />
        </label>
        <input placeholder="Nome" value={nome} onChange={(e) => setNome(e.target.value)} />
        <button className="botao-pequeno" disabled={!nome.trim() || acao.ocupado}>
          Criar
        </button>
      </div>
      {acao.avisos}
    </form>
  )
}

// ---------------------------------------------------------------------------
// Backup
// ---------------------------------------------------------------------------

function descreverUltimoBackup(ultimo: MomentoISO | null, hoje: DataISO): string {
  if (!ultimo) return 'Você ainda não fez nenhum backup.'
  const data = hojeLocal(new Date(ultimo))
  const dias = diasDesdeBackup(data, hoje)!
  const quando = dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`
  return `Último backup: ${formatarDataCurta(data)} (${quando}).`
}

function SecaoBackup({
  dados,
  hoje,
  onRestaurado,
}: {
  dados: Dados
  hoje: DataISO
  onRestaurado: () => void
}) {
  const { backup } = useServicos()
  const acao = useAcao()
  const entrada = useRef<HTMLInputElement>(null)
  const [restaurando, setRestaurando] = useState<{ backup: Backup; resumo: ResumoBackup } | null>(null)
  const ultimo = useMemo(
    () => descreverUltimoBackup(dados.config.ultimoBackupEm, hoje),
    [dados.config.ultimoBackupEm, hoje],
  )

  async function exportarJson() {
    const arquivo = await backup.gerarJson()
    const r = await entregarArquivo(arquivo.nome, new Blob([arquivo.conteudo], { type: 'application/json' }))
    if (r === 'cancelado') return
    await backup.registrarBackup(arquivo.momento)
  }

  async function exportarPlanilha() {
    const { nome, abas } = await backup.gerarAbas()
    await entregarArquivo(nome, await gerarXlsx(abas))
  }

  async function lerArquivo(arquivo: File) {
    setRestaurando(backup.ler(await arquivo.text()))
  }

  return (
    <Quadro id="backup">
      <p className={dados.config.ultimoBackupEm ? '' : 'conferencia-diferenca'}>{ultimo}</p>
      <p className="suave pequeno">
        A sincronização também replica exclusões. Faça o backup toda semana e guarde no app Arquivos (iCloud
        Drive). O JSON restaura tudo; a planilha é para consultar no Numbers.
      </p>
      <button
        className="botao-principal"
        disabled={acao.ocupado}
        onClick={() => void acao.executar(exportarJson)}
      >
        Fazer backup (JSON)
      </button>
      <button
        className="botao-secundario"
        disabled={acao.ocupado}
        onClick={() => void acao.executar(exportarPlanilha)}
      >
        Exportar planilha (Excel)
      </button>
      <button className="botao-secundario" disabled={acao.ocupado} onClick={() => entrada.current?.click()}>
        Restaurar de um backup…
      </button>
      <input
        ref={entrada}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const arquivo = e.target.files?.[0]
          e.target.value = '' // permite escolher o mesmo arquivo de novo
          if (arquivo) void acao.executar(() => lerArquivo(arquivo))
        }}
      />
      {acao.avisos}

      {restaurando && (
        <Escolha
          titulo="Substituir todos os dados?"
          mensagem={`Backup de ${new Date(restaurando.resumo.exportadoEm).toLocaleString('pt-BR')}: ${restaurando.resumo.lancamentos} lançamentos, ${restaurando.resumo.recorrencias} séries e ${restaurando.resumo.categorias} categorias. Tudo o que está no app agora (${dados.lancamentos.length} lançamentos) será apagado.`}
          opcoes={[
            {
              rotulo: 'Substituir tudo',
              perigo: true,
              onEscolher: () => {
                const alvo = restaurando.backup
                setRestaurando(null)
                void acao.executar(async () => {
                  await backup.restaurar(alvo)
                  onRestaurado()
                })
              },
            },
          ]}
          onCancelar={() => setRestaurando(null)}
        />
      )}
    </Quadro>
  )
}

// ---------------------------------------------------------------------------
// Sobre o app (instalação e segurança dos dados)
// ---------------------------------------------------------------------------

function SecaoSobre() {
  const persistente = useArmazenamentoPersistente()
  const instalado = estaInstalado()
  return (
    <Quadro id="sobre">
      <dl className="sobre">
        <dt>Modo</dt>
        <dd>{instalado ? 'App instalado na tela de início ✓' : 'Aberto no navegador'}</dd>
        <dt>Proteção dos dados</dt>
        <dd>
          {persistente === 'verificando'
            ? 'Verificando…'
            : persistente === true
              ? 'Armazenamento persistente ✓'
              : persistente === false
                ? 'Não garantida pelo navegador — mantenha o backup em dia'
                : 'Este navegador não informa — mantenha o backup em dia'}
        </dd>
        <dt>Versão</dt>
        <dd>{__BUILD_TIME__}</dd>
      </dl>
      {!instalado && (
        <p className="conferencia-diferenca pequeno">
          Para instalar no iPhone: no Safari, toque em Compartilhar → “Adicionar à Tela de Início”. Atenção: o
          app instalado e o Safari têm bases locais distintas. Se já lançou algo aqui, faça um backup e
          restaure no app instalado.
        </p>
      )}
    </Quadro>
  )
}
