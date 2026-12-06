/**
 * Junta vários avisos de mudança em um só. Se um serviço grava 10 parcelas em
 * sequência, as telas recarregam uma vez, e não dez.
 */
export class Notificador {
  private ouvintes = new Set<() => void>()
  private agendado = false

  inscrever(ouvinte: () => void): () => void {
    this.ouvintes.add(ouvinte)
    return () => this.ouvintes.delete(ouvinte)
  }

  avisar(): void {
    if (this.agendado) return
    this.agendado = true
    // Espera o código atual terminar antes de avisar (agrupa avisos seguidos).
    setTimeout(() => {
      this.agendado = false
      for (const ouvinte of this.ouvintes) ouvinte()
    }, 0)
  }
}
