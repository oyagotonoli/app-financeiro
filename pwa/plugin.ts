/**
 * Plugin de build que gera o `sw.js` (service worker) com a lista EXATA dos
 * arquivos daquela versão.
 *
 * Por que gerar no build: os arquivos do app têm um código no nome que muda a
 * cada versão (ex.: index-BgpCqQ_u.js). Só no fim do build sabemos esses nomes.
 * A "versão" é um resumo (hash) dessa lista: se qualquer arquivo mudar, o sw.js
 * muda, e é assim que o iPhone descobre que há atualização.
 */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import type { Plugin } from 'vite'

function listarPasta(pasta: string): string[] {
  return readdirSync(pasta, { withFileTypes: true }).flatMap((item) => {
    const caminho = join(pasta, item.name)
    return item.isDirectory() ? listarPasta(caminho) : [caminho]
  })
}

export function serviceWorker(): Plugin {
  return {
    name: 'financeiro-service-worker',
    apply: 'build', // em desenvolvimento não há service worker (atrapalharia ver as mudanças)
    generateBundle(_opcoes, pacote) {
      const raiz = process.cwd()
      const doBuild = Object.keys(pacote)
      const daPastaPublic = listarPasta(join(raiz, 'public')).map((f) => relative(join(raiz, 'public'), f).replaceAll('\\', '/'))
      const arquivos = ['./', ...[...doBuild, ...daPastaPublic].filter((f) => !f.endsWith('.map')).sort().map((f) => `./${f}`)]

      // O hash inclui o CONTEÚDO dos arquivos (o nome dos da pasta public não muda quando eles mudam).
      const hash = createHash('sha256')
      for (const [nome, item] of Object.entries(pacote).sort(([a], [b]) => a.localeCompare(b)))
        hash.update(nome).update(item.type === 'chunk' ? item.code : item.source)
      for (const f of daPastaPublic) hash.update(f).update(readFileSync(join(raiz, 'public', f)))
      const versao = hash.digest('hex').slice(0, 12)

      const modelo = readFileSync(join(raiz, 'pwa', 'service-worker.js'), 'utf8')
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: modelo.replace('__VERSAO__', versao).replace('__ARQUIVOS__', JSON.stringify(arquivos, null, 2)),
      })
    },
  }
}
