import { useState } from 'react'
import { formatarDataCurta, nomeDoMes } from '../../domain/datas'
import { formatarReais } from '../../domain/dinheiro'
import type { ResumoFatura } from '../../domain/fatura'
import { ErroValidacao } from '../../services/lancamentos'
import { useServicos } from '../contexto'
import { CampoValor } from './CampoValor'

/**
 * Aviso de fatura fechada e não paga, com o botão para registrar o pagamento.
 * O valor vem preenchido com o total do app, mas pode ser ajustado (P1).
 */
export function CartaoFatura({ fatura, hoje }: { fatura: ResumoFatura; hoje: string }) {
  const servicos = useServicos()
  const [aberto, setAberto] = useState(false)
  const [valor, setValor] = useState(fatura.total)
  const [data, setData] = useState(hoje)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const mes = nomeDoMes(fatura.competencia)

  async function pagar() {
    setSalvando(true)
    setErro(null)
    try {
      await servicos.lancamentos.pagarFatura({
        cartaoId: fatura.cartaoId,
        competencia: fatura.competencia,
        valor,
        data,
      })
    } catch (e) {
      setErro(e instanceof ErroValidacao ? e.mensagens.join(' ') : String(e))
      setSalvando(false)
    }
  }

  return (
    <section className="cartao-fatura">
      <div className="cartao-fatura-linha">
        <span>
          <strong>Fatura de {mes}</strong> fechada
          <br />
          <span className="suave pequeno">
            <span className="montante">{formatarReais(fatura.total)}</span> · vence{' '}
            {formatarDataCurta(fatura.vencimento)}
          </span>
        </span>
        {!aberto && (
          <button className="botao-pequeno" onClick={() => setAberto(true)}>
            Pagar
          </button>
        )}
      </div>
      {aberto && (
        <div className="cartao-fatura-form">
          <CampoValor valor={valor} onChange={setValor} />
          <label className="campo">
            <span>Data do pagamento</span>
            <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
          </label>
          {erro && <p className="erros">{erro}</p>}
          <button className="botao-confirmar" disabled={salvando} onClick={() => void pagar()}>
            Confirmar pagamento
          </button>
          <button className="botao-texto" onClick={() => setAberto(false)}>
            Cancelar
          </button>
        </div>
      )}
    </section>
  )
}
