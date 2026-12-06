import { describe, expect, it } from 'vitest'
import { adicionarDias, adicionarMeses, dataNoMes, diasNoMes, hojeLocal, mesDe, partes } from './datas'

describe('partes', () => {
  it('separa ano, mês e dia', () => {
    expect(partes('2026-12-25')).toEqual({ ano: 2026, mes: 12, dia: 25 })
  })

  it('recusa formatos e datas inexistentes', () => {
    expect(() => partes('25/12/2026')).toThrow()
    expect(() => partes('2026-02-30')).toThrow()
    expect(() => partes('2026-13-01')).toThrow()
  })
})

describe('diasNoMes', () => {
  it('conhece meses curtos e anos bissextos', () => {
    expect(diasNoMes(2026, 2)).toBe(28)
    expect(diasNoMes(2028, 2)).toBe(29)
    expect(diasNoMes(2026, 4)).toBe(30)
    expect(diasNoMes(2026, 12)).toBe(31)
  })
})

describe('dataNoMes (L7: dia inexistente vira último dia do mês)', () => {
  it('monta a data normalmente', () => {
    expect(dataNoMes(2026, 12, 25)).toBe('2026-12-25')
  })

  it('usa o último dia quando o dia não existe', () => {
    expect(dataNoMes(2027, 2, 31)).toBe('2027-02-28')
    expect(dataNoMes(2026, 4, 31)).toBe('2026-04-30')
  })

  it('aceita mês 13 e mês 0 (virada de ano)', () => {
    expect(dataNoMes(2026, 13, 25)).toBe('2027-01-25')
    expect(dataNoMes(2027, 0, 25)).toBe('2026-12-25')
  })
})

describe('adicionarDias', () => {
  it('atravessa fim de mês e de ano', () => {
    expect(adicionarDias('2026-12-31', 1)).toBe('2027-01-01')
    expect(adicionarDias('2027-01-25', -1)).toBe('2027-01-24')
    expect(adicionarDias('2027-03-01', -1)).toBe('2027-02-28')
  })
})

describe('adicionarMeses', () => {
  it('mantém o dia quando possível', () => {
    expect(adicionarMeses('2026-12-10', 1)).toBe('2027-01-10')
    expect(adicionarMeses('2026-12-10', 10)).toBe('2027-10-10')
  })

  it('usa o último dia do mês quando o dia não existe', () => {
    expect(adicionarMeses('2027-01-31', 1)).toBe('2027-02-28')
  })
})

describe('mesDe e hojeLocal', () => {
  it('extrai o mês', () => {
    expect(mesDe('2026-12-25')).toBe('2026-12')
  })

  it('usa a data local do aparelho, não a de Greenwich', () => {
    // 23h do dia 24 no horário local continua sendo dia 24.
    expect(hojeLocal(new Date(2026, 11, 24, 23, 30))).toBe('2026-12-24')
  })
})
