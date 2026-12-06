import { describe, expect, it } from 'vitest'
import { centavosDeDigitos, formatarReais } from './dinheiro'

describe('centavosDeDigitos (campo de valor estilo app de banco)', () => {
  it('os dígitos entram pela direita', () => {
    expect(centavosDeDigitos('1')).toBe(1)
    expect(centavosDeDigitos('123')).toBe(123)
    expect(centavosDeDigitos('2270')).toBe(2270)
  })

  it('ignora o que não é dígito (ex.: texto já formatado)', () => {
    expect(centavosDeDigitos('R$ 1.234,56')).toBe(123456)
  })

  it('campo vazio é zero', () => {
    expect(centavosDeDigitos('')).toBe(0)
    expect(centavosDeDigitos('000')).toBe(0)
  })
})

describe('formatarReais', () => {
  it('formata no padrão brasileiro com milhar e centavos', () => {
    expect(formatarReais(123456)).toBe('R$ 1.234,56')
  })

  it('formata valores pequenos e zero', () => {
    expect(formatarReais(5)).toBe('R$ 0,05')
    expect(formatarReais(0)).toBe('R$ 0,00')
  })

  it('formata o salário dos dados de exemplo', () => {
    expect(formatarReais(598618)).toBe('R$ 5.986,18')
  })

  it('formata valores negativos', () => {
    expect(formatarReais(-3700)).toBe('-R$ 37,00')
  })

  it('recusa valores que não são centavos inteiros', () => {
    expect(() => formatarReais(10.5)).toThrow()
  })
})
