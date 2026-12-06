interface Props<T extends string> {
  opcoes: { valor: T; rotulo: string }[]
  valor: T
  onChange: (valor: T) => void
  rotulo: string
}

/** Botões lado a lado para escolher uma opção (mais rápido que um menu). */
export function Segmentado<T extends string>({ opcoes, valor, onChange, rotulo }: Props<T>) {
  return (
    <div className="segmentado" role="radiogroup" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={o.valor === valor}
          className={o.valor === valor ? 'ativo' : ''}
          onClick={() => onChange(o.valor)}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  )
}
