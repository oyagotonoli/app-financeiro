import { describe, expect, it } from 'vitest'
import { cicloDe, estaNoCiclo, proximoCiclo } from './ciclo'

describe('cicloDe (salário no dia 25)', () => {
  it('o dia do salário abre um ciclo novo', () => {
    expect(cicloDe('2026-12-25', 25)).toEqual({ inicio: '2026-12-25', fim: '2027-01-24' })
  })

  it('a véspera do salário ainda é o ciclo anterior', () => {
    expect(cicloDe('2026-12-24', 25)).toEqual({ inicio: '2026-11-25', fim: '2026-12-24' })
  })

  it('o começo do mês pertence ao ciclo que começou no mês anterior', () => {
    expect(cicloDe('2026-12-01', 25)).toEqual({ inicio: '2026-11-25', fim: '2026-12-24' })
  })

  it('atravessa a virada de ano', () => {
    expect(cicloDe('2027-01-10', 25)).toEqual({ inicio: '2026-12-25', fim: '2027-01-24' })
  })
})

describe('cicloDe com dia configurável', () => {
  it('salário no dia 5', () => {
    expect(cicloDe('2026-12-04', 5)).toEqual({ inicio: '2026-11-05', fim: '2026-12-04' })
  })

  it('salário no dia 31 em meses curtos (L7)', () => {
    expect(cicloDe('2027-02-28', 31)).toEqual({ inicio: '2027-02-28', fim: '2027-03-30' })
    expect(cicloDe('2027-03-30', 31)).toEqual({ inicio: '2027-02-28', fim: '2027-03-30' })
    expect(cicloDe('2027-03-31', 31)).toEqual({ inicio: '2027-03-31', fim: '2027-04-29' })
  })
})

describe('proximoCiclo', () => {
  it('começa no dia seguinte ao fim do atual', () => {
    const atual = cicloDe('2026-12-10', 25)
    expect(proximoCiclo(atual, 25)).toEqual({ inicio: '2026-12-25', fim: '2027-01-24' })
  })

  it('ciclos consecutivos não deixam buracos nem se sobrepõem (12 meses, dia 31)', () => {
    let ciclo = cicloDe('2027-01-31', 31)
    for (let i = 0; i < 12; i++) {
      const prox = proximoCiclo(ciclo, 31)
      expect(cicloDe(ciclo.fim, 31)).toEqual(ciclo)
      expect(cicloDe(prox.inicio, 31)).toEqual(prox)
      ciclo = prox
    }
  })
})

describe('estaNoCiclo', () => {
  const ciclo = { inicio: '2026-11-25', fim: '2026-12-24' }

  it('inclui o primeiro e o último dia', () => {
    expect(estaNoCiclo('2026-11-25', ciclo)).toBe(true)
    expect(estaNoCiclo('2026-12-24', ciclo)).toBe(true)
  })

  it('exclui os dias de fora', () => {
    expect(estaNoCiclo('2026-11-24', ciclo)).toBe(false)
    expect(estaNoCiclo('2026-12-25', ciclo)).toBe(false)
  })
})
