import { formatarReais } from '../domain/dinheiro'

// Etapa 0: só uma página de "olá" para confirmar que o projeto compila,
// publica e abre no iPhone. As telas de verdade começam na etapa 2.
export function App() {
  return (
    <main className="pagina">
      <h1>Financeiro</h1>
      <p>Etapa 0 no ar.</p>
      <p className="exemplo">
        Teste de formatação: <strong>{formatarReais(123456)}</strong>
      </p>
      <p className="versao">Build: {__BUILD_TIME__}</p>
    </main>
  )
}
