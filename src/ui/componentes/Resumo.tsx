import { Clock3, CreditCard, Wallet, CalendarDays } from 'lucide-react'
import { formatarDataCurta as data } from '../../domain/datas'
import { formatarReais as reais } from '../../domain/dinheiro'
import { resumirFaturas, faturaDaCompra } from '../../domain/fatura'
import { saldoCalculado } from '../../domain/saldo'
import type { calcularAgora, calcularProximoSalario } from '../../domain/rosquinhas'
import type { Dados } from '../../services'

interface Props {
  dados: Dados
  hoje: string
  agora: ReturnType<typeof calcularAgora>
  proximo: ReturnType<typeof calcularProximoSalario>
  ir: (aba: number) => void
  onAjustes: () => void
}

export function Resumo({ dados, hoje, agora, proximo, ir, onAjustes }: Props) {
  const cartao = dados.cartoes[0]
  const fatura =
    cartao &&
    resumirFaturas(dados.lancamentos, dados.cartoes).find(
      (f) =>
        !f.pagamento &&
        f.cartaoId === cartao.id &&
        f.competencia === faturaDaCompra(hoje, cartao).competencia,
    )
  const fim = data(agora.ciclo.fim)
  const dias = (Date.parse(proximo.ciclo.inicio) - Date.parse(hoje)) / 86400000
  const percentual =
    agora.total > 0 ? Math.max(0, Math.min(100, Math.round((100 * agora.disponivel) / agora.total))) : 0
  const indicadores = [
    {
      icone: Wallet,
      nome: 'Saldo em conta',
      valor: saldoCalculado(dados.config, dados.lancamentos),
      nota: 'Conta corrente',
      abrir: onAjustes,
    },
    {
      icone: Clock3,
      nome: 'Comprometido',
      valor: agora.fatias.find((f) => f.tipo === 'comprometido')?.valor ?? 0,
      nota: 'Até ' + fim,
      abrir: () => ir(2),
    },
    {
      icone: CreditCard,
      nome: 'Fatura aberta',
      valor: fatura?.total ?? 0,
      nota: fatura ? 'Vence em ' + data(fatura.vencimento) : 'Sem fatura aberta',
      abrir: () => ir(3),
    },
    { icone: CalendarDays, nome: 'Próximo salário', valor: proximo.livre, nota: 'Livre após débitos' },
  ]
  return (
    <>
      <section className="disponivel">
        <div>
          Disponível agora
          <strong className={agora.disponivel < 0 ? 'deficit' : ''}>
            {agora.disponivel < 0 ? 'Faltam ' : ''}
            {reais(Math.abs(agora.disponivel))}
          </strong>
          <small>
            Até {fim} · {dias} {dias === 1 ? 'dia' : 'dias'} para o salário
          </small>
        </div>
        <div
          className="anel"
          style={{ backgroundImage: `conic-gradient(#71ebd2 ${percentual}%, #ffffff2b 0)` }}
        >
          <span>{agora.total > 0 ? percentual + '%' : '—'}</span>
        </div>
      </section>
      <div className="indicadores">
        {indicadores.map(({ icone: Icone, nome, valor, nota, abrir }) => {
          const Tag = abrir ? 'button' : 'div'
          return (
            <Tag key={nome} onClick={abrir} className="quadro indicador">
              <span>
                <i>
                  <Icone size={19} />
                </i>
                {nome}
              </span>
              <strong className={valor < 0 ? 'vencido' : ''}>
                {valor < 0 && !abrir ? 'Faltam ' + reais(-valor) : reais(valor)}
              </strong>
              <small>{nota}</small>
            </Tag>
          )
        })}
      </div>
    </>
  )
}
