import { describe, expect, it } from 'vitest'
import { ordemDaNova, validarCategoria, validarDia } from './ajustes'
import { categoria } from './testes/fabrica'

const todas = [
  categoria({ id: 'a', nome: 'Apartamento', ordem: 100 }),
  categoria({ id: 'a1', nome: 'Trisul', categoriaPaiId: 'a', cor: null, ordem: 101 }),
  categoria({ id: 'b', nome: 'Lazer', ordem: 200 }),
]

describe('ajustes', () => {
  it('dia válido é inteiro entre 1 e 31', () => {
    expect(validarDia(31, 'Dia')).toEqual([])
    expect(validarDia(0, 'Dia')).toHaveLength(1)
    expect(validarDia(2.5, 'Dia')).toHaveLength(1)
  })

  it('nome repetido só conta dentro do mesmo grupo', () => {
    expect(validarCategoria({ nome: 'trisul', cor: null, tipo: 'despesa', categoriaPaiId: 'a' }, todas)).toHaveLength(1)
    expect(validarCategoria({ nome: 'Trisul', cor: '#ff0000', tipo: 'despesa', categoriaPaiId: null }, todas)).toEqual([])
    // Renomear para o próprio nome não é "repetido".
    expect(validarCategoria({ nome: 'Lazer', cor: '#ff0000', tipo: 'despesa', categoriaPaiId: null }, todas, 'b')).toEqual([])
  })

  it('não deixa criar sub de sub', () => {
    expect(validarCategoria({ nome: 'X', cor: null, tipo: 'despesa', categoriaPaiId: 'a1' }, todas)).toEqual([
      'Subcategoria só pode ficar dentro de uma categoria principal.',
    ])
  })

  it('ordem: principal vai para o fim, sub logo após a última irmã', () => {
    expect(ordemDaNova(null, todas)).toBe(300)
    expect(ordemDaNova('a', todas)).toBe(102)
    expect(ordemDaNova('b', todas)).toBe(201)
  })
})
