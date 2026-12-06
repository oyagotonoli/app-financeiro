/**
 * Tudo o que é "imprevisível" fica aqui: gerar ids e saber que horas são.
 * Os serviços recebem um Ambiente em vez de chamar Date/crypto direto — assim
 * os testes usam um ambiente com data e ids fixos e o resultado é sempre igual.
 */
import { hojeLocal, type DataISO } from '../domain/datas'
import type { MomentoISO, UUID } from '../domain/tipos'

export interface Ambiente {
  gerarId(): UUID
  agora(): MomentoISO
  hoje(): DataISO
}

/**
 * UUID v4. O `crypto.randomUUID` só existe em páginas HTTPS ou localhost; ao
 * testar no iPhone pela rede de casa (http://192.168…) ele não existe, então
 * montamos o UUID manualmente com `crypto.getRandomValues`, que funciona sempre.
 */
export function gerarUuid(): UUID {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6]! & 0x0f) | 0x40 // versão 4
  b[8] = (b[8]! & 0x3f) | 0x80 // variante RFC 4122
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

export const ambienteReal: Ambiente = {
  gerarId: gerarUuid,
  agora: () => new Date().toISOString(),
  hoje: () => hojeLocal(),
}
