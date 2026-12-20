import { Repeat } from 'lucide-react'
import { dataNoMes, partes } from '../../domain/datas'
import { formatarReais } from '../../domain/dinheiro'
import { dividirEmParcelas, type Repeticao } from '../../domain/recorrencia'
import { Segmentado } from './Segmentado'

/** Estado do formulário (textos, como o usuário digita). */
export interface EstadoRepeticao {
  tipo: 'nenhuma' | 'recorrente' | 'parcelado'
  valorVaria: boolean
  /** "AAAA-MM" do campo de mês; vazio = sem data final. */
  ate: string
  totalParcelas: string
  parcelaAtual: string
  valorInformado: 'total' | 'parcela'
}

export const REPETICAO_INICIAL: EstadoRepeticao = {
  tipo: 'nenhuma',
  valorVaria: false,
  ate: '',
  totalParcelas: '',
  parcelaAtual: '1',
  valorInformado: 'total',
}

/** Converte o que foi digitado na regra do domínio. */
export function paraRepeticao(e: EstadoRepeticao): Repeticao {
  if (e.tipo === 'parcelado') {
    return {
      tipo: 'parcelado',
      totalParcelas: Number(e.totalParcelas),
      parcelaAtual: Number(e.parcelaAtual),
      valorInformado: e.valorInformado,
    }
  }
  if (e.tipo === 'recorrente') {
    // "Até out/2027" = até o fim de outubro (dia 31 vira o último dia do mês).
    const ate = e.ate ? dataNoMes(Number(e.ate.slice(0, 4)), Number(e.ate.slice(5, 7)), 31) : null
    return { tipo: 'recorrente', valorVaria: e.valorVaria, ate }
  }
  return { tipo: 'nenhuma' }
}

interface Props {
  estado: EstadoRepeticao
  onChange: (e: EstadoRepeticao) => void
  valor: number
  data: string
}

/** Campo "repetir" do formulário (4.2): nenhum, todo mês ou parcelado em N vezes. */
export function CampoRepeticao({ estado: e, onChange, valor, data }: Props) {
  const mudar = (parcial: Partial<EstadoRepeticao>) => onChange({ ...e, ...parcial })
  const dia = data ? partes(data).dia : null

  return (
    <fieldset className="repeticao">
      <legend>
        <Repeat size={18} /> Repetir
      </legend>
      <Segmentado
        rotulo="Repetir"
        valor={e.tipo}
        onChange={(tipo) => mudar({ tipo })}
        opcoes={[
          { valor: 'nenhuma', rotulo: 'Não' },
          { valor: 'recorrente', rotulo: 'Todo mês' },
          { valor: 'parcelado', rotulo: 'Parcelado' },
        ]}
      />

      {e.tipo === 'recorrente' && (
        <>
          <label className="campo-check">
            <input
              type="checkbox"
              checked={e.valorVaria}
              onChange={(ev) => mudar({ valorVaria: ev.target.checked })}
            />
            <span>O valor muda de um mês para o outro</span>
          </label>
          <label className="campo">
            <span>Até (mês da última){e.valorVaria ? '' : ' — opcional'}</span>
            <input type="month" value={e.ate} onChange={(ev) => mudar({ ate: ev.target.value })} />
          </label>
          <p className="dica suave">
            {dia && `Todo dia ${dia}. `}
            {e.ate
              ? 'Gera os previstos até o mês escolhido.'
              : 'Sem data final: gera 12 meses à frente e renova sozinho.'}
            {e.valorVaria &&
              ' O valor é uma estimativa: ao confirmar um mês, os próximos passam a usar o valor confirmado.'}
          </p>
        </>
      )}

      {e.tipo === 'parcelado' && (
        <>
          <div className="campos-lado-a-lado">
            <label className="campo">
              <span>Nº de parcelas</span>
              <input
                inputMode="numeric"
                value={e.totalParcelas}
                onChange={(ev) => mudar({ totalParcelas: ev.target.value.replace(/\D/g, '') })}
                placeholder="10"
              />
            </label>
            <label className="campo">
              <span>Parcela atual</span>
              <input
                inputMode="numeric"
                value={e.parcelaAtual}
                onChange={(ev) => mudar({ parcelaAtual: ev.target.value.replace(/\D/g, '') })}
              />
            </label>
          </div>
          <Segmentado
            rotulo="O valor digitado é"
            valor={e.valorInformado}
            onChange={(valorInformado) => mudar({ valorInformado })}
            opcoes={[
              { valor: 'total', rotulo: 'Total da compra' },
              { valor: 'parcela', rotulo: 'Cada parcela' },
            ]}
          />
          <p className="dica suave">{resumoParcelas(e, valor)}</p>
        </>
      )}
    </fieldset>
  )
}

function resumoParcelas(e: EstadoRepeticao, valor: number): string {
  const n = Number(e.totalParcelas)
  const atual = Number(e.parcelaAtual) || 1
  if (!n || n < 2 || valor <= 0) return 'Informe o valor e o número de parcelas.'
  const geradas = atual > 1 ? ` Serão lançadas as parcelas ${atual} a ${n}.` : ''
  if (e.valorInformado === 'parcela') return `${n}x de ${formatarReais(valor)}.${geradas}`
  const { primeira, demais } = dividirEmParcelas(valor, n)
  const texto =
    primeira === demais
      ? `${n}x de ${formatarReais(demais)}.`
      : `1ª de ${formatarReais(primeira)} e ${n - 1}x de ${formatarReais(demais)}.`
  return texto + geradas
}
