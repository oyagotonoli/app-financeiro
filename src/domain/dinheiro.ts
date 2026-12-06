/**
 * Dinheiro no app é sempre um número INTEIRO de centavos.
 *
 * Por quê: no computador, 0,1 + 0,2 dá 0,30000000000000004 (ponto flutuante).
 * Somando centenas de lançamentos, esses resíduos viram centavos "fantasmas".
 * Com inteiros (10 + 20 = 30) a conta é sempre exata.
 */
export type Centavos = number

const formatador = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

/**
 * Campo de valor "estilo app de banco": o usuário só digita números e eles
 * entram pela direita. "1", "12", "123" → R$ 0,01, R$ 0,12, R$ 1,23.
 * Qualquer caractere que não seja dígito é ignorado.
 */
export function centavosDeDigitos(texto: string): Centavos {
  const digitos = texto.replace(/\D/g, '').replace(/^0+/, '').slice(0, 11) // até R$ 999 milhões
  return digitos === '' ? 0 : Number(digitos)
}

/** 123456 → "R$ 1.234,56" */
export function formatarReais(valor: Centavos): string {
  if (!Number.isInteger(valor)) {
    throw new Error(`Valor em centavos deve ser inteiro, recebido: ${valor}`)
  }
  // O Intl usa espaço "inquebrável" entre R$ e o número; trocamos por espaço
  // comum para facilitar comparações e exportação.
  return formatador.format(valor / 100).replace(/ /g, ' ')
}
