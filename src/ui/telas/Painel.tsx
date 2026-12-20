import { useState, type ReactNode } from 'react'
import {
  ChartNoAxesCombined,
  House,
  Eye,
  EyeOff,
  CloudCheck,
  LayoutDashboard,
  List,
  CalendarDays,
  CreditCard,
  Repeat,
  ChartColumn,
  Settings,
  Cloud,
  Plus,
} from 'lucide-react'
import { agenda } from '../../domain/painel'
import { resumirFaturas, statusFatura, chaveFatura } from '../../domain/fatura'
import { formatarDataCurta } from '../../domain/datas'
import { formatarReais as reais } from '../../domain/dinheiro'
import { saldoCalculado } from '../../domain/saldo'
import { ordenarMaisRecentes } from '../../domain/lancamento'
import type { Lancamento } from '../../domain/tipos'
import type { Dados } from '../../services'
import { ListaLancamentos } from '../componentes/ListaLancamentos'
import { useNuvem } from '../sincronizacao'
import '../painel.css'

const abas = ['Visão do ciclo', 'Lançamentos', 'Agenda', 'Faturas', 'Recorrências', 'Relatórios']
const icones = [LayoutDashboard, List, CalendarDays, CreditCard, Repeat, ChartColumn]
type Props = {
  web: boolean
  resumo: ReactNode
  aba: number
  ir: (n: number) => void
  dados: Dados
  hoje: string
  onNovo: () => void
  onAbrir: (id: string) => void
  onAjustes: () => void
  ciclo: string
  lista: Lancamento[]
  alertas: ReactNode
  graficos: ReactNode
  exemplo: ReactNode
}

