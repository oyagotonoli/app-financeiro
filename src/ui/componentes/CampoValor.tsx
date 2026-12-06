import { centavosDeDigitos, formatarReais } from '../../domain/dinheiro'

interface Props {
  valor: number
  onChange: (centavos: number) => void
  autoFocus?: boolean
}

/**
 * Campo de valor "estilo app de banco": abre o teclado numérico do iPhone e os
 * dígitos entram pela direita (digitar 2 2 7 0 → R$ 22,70). Não precisa de
 * vírgula, e o valor já nasce em centavos inteiros.
 */
export function CampoValor({ valor, onChange, autoFocus }: Props) {
  return (
    <input
      className="campo-valor"
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label="Valor"
      autoFocus={autoFocus}
      value={formatarReais(valor)}
      onChange={(e) => onChange(centavosDeDigitos(e.target.value))}
      // Mantém o cursor no fim, onde os dígitos entram.
      onFocus={(e) => {
        const el = e.currentTarget
        requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length))
      }}
    />
  )
}
