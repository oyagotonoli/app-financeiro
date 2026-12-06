import { describe, expect, it } from 'vitest'
import type { DadosLancamento } from './lancamento'
import {
  aplicarEstaEProximas,
  criarSerie,
  dataDaOcorrencia,
  dividirEmParcelas,
  encerrarSerie,
  estenderSerie,
  propagarValorConfirmado,
  rotuloParcela,
  validarRepeticao,
} from './recorrencia'
import { CARTAO, CONTA } from './testes/fabrica'
import type { Lancamento } from './tipos'

const HOJE = '2026-12-10'

function carimbos() {
  let n = 0
  return () => ({ id: `id-${++n}`, agora: '2026-12-10T12:00:00.000Z' })
}

const naConta: DadosLancamento = {
  meio: 'conta',
  contaId: CONTA,
  data: '2026-12-05',
  descricao: 'Trisul',
  valor: 157424,
  tipo: 'debito',
  categoriaId: 'trisul',
  status: 'realizado',
  observacao: null,
}

const noCartao: DadosLancamento = {
  meio: 'cartao',
  cartaoId: CARTAO,
  data: '2026-12-02',
  descricao: 'Geladeira',
  valor: 450000,
  tipo: 'debito',
  categoriaId: 'parcelas',
  status: 'realizado',
  observacao: null,
}

const datas = (ls: Lancamento[]) => ls.map((l) => l.data)

describe('dividirEmParcelas (L2)', () => {
  it('divisão exata', () => {
    expect(dividirEmParcelas(450000, 10)).toEqual({ primeira: 45000, demais: 45000 })
  })

  it('centavos que sobram vão na 1ª parcela', () => {
    expect(dividirEmParcelas(1000, 3)).toEqual({ primeira: 334, demais: 333 })
    const { primeira, demais } = dividirEmParcelas(100000, 7)
    expect(primeira + demais * 6).toBe(100000)
  })
})

describe('validarRepeticao', () => {
  it('variável exige data final (3.4)', () => {
    expect(validarRepeticao({ tipo: 'recorrente', valorVaria: true, ate: null }, HOJE)).toHaveLength(1)
    expect(validarRepeticao({ tipo: 'recorrente', valorVaria: false, ate: null }, HOJE)).toEqual([])
  })

  it('parcela atual dentro do total', () => {
    const rep = { tipo: 'parcelado' as const, totalParcelas: 12, valorInformado: 'parcela' as const }
    expect(validarRepeticao({ ...rep, parcelaAtual: 13 }, HOJE)).toHaveLength(1)
    expect(validarRepeticao({ ...rep, parcelaAtual: 12 }, HOJE)).toEqual([])
  })
})

describe('dataDaOcorrencia', () => {
  it('mantém o dia; dia 31 vira o último dia em meses curtos (L7)', () => {
    const r = { dataInicio: '2027-01-31', dia: 31 }
    expect([0, 1, 2, 3].map((k) => dataDaOcorrencia(r, k))).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'])
  })
})

