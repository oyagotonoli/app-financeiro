export interface OpcaoEscolha {
  rotulo: string
  perigo?: boolean
  onEscolher: () => void
}

interface Props {
  titulo: string
  mensagem?: string
  opcoes: OpcaoEscolha[]
  onCancelar: () => void
}

/**
 * Painel de escolha que sobe da parte de baixo da tela, no estilo do iPhone
 * ("action sheet"). Usado quando há mais de duas respostas possíveis, o que
 * o `window.confirm` (só OK/Cancelar) não comporta.
 */
export function Escolha({ titulo, mensagem, opcoes, onCancelar }: Props) {
  return (
    <div className="escolha-fundo" onClick={onCancelar}>
      <div className="escolha" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="escolha-grupo">
          <div className="escolha-cabecalho">
            <strong>{titulo}</strong>
            {mensagem && <span className="suave">{mensagem}</span>}
          </div>
          {opcoes.map((o) => (
            <button key={o.rotulo} className={o.perigo ? 'escolha-opcao perigo' : 'escolha-opcao'} onClick={o.onEscolher}>
              {o.rotulo}
            </button>
          ))}
        </div>
        <button className="escolha-opcao escolha-cancelar" onClick={onCancelar} autoFocus>
          Cancelar
        </button>
      </div>
    </div>
  )
}
