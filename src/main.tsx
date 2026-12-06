import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { criarRepositorioLocal } from './data/local/repositorioLocal'
import { criarServicos } from './services'
import { ambienteReal } from './services/ambiente'
import { App } from './ui/App'
import { ProvedorServicos } from './ui/contexto'
import './ui/estilos.css'

// "Raiz de composição": o ÚNICO lugar que escolhe qual armazenamento usar.
// Para trocar por nuvem no futuro, muda-se esta linha.
const servicos = criarServicos(criarRepositorioLocal(), ambienteReal)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ProvedorServicos servicos={servicos}>
      <App />
    </ProvedorServicos>
  </StrictMode>,
)
