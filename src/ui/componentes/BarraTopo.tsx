import { useLayoutEffect } from 'react'
import { ChevronLeft } from 'lucide-react'

export function Marca() {
  return <img className="marca-app" src="./icones/icone-192.png" width="36" height="36" alt="" />
}

export function BarraTopo({ titulo, onFechar }: { titulo: string; onFechar: () => void }) {
  // Ao abrir pelo fim do painel, mantenha o título e o seletor de tipo visíveis.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  return (
    <header className="barra-topo">
      <button type="button" onClick={onFechar} aria-label="Voltar">
        <ChevronLeft />
      </button>
      <h1>{titulo}</h1>
      <Marca />
    </header>
  )
}
