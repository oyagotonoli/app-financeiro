import { it, expect } from 'vitest'
import { criarRepositorioMemoria } from '../data/memoria/repositorioMemoria'
import { criarServicos } from './index'
import { sincronizar, type Remoto, type Versao, type Resultado } from './sincronizar'
import { agenda } from '../domain/painel'

async function aparelho() {
  const s = criarServicos(criarRepositorioMemoria(), {
    hoje: () => '2026-12-06',
    agora: () => '2026-12-06T12:00:00Z',
    gerarId: () => crypto.randomUUID(),
  })
  await s.inicializar()
  return s
}
function servidor(): Remoto {
  let v: Versao | null = null
  let i = 0
  return {
    obter: async () => v,
    publicar: async (conteudo, revisao) => {
      if ((v?.revisao ?? null) !== revisao) throw Error('Conflito')
      return (v = { conteudo, revisao: String(++i), atualizado_em: new Date().toISOString() })
    },
  }
}
function base(r: Resultado) {
  if (!('base' in r)) throw Error('Faltou sincronizar')
  return r.base
}
async function iniciar() {
  const a = await aparelho(),
    b = await aparelho(),
    api = servidor()
  await a.carregarDadosExemplo()
  const oferta = await sincronizar('a', null, a.backup, api)
  if ('base' in oferta) throw Error('Envio sem consentimento')
  expect(await api.obter()).toBeNull()
  const primeira = base(
    await sincronizar('a', null, a.backup, api, { usar: 'local', hash: oferta.hash, revisao: null }),
  )
  const convite = await sincronizar('a', null, b.backup, api)
  if ('base' in convite) throw Error('Troca sem consentimento')
  const segunda = base(
    await sincronizar('a', null, b.backup, api, { usar: 'remoto', hash: convite.hash, revisao: primeira.revisao }),
  )
  return { a, b, api, primeira, segunda }
}
it('migra duas instalações por confirmação e replica alterações e exclusões sem criar backup fictício', async () => {
  const { a, b, api, primeira, segunda } = await iniciar()
  expect(await b.backup.snapshot()).toEqual(await a.backup.snapshot())
  const l = (await a.carregar()).lancamentos.find((l) => !l.recorrenciaId)!
  await a.lancamentos.excluir(l.id)
  const nova = base(await sincronizar('a', primeira, a.backup, api))
  expect(base(await sincronizar('a', segunda, b.backup, api))).toEqual(nova)
  expect(await b.backup.snapshot()).toEqual(await a.backup.snapshot())
  expect((await b.carregar()).config.ultimoBackupEm).toBeNull()
})
it('preserva as duas versões se ambos editaram offline e rejeita escolha desatualizada', async () => {
  const { a, b, api, primeira, segunda } = await iniciar()
  await a.ajustes.informarSaldoBanco(1)
  await b.ajustes.informarSaldoBanco(2)
  await sincronizar('a', primeira, a.backup, api)
  const r = await sincronizar('a', segunda, b.backup, api)
  if ('base' in r) throw Error('Sobrescrita')
  expect(r.nuvem?.configuracao.saldoBancoInformado).toBe(1)
  expect(r.local.configuracao.saldoBancoInformado).toBe(2)
  await b.ajustes.informarSaldoBanco(3)
  expect(
    await sincronizar('a', segunda, b.backup, api, { usar: 'remoto', hash: r.hash, revisao: r.remoto!.revisao }),
  ).not.toHaveProperty('base')
  expect((await b.carregar()).config.saldoBancoInformado).toBe(3)
})
it('impede envio para outra conta e substituição durante uma gravação', async () => {
  const { a, api, primeira } = await iniciar()
  await expect(sincronizar('b', primeira, a.backup, api)).rejects.toThrow('Conta diferente')
  const dados = await a.backup.snapshot()
  await a.ajustes.informarSaldoBanco(500)
  await expect(a.backup.substituir(dados, JSON.stringify(dados))).rejects.toThrow()
  expect((await a.carregar()).config.saldoBancoInformado).toBe(500)
})
it('falha de rede e conteúdo corrompido preservam dados', async () => {
  const { a, api, primeira } = await iniciar()
  const antes = await a.backup.snapshot()
  await expect(
    sincronizar('a', primeira, a.backup, {
      ...api,
      obter: async () => {
        throw Error('Offline')
      },
    }),
  ).rejects.toThrow()
  await api.publicar('{}', primeira.revisao)
  await expect(sincronizar('a', primeira, a.backup, api)).rejects.toThrow()
  expect(await a.backup.snapshot()).toEqual(antes)
})
it('agenda inclui previstos, fechamento e vencimento em ordem', async () => {
  const { a } = await iniciar()
  const d = await a.carregar()
  const eventos = agenda('2026-12-06', d.lancamentos, d.cartoes)
  expect(eventos.map((e) => e.data)).toEqual(eventos.map((e) => e.data).sort())
  expect(eventos).toContainEqual(expect.objectContaining({ data: '2026-12-24', nome: 'Fechamento da fatura' }))
  expect(eventos).toContainEqual(expect.objectContaining({ data: '2026-12-25', nome: 'Vencimento da fatura' }))
})