describe('criarSerie: parcelado', () => {
  it('geladeira em 10x: todas as parcelas de uma vez, numeradas e em meses seguidos', () => {
    const { recorrencia, lancamentos } = criarSerie(
      noCartao,
      { tipo: 'parcelado', totalParcelas: 10, parcelaAtual: 1, valorInformado: 'total' },
      HOJE,
      carimbos(),
    )
    expect(lancamentos).toHaveLength(10)
    expect(lancamentos.map((l) => l.valor)).toEqual(Array(10).fill(45000))
    expect(lancamentos.map((l) => rotuloParcela(l, recorrencia))).toEqual(
      ['1/10', '2/10', '3/10', '4/10', '5/10', '6/10', '7/10', '8/10', '9/10', '10/10'],
    )
    expect(datas(lancamentos).slice(0, 3)).toEqual(['2026-12-02', '2027-01-02', '2027-02-02'])
    expect(recorrencia.dataFim).toBe('2027-09-02')
    // 1ª realizada (como no formulário); demais futuras = previstas
    expect(lancamentos.map((l) => l.status).slice(0, 2)).toEqual(['realizado', 'previsto'])
  })

  it('sobra de centavos na 1ª parcela', () => {
    const { lancamentos } = criarSerie(
      { ...noCartao, valor: 1000 },
      { tipo: 'parcelado', totalParcelas: 3, parcelaAtual: 1, valorInformado: 'total' },
      HOJE,
      carimbos(),
    )
    expect(lancamentos.map((l) => l.valor)).toEqual([334, 333, 333])
  })

  it('parcelamento em andamento: "2/12" gera só da 2ª à 12ª (L1)', () => {
    const { recorrencia, lancamentos } = criarSerie(
      { ...noCartao, valor: 5242 },
      { tipo: 'parcelado', totalParcelas: 12, parcelaAtual: 2, valorInformado: 'parcela' },
      HOJE,
      carimbos(),
    )
    expect(lancamentos).toHaveLength(11)
    expect(rotuloParcela(lancamentos[0]!, recorrencia)).toBe('2/12')
    expect(rotuloParcela(lancamentos.at(-1)!, recorrencia)).toBe('12/12')
    expect(lancamentos.every((l) => l.valor === 5242)).toBe(true)
  })
})

describe('criarSerie: recorrente', () => {
  it('variável até out/2027: gera até a data final', () => {
    const { recorrencia, lancamentos } = criarSerie(
      naConta,
      { tipo: 'recorrente', valorVaria: true, ate: '2027-10-31' },
      HOJE,
      carimbos(),
    )
    expect(recorrencia.tipoRecorrencia).toBe('variavel')
    expect(datas(lancamentos).at(-1)).toBe('2027-10-05')
    expect(lancamentos).toHaveLength(11)
  })

  it('fixa sem fim: gera 12 meses à frente', () => {
    const { recorrencia, lancamentos } = criarSerie(
      { ...naConta, descricao: 'Salário', tipo: 'credito', data: '2026-11-25' },
      { tipo: 'recorrente', valorVaria: false, ate: null },
      HOJE,
      carimbos(),
    )
    expect(recorrencia.tipoRecorrencia).toBe('fixa')
    expect(datas(lancamentos).at(-1)).toBe('2027-11-25') // último ≤ 10/12/2027
    expect(recorrencia.ocorrenciasGeradas).toBe(lancamentos.length)
  })

  it('a primeira ocorrência existe mesmo começando além do horizonte', () => {
    const { lancamentos } = criarSerie(
      { ...naConta, data: '2028-06-05', status: 'previsto' },
      { tipo: 'recorrente', valorVaria: false, ate: null },
      HOJE,
      carimbos(),
    )
    expect(datas(lancamentos)).toEqual(['2028-06-05'])
  })
})

describe('estenderSerie', () => {
  const { recorrencia } = criarSerie(naConta, { tipo: 'recorrente', valorVaria: false, ate: null }, HOJE, carimbos())

  it('com o passar do tempo, gera os meses que entraram no horizonte', () => {
    const { recorrencia: r2, novos } = estenderSerie(recorrencia, '2027-02-10', carimbos())
    expect(datas(novos)).toEqual(['2028-01-05', '2028-02-05'])
    expect(novos.every((l) => l.status === 'previsto')).toBe(true)
    expect(r2.ocorrenciasGeradas).toBe(recorrencia.ocorrenciasGeradas + 2)
  })

  it('sem nada novo, não muda nada', () => {
    expect(estenderSerie(recorrencia, HOJE, carimbos()).novos).toEqual([])
  })

  it('respeita a data final', () => {
    const comFim = { ...recorrencia, dataFim: '2027-12-31' }
    expect(datas(estenderSerie(comFim, '2027-06-10', carimbos()).novos)).toEqual([])
  })
})

