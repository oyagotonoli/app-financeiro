import { describe, expect, it } from 'vitest'
import { formatarReais } from './dinheiro'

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
