import { useId, useState } from 'react'
import { formatarReais } from '../../domain/dinheiro'

export interface FatiaVisual {
  chave: string
  rotulo: string
  /** Linha extra ao tocar (ex.: "fatura R$ 300 + conta R$ 200"). */
  detalhe?: string
  valor: number
  cor: string
  /** Desenha listrado (usado no "comprometido": dinheiro reservado). */
  listrado?: boolean
}

interface Props {
  contexto?: string
  titulo: string
  fatias: FatiaVisual[]
  /** O que sobra: disponível ou livre. Negativo = "Faltam R$ X". */
  restante: number
  rotuloRestante: string
}

// Geometria do anel (em unidades do viewBox 120×120).
const RAIO = 48
const ESPESSURA = 18
const CIRCUNFERENCIA = 2 * Math.PI * RAIO

/**
 * Gráfico de rosca em SVG puro.
 *
 * Técnica: cada fatia é o MESMO círculo desenhado só com contorno; o
 * `stroke-dasharray` diz "pinte X de comprimento e pule o resto", e o
 * `stroke-dashoffset` empurra o começo para depois da fatia anterior.
 */
export function Rosquinha({ contexto, titulo, fatias, restante, rotuloRestante }: Props) {
  const [selecionada, setSelecionada] = useState<string | null>(null)
  const idListras = useId()

  const visiveis = fatias.filter((f) => f.valor > 0)
  const segmentos: FatiaVisual[] =
    restante > 0
      ? [...visiveis, { chave: 'restante', rotulo: rotuloRestante, valor: restante, cor: 'var(--trilha)' }]
      : visiveis
  const base = segmentos.reduce((s, f) => s + f.valor, 0)
  const negativo = restante < 0
  const escolhida = segmentos.find((f) => f.chave === selecionada)

  let acumulado = 0
  const desenhos = segmentos.map((f) => {
    const comprimento = (f.valor / base) * CIRCUNFERENCIA
    // Pequeno espaço entre fatias, para separá-las visualmente.
    const espaco = segmentos.length > 1 ? Math.min(0.8, comprimento / 2) : 0
    const d = { f, comprimento: comprimento - espaco, deslocamento: -acumulado }
    acumulado += comprimento
    return d
  })

  const alternar = (chave: string) => setSelecionada((atual) => (atual === chave ? null : chave))

  return (
    <figure className="rosquinha">
      <figcaption className="rosquinha-titulo">
        {titulo}
        {contexto && (
          <>
            <strong className={negativo ? 'vencido' : ''}>
              {negativo ? 'Faltam ' : rotuloRestante + ' '}
              {formatarReais(Math.abs(restante))}
            </strong>
            <small className="suave">{contexto}</small>
          </>
        )}
      </figcaption>
      <div className="rosquinha-grafico">
        <svg
          viewBox="0 0 120 120"
          role="img"
          aria-label={`${titulo}: ${rotuloRestante} ${formatarReais(restante)}`}
        >
          <defs>
            <pattern
              id={idListras}
              width="4"
              height="4"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="4" height="4" fill="#64748b" />
              <rect width="2" height="4" fill="#94a3b8" />
            </pattern>
          </defs>
          {base === 0 && (
            <circle
              cx="60"
              cy="60"
              r={RAIO}
              fill="none"
              strokeWidth={ESPESSURA}
              style={{ stroke: 'var(--trilha)' }}
            />
          )}
          <g transform="rotate(-90 60 60)">
            {desenhos.map(({ f, comprimento, deslocamento }) => (
              <circle
                key={f.chave}
                cx="60"
                cy="60"
                r={RAIO}
                fill="none"
                className="fatia"
                strokeWidth={f.chave === selecionada ? ESPESSURA + 5 : ESPESSURA}
                strokeDasharray={`${Math.max(comprimento, 0)} ${CIRCUNFERENCIA}`}
                strokeDashoffset={deslocamento}
                style={{ stroke: f.listrado ? `url(#${idListras})` : f.cor }}
                role="button"
                tabIndex={0}
                aria-label={`${f.rotulo}: ${formatarReais(f.valor)}`}
                onClick={() => alternar(f.chave)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && alternar(f.chave)}
              />
            ))}
          </g>
        </svg>
        <div className={negativo ? 'rosquinha-centro negativo' : 'rosquinha-centro'}>
          {contexto ? (
            <strong>{negativo ? 'Déficit' : base ? Math.round((100 * restante) / base) + '%' : '—'}</strong>
          ) : (
            <>
              <span className="rosquinha-centro-rotulo">{negativo ? 'Faltam' : rotuloRestante}</span>
              <strong>{formatarReais(Math.abs(restante))}</strong>
            </>
          )}
        </div>
      </div>
      {contexto ? (
        <div className="detalhes-anel">
          {segmentos.map((f) => (
            <div key={f.chave}>
              <i
                className={f.listrado ? 'bolinha listrada' : undefined}
                style={f.listrado ? undefined : { background: f.cor }}
              />
              {f.rotulo}
              <b>{formatarReais(f.valor)}</b>
            </div>
          ))}
          {escolhida && (
            <small>
              {escolhida.rotulo} · {formatarReais(escolhida.valor)} {escolhida.detalhe}
            </small>
          )}
        </div>
      ) : (
        <div className="rosquinha-legenda" aria-live="polite">
          {escolhida ? (
            <>
              <span className="legenda-linha">
                <span
                  className={escolhida.listrado ? 'bolinha listrada' : 'bolinha'}
                  style={escolhida.listrado ? undefined : { background: escolhida.cor }}
                />
                <span className="legenda-rotulo">{escolhida.rotulo}</span>
              </span>
              <strong>{formatarReais(escolhida.valor)}</strong>
              {escolhida.detalhe && <span className="suave">{escolhida.detalhe}</span>}
            </>
          ) : (
            <span className="suave">Toque numa fatia</span>
          )}
        </div>
      )}
    </figure>
  )
}