describe('"esta e as próximas" (3.4)', () => {
  const { recorrencia, lancamentos } = criarSerie(
    { ...naConta, status: 'realizado' },
    { tipo: 'recorrente', valorVaria: true, ate: '2027-05-31' },
    HOJE,
    carimbos(),
  )
  // dez (realizada), jan, fev, mar, abr, mai (previstas)
  const fev = lancamentos[2]!

  it('altera esta e as próximas previstas; anteriores e realizadas ficam (L5)', () => {
    const { alterados, recorrencia: r2 } = aplicarEstaEProximas(
      recorrencia,
      lancamentos,
      fev,
      { ...naConta, data: fev.data, valor: 160000, status: 'previsto' },
      'agora',
    )
    expect(datas(alterados)).toEqual(['2027-02-05', '2027-03-05', '2027-04-05', '2027-05-05'])
    expect(alterados.every((l) => l.valor === 160000)).toBe(true)
    expect(r2.valor).toBe(160000)
  })

  it('mudar o dia move as próximas para o novo dia, cada uma no seu mês', () => {
    const { alterados, recorrencia: r2 } = aplicarEstaEProximas(
      recorrencia,
      lancamentos,
      fev,
      { ...naConta, data: '2027-02-10', status: 'previsto' },
      'agora',
    )
    expect(datas(alterados)).toEqual(['2027-02-10', '2027-03-10', '2027-04-10', '2027-05-10'])
    expect(r2.dia).toBe(10)
  })

  it('trocar para cartão remove o contaId de todas', () => {
    const { alterados } = aplicarEstaEProximas(
      recorrencia,
      lancamentos,
      fev,
      { ...noCartao, data: fev.data, status: 'previsto' },
      'agora',
    )
    expect(alterados.every((l) => l.meio === 'cartao' && !('contaId' in l))).toBe(true)
  })
})

describe('encerrarSerie ("excluir esta e as próximas")', () => {
  const { recorrencia, lancamentos } = criarSerie(
    naConta,
    { tipo: 'recorrente', valorVaria: false, ate: null },
    HOJE,
    carimbos(),
  )

  it('remove as previstas desta em diante e encerra na anterior', () => {
    const mar = lancamentos[3]!
    const { recorrencia: r2, idsParaExcluir } = encerrarSerie(recorrencia, lancamentos, mar, 'agora')
    expect(idsParaExcluir).toHaveLength(lancamentos.length - 3)
    expect(r2.dataFim).toBe('2027-02-05')
    // E não volta a gerar nada depois.
    expect(estenderSerie(r2, '2028-06-01', carimbos()).novos).toEqual([])
  })
})

describe('propagarValorConfirmado (L4)', () => {
  const { recorrencia, lancamentos } = criarSerie(
    { ...naConta, valor: 120000, status: 'previsto' },
    { tipo: 'recorrente', valorVaria: true, ate: '2027-04-30' },
    HOJE,
    carimbos(),
  )

  it('próximas previstas passam a repetir o último valor confirmado', () => {
    const ajustada = { ...lancamentos[2]!, valor: 99900 } // ajustada à mão ("só esta")
    const serie = [lancamentos[0]!, lancamentos[1]!, ajustada, lancamentos[3]!, lancamentos[4]!]
    const confirmado = { ...lancamentos[0]!, status: 'realizado' as const, valor: 123456 }
    const res = propagarValorConfirmado(recorrencia, serie, confirmado, 'agora')!
    expect(res.recorrencia.valor).toBe(123456)
    // A ajustada à mão (99900) não muda.
    expect(res.alterados.map((l) => l.id)).toEqual([lancamentos[1]!.id, lancamentos[3]!.id, lancamentos[4]!.id])
  })

  it('não faz nada em série fixa ou com o mesmo valor', () => {
    expect(propagarValorConfirmado({ ...recorrencia, tipoRecorrencia: 'fixa' }, lancamentos, { ...lancamentos[0]!, valor: 1 }, 'agora')).toBeNull()
    expect(propagarValorConfirmado(recorrencia, lancamentos, lancamentos[0]!, 'agora')).toBeNull()
  })
})
