import { it, expect, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { criarRepositorioMemoria } from '../data/memoria/repositorioMemoria'
import { criarServicos } from '../services'
import { TelaInicio } from './telas/TelaInicio'

it.each([true, false])('renderiza o ciclo em desktop=%s', async (web) => {
  const s = criarServicos(criarRepositorioMemoria(), {
    hoje: () => '2026-12-06',
    agora: () => '2026-12-06T12:00:00Z',
    gerarId: () => crypto.randomUUID(),
  })
  await s.inicializar()
  await s.carregarDadosExemplo()
  vi.stubGlobal('window', { matchMedia: () => ({ matches: web }) })
  try {
    const html = renderToStaticMarkup(
      createElement(TelaInicio, {
        dados: await s.carregar(),
        hoje: s.ambiente.hoje(),
        onAbrir: vi.fn(),
        onNovo: vi.fn(),
        onAjustes: vi.fn(),
      }),
    )
    expect(html.includes('Ver agenda')).toBe(web)
    expect(html).toContain('3.575,74')
    expect(html).toContain('1.802,33')
    expect(html).toContain('Novo lançamento')
  } finally {
    vi.unstubAllGlobals()
  }
})
