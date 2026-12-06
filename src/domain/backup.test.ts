import { describe, expect, it } from 'vitest'
import { diasDesdeBackup, ErroBackup, lerBackup, montarBackup, precisaLembrarBackup, type DadosBackup } from './backup'
import { montarAbas } from './planilha'
import { CARTAO, cartao, categoria, configuracao, naConta, noCartao } from './testes/fabrica'

const dados: DadosBackup = {
  configuracao: configuracao(),
  contas: [{ id: 'conta-1', nome: 'Conta', criadoEm: '', atualizadoEm: '' }],
  cartoes: [cartao()],
  categorias: [categoria({ id: 'apto', nome: 'Apartamento' }), categoria({ id: 'trisul', nome: 'Trisul', categoriaPaiId: 'apto', cor: null })],
  recorrencias: [],
  lancamentos: [
    naConta({ data: '2026-12-05', valor: 157424, categoriaId: 'trisul', descricao: 'Trisul' }),
    noCartao({ data: '2026-12-10', valor: 4500, categoriaId: 'apto', descricao: 'Tinta' }),
  ],
}

describe('backup JSON', () => {
  it('ida e volta: o que sai é exatamente o que volta', () => {
    const backup = montarBackup(dados, '2026-12-06T10:00:00.000Z')
    const lido = lerBackup(JSON.stringify(backup))
    expect(lido.dados.lancamentos).toEqual(dados.lancamentos)
    expect(lido.dados.configuracao.ultimoBackupEm).toBe('2026-12-06T10:00:00.000Z')
  })

  it('recusa arquivos que não são backup, com mensagem clara', () => {
    expect(() => lerBackup('isto não é json')).toThrow(ErroBackup)
    expect(() => lerBackup('{"formato":"outro"}')).toThrow('não é um backup deste app')
    expect(() => lerBackup(JSON.stringify({ ...montarBackup(dados, 'x'), versao: 99 }))).toThrow('versão mais nova')
  })

  it('recusa backup com dados corrompidos antes de apagar qualquer coisa', () => {
    const b = montarBackup(dados, 'x')
    const semId = { ...b, dados: { ...b.dados, categorias: [{ nome: 'x' }] } }
    expect(() => lerBackup(JSON.stringify(semId))).toThrow('sem identificador')
    const valorRuim = { ...b, dados: { ...b.dados, lancamentos: [{ ...dados.lancamentos[0], valor: 12.5 }] } }
    expect(() => lerBackup(JSON.stringify(valorRuim))).toThrow('valor inválido')
  })
})

describe('lembrete de backup (4.5)', () => {
  it('conta os dias desde o último backup', () => {
    expect(diasDesdeBackup('2026-12-01', '2026-12-08')).toBe(7)
    expect(diasDesdeBackup(null, '2026-12-08')).toBeNull()
  })

  it('lembra só depois de 7 dias, ou se nunca fez — e só se houver dados', () => {
    expect(precisaLembrarBackup('2026-12-01', '2026-12-08', true)).toBe(false)
    expect(precisaLembrarBackup('2026-12-01', '2026-12-09', true)).toBe(true)
    expect(precisaLembrarBackup(null, '2026-12-09', true)).toBe(true)
    expect(precisaLembrarBackup(null, '2026-12-09', false)).toBe(false)
  })
})

describe('planilha', () => {
  const abas = montarAbas(dados, '2026-12-26')

  it('uma aba por entidade, mais as faturas calculadas', () => {
    expect(abas.map((a) => a.nome)).toEqual(['Lançamentos', 'Faturas', 'Recorrências', 'Categorias', 'Contas e cartões', 'Configuração'])
  })

  it('lançamentos com valor em reais, efeito com sinal e categoria principal', () => {
    const [trisul, tinta] = abas[0]!.linhas
    expect(trisul).toEqual([
      { data: '2026-12-05' }, 'Trisul', 'Débito', { reais: 157424 }, { reais: -157424 },
      'Conta corrente', 'Trisul', 'Apartamento', 'Realizado', '', '', '', dados.lancamentos[0]!.id,
    ])
    expect(tinta?.[9]).toBe('2026-12') // fatura da compra no cartão
  })

  it('faturas com situação calculada', () => {
    expect(abas[1]!.linhas).toEqual([['2026-12', { data: '2026-12-24' }, { data: '2026-12-25' }, { reais: 4500 }, 'Fechada', null]])
    expect(CARTAO).toBe('cartao-1')
  })
})
