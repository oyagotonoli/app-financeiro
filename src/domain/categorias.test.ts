import { describe, expect, it } from 'vitest'
import { categoriaPrincipal, mapaDeCategorias } from './categorias'
import { categoria } from './testes/fabrica'

describe('categoriaPrincipal (L3)', () => {
  const mapa = mapaDeCategorias([
    categoria({ id: 'essenciais' }),
    categoria({ id: 'commute', categoriaPaiId: 'essenciais' }),
  ])

  it('subcategoria aponta para a categoria-pai', () => {
    expect(categoriaPrincipal('commute', mapa)).toBe('essenciais')
  })

  it('categoria principal aponta para ela mesma', () => {
    expect(categoriaPrincipal('essenciais', mapa)).toBe('essenciais')
  })

  it('sem categoria continua sem categoria', () => {
    expect(categoriaPrincipal(null, mapa)).toBeNull()
  })

  it('detecta dados corrompidos em vez de travar', () => {
    const corrompido = mapaDeCategorias([
      categoria({ id: 'a', categoriaPaiId: 'b' }),
      categoria({ id: 'b', categoriaPaiId: 'a' }),
    ])
    expect(() => categoriaPrincipal('a', corrompido)).toThrow()
  })
})
