import { resumirFaturas } from './fatura'
import type { Cartao, Lancamento } from './tipos'

export interface Evento {
  data: string
  nome: string
  detalhe: string
  valor: number
  id?: string
}

export function agenda(hoje: string, lista: Lancamento[], cartoes: Cartao[]): Evento[] {
  const eventos: Evento[] = lista
    .filter((l) => l.status === 'previsto')
    .map((l) => ({
      data: l.data,
      nome: l.descricao,
      id: l.id,
      valor: l.tipo === 'credito' ? l.valor : -l.valor,
      detalhe: l.meio === 'cartao' ? 'Cartão' : 'Conta',
    }))
  for (const f of resumirFaturas(lista, cartoes)) {
    if (f.pagamento || f.total <= 0) continue
    if (f.fechamento >= hoje)
      eventos.push({ data: f.fechamento, nome: 'Fechamento da fatura', detalhe: 'Projeção', valor: f.total })
    eventos.push({ data: f.vencimento, nome: 'Vencimento da fatura', detalhe: 'Pagamento', valor: -f.total })
  }
  return eventos.sort((a, b) => a.data.localeCompare(b.data))
}
