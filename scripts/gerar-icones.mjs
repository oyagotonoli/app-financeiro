/**
 * Gera os ícones PNG do app (public/icones/) sem nenhuma biblioteca de imagem:
 * desenha pixel a pixel uma rosquinha (o símbolo do app) e grava em PNG com o
 * zlib que já vem no Node.
 *
 * Rodar só quando o desenho mudar:  node scripts/gerar-icones.mjs
 * Os PNGs gerados vão para o git; o build não roda este script.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const FUNDO_TOPO = [37, 99, 235] // azul (cor primária do app)
const FUNDO_BASE = [29, 78, 216]
// Fatias: [cor, fração do círculo]. As cores são as das categorias padrão.
const FATIAS = [
  [[255, 255, 255], 0.46], // "disponível" em branco
  [[249, 115, 22], 0.2], // laranja
  [[20, 184, 166], 0.18], // verde-água
  [[234, 179, 8], 0.16], // amarelo
]
const VAO = 0.012 // espaço entre as fatias (fração do círculo)

/**
 * Cor do pixel (x, y), com x e y de 0 a 1. A rosquinha fica dentro do círculo
 * central de 80% — a "zona segura" dos ícones "maskable" do Android, que podem
 * ser recortados em círculo. O iPhone arredonda os cantos sozinho.
 */
function cor(x, y) {
  const fundo = FUNDO_TOPO.map((c, i) => c + (FUNDO_BASE[i] - c) * y)
  const dx = x - 0.5
  const dy = y - 0.5
  const r = Math.hypot(dx, dy)
  if (r < 0.2 || r > 0.33) return fundo
  // Ângulo a partir do topo, no sentido horário, de 0 a 1.
  const a = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1
  let inicio = 0
  for (const [c, fracao] of FATIAS) {
    if (a >= inicio + VAO / 2 && a < inicio + fracao - VAO / 2) return c
    inicio += fracao
  }
  return fundo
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
