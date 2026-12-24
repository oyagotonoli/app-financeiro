/**
 * Gera os ícones PNG do app (public/icones/) sem nenhuma biblioteca de imagem:
 * desenha pixel a pixel o gráfico ascendente e grava em PNG com o
 * zlib que já vem no Node.
 *
 * Rodar só quando o desenho mudar:  node scripts/gerar-icones.mjs
 * Os PNGs gerados vão para o git; o build não roda este script.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

// Traços arredondados, dentro da área segura para recorte circular.
const MENTA = [162, 239, 188]
const BRANCO = [255, 255, 255]
const linha = [
  [0.222, 0.478],
  [0.399, 0.317],
  [0.514, 0.384],
  [0.731, 0.226],
]
function cor(x, y) {
  for (let j = 1; j < linha.length; j++) {
    const [a, b] = linha[j - 1]
    const dx = linha[j][0] - a,
      dy = linha[j][1] - b
    const t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy)))
    if (Math.hypot(x - a - t * dx, y - b - t * dy) < 0.036) return MENTA
  }
  for (let j = 0; j < 3; j++) {
    const centro = 0.28 + j * 0.22
    const topo = 0.653 - j * 0.097
    if (Math.hypot(x - centro, y - Math.max(topo, Math.min(0.721, y))) < 0.071) return BRANCO
  }
  const t = (x + y) / 2
  return [10 + 24 * t, 56 + 60 * t, 40 + 39 * t]
}

function desenhar(tamanho) {
  const AMOSTRAS = 4 // 4×4 amostras por pixel = bordas suaves (antisserrilhado)
  const linhas = []
  for (let py = 0; py < tamanho; py++) {
    const linha = Buffer.alloc(1 + tamanho * 3) // 1º byte: filtro PNG "nenhum"
    for (let px = 0; px < tamanho; px++) {
      const soma = [0, 0, 0]
      for (let sy = 0; sy < AMOSTRAS; sy++)
        for (let sx = 0; sx < AMOSTRAS; sx++) {
          const c = cor((px + (sx + 0.5) / AMOSTRAS) / tamanho, (py + (sy + 0.5) / AMOSTRAS) / tamanho)
          for (let i = 0; i < 3; i++) soma[i] += c[i]
        }
      for (let i = 0; i < 3; i++) linha[1 + px * 3 + i] = Math.round(soma[i] / AMOSTRAS ** 2)
    }
    linhas.push(linha)
  }
  return png(tamanho, Buffer.concat(linhas))
}

// --- Formato PNG: assinatura + blocos (IHDR, IDAT, IEND), cada um com CRC ---
const TABELA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = TABELA_CRC[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function bloco(tipo, dados) {
  const t = Buffer.from(tipo, 'ascii')
  const tam = Buffer.alloc(4)
  tam.writeUInt32BE(dados.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([t, dados])))
  return Buffer.concat([tam, t, dados, crc])
}
function png(tamanho, pixels) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(tamanho, 0)
  ihdr.writeUInt32BE(tamanho, 4)
  ihdr[8] = 8 // 8 bits por canal
  ihdr[9] = 2 // RGB, sem transparência (o iPhone pinta transparência de preto)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco('IHDR', ihdr),
    bloco('IDAT', deflateSync(pixels, { level: 9 })),
    bloco('IEND', Buffer.alloc(0)),
  ])
}

const pasta = new URL('../public/icones/', import.meta.url)
mkdirSync(pasta, { recursive: true })
for (const [nome, tamanho] of [
  ['apple-touch-icon.png', 180], // iPhone (tela de início)
  ['icone-192.png', 192],
  ['icone-512.png', 512],
  ['favicon-32.png', 32],
]) {
  writeFileSync(new URL(nome, pasta), desenhar(tamanho))
  console.log(`public/icones/${nome} (${tamanho}×${tamanho})`)
}