export function Painel({
  web,
  resumo,
  aba,
  ir,
  dados,
  hoje,
  onNovo,
  onAbrir,
  onAjustes,
  ciclo,
  lista,
  alertas,
  graficos,
  exemplo,
}: Props) {
  const [busca, filtrar] = useState('')
  const [oculto, ocultar] = useState(false)
  const nuvem = useNuvem()
  const novo = (
    <button className="botao-pequeno novo" onClick={onNovo}>
      <Plus />
      Novo lançamento
    </button>
  )
  const marca = (
    <span className="logo-web">
      <ChartNoAxesCombined />
    </span>
  )
  const Privacidade = oculto ? EyeOff : Eye
  const Sincronia = nuvem.status.startsWith('Sincronizado') ? CloudCheck : Cloud
  const navegar = (destino: number) => {
    ir(destino)
    window.scrollTo(0, 0)
  }
  const eventos = agenda(hoje, dados.lancamentos, dados.cartoes)
  const recentes = lista.filter((l) => l.status === 'realizado').slice(0, 5)
  const linhas = (itens: Lancamento[]) =>
    itens.length ? (
      <ListaLancamentos
        lancamentos={itens}
        categorias={dados.categorias}
        recorrencias={dados.recorrencias}
        hoje={hoje}
        onAbrir={onAbrir}
      />
    ) : (
      <p className="suave">Nenhum lançamento.</p>
    )
  const painelAgenda = (
    <section className="quadro">
      <div className="faixa">
        <h2>Agenda</h2>
        {!aba && (
          <button className="botao-texto" onClick={() => navegar(2)}>
            Ver agenda →
          </button>
        )}
      </div>
      {!eventos.length && <p className="suave">Sem compromissos pendentes.</p>}
      {(aba ? eventos : eventos.slice(0, 5)).map((e, i) => (
        <button key={i} className="evento" onClick={() => (e.id ? onAbrir(e.id) : navegar(3))}>
          <i>{e.id ? <CalendarDays /> : <CreditCard />}</i>
          <span>
            <small className={e.data < hoje ? 'vencido' : 'suave'}>
              {e.data < hoje ? 'Atrasado · ' : ''}
              {formatarDataCurta(e.data)}/{e.data.slice(0, 4)} · {e.detalhe}
            </small>
            {e.nome}
          </span>
          <b>{reais(e.valor)}</b>
        </button>
      ))}
    </section>
  )
  return (
    <div className={web ? 'web' : 'web compacto'}>
      {web ? (
        <aside>
          <strong>
            {marca}
            Financeiro
          </strong>
          {abas.map((nome, i) => {
            const Icone = icones[i]!
            return (
              <button key={nome} aria-pressed={aba === i} onClick={() => navegar(i)}>
                <Icone />
                {nome}
              </button>
            )
          })}
          <button onClick={onAjustes}>
            <Settings />
            Ajustes
          </button>
          <small>Conta pessoal</small>
        </aside>
      ) : (
        <nav aria-label="Navegação inferior">
          {[House, List, CalendarDays, CreditCard, Settings].map((Icone, i) => (
            <button
              key={i}
              aria-current={aba === i ? 'page' : undefined}
              onClick={i === 4 ? onAjustes : () => navegar(i)}
            >
              <Icone />
              {['Início', 'Lançamentos', 'Agenda', 'Cartão', 'Ajustes'][i]}
            </button>
          ))}
        </nav>
      )}
      <main className={oculto ? 'privado' : ''}>
        <header className="faixa">
          <div>
            <h1>
              {!web && marca}
              {aba ? abas[aba] : web ? 'Visão do ciclo' : 'Financeiro'}
            </h1>
            <span className="suave">
              {aba === 0 || aba === 5 ? ciclo : 'Todos os ciclos'}
              {web && ' · Hoje, ' + formatarDataCurta(hoje)}
            </span>
          </div>
          <button className="botao-texto" title={nuvem.status} aria-label={nuvem.status} onClick={onAjustes}>
            <Sincronia />
            {web && nuvem.status}
          </button>
          <button
            className="botao-texto"
            aria-label={oculto ? 'Mostrar valores' : 'Ocultar valores'}
            onClick={() => ocultar(!oculto)}
          >
            <Privacidade />
          </button>
          {web && novo}
        </header>
        {!web && aba !== 0 && novo}
        {aba === 0 && (
          <>
            {resumo}
            {alertas}
            {!web && novo}
            <div className="colunas">
              {graficos}
              {painelAgenda}
            </div>
            <section className="quadro">
              <div className="faixa">
                <h2>Últimos lançamentos</h2>
                <button className="botao-texto" onClick={() => navegar(1)}>
                  Ver todos →
                </button>
              </div>
              {linhas(recentes)}
              {exemplo}
            </section>
          </>
        )}
        {aba === 1 && (
          <section className="quadro">
            <label className="campo">
              Buscar por descrição
              <input type="search" value={busca} onChange={(e) => filtrar(e.target.value)} />
            </label>
            {linhas(
              ordenarMaisRecentes(
                dados.lancamentos.filter((l) =>
                  l.descricao.toLowerCase().includes(busca.trim().toLowerCase()),
                ),
              ),
            )}
            {exemplo}
          </section>
        )}
        {aba === 2 && painelAgenda}
        {aba === 3 && (
          <>
            {alertas}
            <section className="quadro">
              <h2>Faturas por vencimento</h2>
              {!dados.lancamentos.some((l) => l.meio === 'cartao') && <p>Sem compras no cartão.</p>}
              {resumirFaturas(dados.lancamentos, dados.cartoes)
                .sort((a, b) => a.vencimento.localeCompare(b.vencimento))
                .map((f) => (
                  <details key={chaveFatura(f)}>
                    <summary>
                      {f.vencimento.split('-').reverse().join('/')} · {statusFatura(f, hoje)} ·{' '}
                      {reais(f.total)}
                    </summary>
                    {linhas(f.lancamentos)}
                  </details>
                ))}
            </section>
          </>
        )}
        {aba === 4 && (
          <section className="quadro">
            <h2>Recorrências e parcelas</h2>
            {!dados.recorrencias.length && <p>Use “Repetir” em um novo lançamento para criar uma série.</p>}
            {dados.recorrencias.map((r) => (
              <details key={r.id}>
                <summary>
                  {r.descricao} · {r.tipoRecorrencia} · {reais(r.valor)}
                </summary>
                {linhas(
                  dados.lancamentos
                    .filter((l) => l.recorrenciaId === r.id)
                    .sort((a, b) => a.data.localeCompare(b.data)),
                )}
              </details>
            ))}
          </section>
        )}
        {aba === 5 && (
          <>
            {graficos}
            <section className="quadro">
              <h2>Movimentações realizadas por meio</h2>
              {(['conta', 'cartao'] as const).map((meio) => {
                const itens = lista.filter((l) => l.meio === meio && l.status === 'realizado')
                const soma = (t: string) => reais(itens.reduce((s, l) => s + (l.tipo === t ? l.valor : 0), 0))
                return (
                  <details key={meio}>
                    <summary>
                      {meio === 'conta' ? 'Conta corrente' : 'Cartão'} · Débitos {soma('debito')} · Créditos{' '}
                      {soma('credito')}
                    </summary>
                    {linhas(itens)}
                  </details>
                )
              })}
              <p className="suave montante">
                Saldo calculado em conta · {reais(saldoCalculado(dados.config, dados.lancamentos))}
              </p>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
