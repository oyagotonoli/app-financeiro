import { Cloud } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { cliente, remoto } from '../data/nuvem'
import { sincronizar, type Base, type Resultado, type Escolha } from '../services/sincronizar'
import { montarBackup, type DadosBackup } from '../domain/backup'
import { entregarArquivo } from './arquivos'
import { useServicos } from './contexto'
import type { Servicos } from '../services'

const chave = 'financeiro.vinculo.v1'
type Estado = {
  status: string
  email?: string
  ocupado?: boolean
  escolha?: Exclude<Resultado, { base: Base }>
}
let estado: Estado = { status: 'Somente local' }
const ouvintes = new Set<() => void>()
function avisar(e: Estado) {
  estado = e
  ouvintes.forEach((f) => f())
}
function ouvir(f: () => void) {
  ouvintes.add(f)
  return () => {
    ouvintes.delete(f)
  }
}
export function useNuvem() {
  return useSyncExternalStore(
    ouvir,
    () => estado,
    () => estado,
  )
}
let geracao = 0
let ativo = false
let substituicoes = 0
export function versaoLocal() {
  return substituicoes
}

async function atualizar(s: Servicos, escolha?: Escolha) {
  if (!cliente || estado.ocupado || !ativo) return
  const inicio = geracao
  avisar({ ...estado, ocupado: true })
  try {
    const { data, error } = await cliente.auth.getSession()
    if (error) throw error
    if (inicio !== geracao) throw new Error('Sessão mudou')
    if (!data.session) {
      avisar({ status: 'Somente local' })
      return
    }
    const { id: dono, email } = data.session.user
    const marca = localStorage.getItem(chave)
    const base: Base | null = marca ? JSON.parse(marca) : null
    if (base && base.dono !== dono) {
      avisar({ email, status: 'Este aparelho está vinculado a outra conta' })
      return
    }
    const verificar = () => {
      if (!ativo || inicio !== geracao || localStorage.getItem(chave) !== marca)
        throw new Error('Sessão alterada')
    }
    verificar()
    const resultado = await sincronizar(
      dono,
      base,
      {
        snapshot: s.backup.snapshot,
        substituir: async (d, esperado) => {
          verificar()
          await s.backup.substituir(d, esperado)
          substituicoes++
        },
      },
      remoto(dono),
      escolha,
    )
    verificar()
    if ('base' in resultado) {
      localStorage.setItem(chave, JSON.stringify(resultado.base))
      avisar({
        email,
        status:
          'Sincronizado · ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      })
    } else
      avisar({
        email,
        status: base ? 'Conflito · Revisar versões' : 'Confirmar migração',
        escolha: resultado,
      })
  } catch {
    if (inicio !== geracao && !estado.email) return
    avisar({
      email: estado.email,
      status: navigator.onLine ? 'Sincronização pendente · Tentar novamente' : 'Offline · Dados locais',
    })
  }
}

// Pausa a troca de dados durante uma edição ou enquanto Ajustes estiver aberto.
export function useSincronizacao(inicio: boolean, pronto: boolean) {
  const s = useServicos()
  useEffect(() => {
    if (!cliente || !pronto) return
    ativo = true
    let timer = 0
    const agendar = () => {
      if (!inicio || document.hidden || estado.escolha || !estado.email) return
      window.clearTimeout(timer)
      timer = window.setTimeout(() => void atualizar(s), 650)
    }
    const cancelar = s.aoMudar(() => {
      if (estado.email && !estado.ocupado && !estado.escolha)
        avisar({ ...estado, status: 'Alterações pendentes' })
      agendar()
    })
    const { data } = cliente.auth.onAuthStateChange((evento, sessao) => {
      if (!sessao) {
        geracao++
        avisar({ status: 'Somente local' })
      } else if (evento === 'SIGNED_IN' || evento === 'INITIAL_SESSION') {
        avisar({ ...estado, email: sessao.user.email })
        agendar()
      }
    })
    const intervalo = window.setInterval(agendar, 60000)
    window.addEventListener('online', agendar)
    document.addEventListener('visibilitychange', agendar)
    agendar()
    return () => {
      ativo = false
      geracao++
      window.clearTimeout(timer)
      window.clearInterval(intervalo)
      cancelar()
      data.subscription.unsubscribe()
      window.removeEventListener('online', agendar)
      document.removeEventListener('visibilitychange', agendar)
    }
  }, [s, inicio, pronto])
}

async function guardar(d: DadosBackup) {
  const copia = montarBackup(d, new Date().toISOString())
  return entregarArquivo(
    'financeiro-antes-da-troca.json',
    new Blob([JSON.stringify(copia)], { type: 'application/json' }),
  )
}

export function ContaNuvem() {
  const s = useServicos()
  const { status, email, ocupado, escolha } = useNuvem()
  const [erro, mensagem] = useState('')
  const [entrando, aguardar] = useState(false)
  if (!cliente)
    return (
      <section className="quadro secao-ajustes">
        <h2>
          <Cloud />
          Sincronização
        </h2>
        <p>Somente local. A conexão com a nuvem ainda não foi configurada.</p>
      </section>
    )
  async function escolher(usar: Escolha['usar']) {
    if (!escolha) return
    const antigo = usar === 'local' ? escolha.nuvem : escolha.local
    if (
      !confirm(
        usar === 'local'
          ? 'Enviar todos os dados deste aparelho ao Supabase? A versão na nuvem será substituída.'
          : 'Substituir todos os dados deste aparelho pelos dados da nuvem?',
      )
    )
      return
    try {
      if (antigo && (await guardar(antigo)) !== 'entregue') return
      await atualizar(s, { usar, hash: escolha.hash, revisao: escolha.remoto?.revisao ?? null })
    } catch {
      mensagem('Não foi possível exportar a cópia anterior. Operação cancelada.')
    }
  }
  return (
    <section className="quadro secao-ajustes">
      <h2>
        <Cloud />
        Conta e sincronização
      </h2>
      <p role="status">{status}</p>
      {!email ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const form = new FormData(e.currentTarget)
            aguardar(true)
            mensagem('')
            try {
              const { error } = await cliente!.auth.signInWithPassword({
                email: String(form.get('email')).trim(),
                password: String(form.get('senha')),
              })
              if (error) throw error
              await atualizar(s)
            } catch {
              mensagem('Não foi possível entrar. Confira sua conexão e os dados de acesso.')
            } finally {
              aguardar(false)
            }
          }}
        >
          <label className="campo">
            E-mail
            <input name="email" type="email" required autoComplete="username" />
          </label>
          <label className="campo">
            Senha
            <input name="senha" type="password" required autoComplete="current-password" />
          </label>
          <button className="botao-principal" disabled={entrando || ocupado}>
            Entrar
          </button>
        </form>
      ) : (
        <>
          <span>{email}</span>
          {escolha && (
            <>
              <p>Aparelho · {escolha.local.lancamentos.length} lançamentos</p>
              <p>
                Nuvem ·{' '}
                {escolha.nuvem
                  ? escolha.nuvem.lancamentos.length +
                    ' lançamentos em ' +
                    new Date(escolha.remoto!.atualizado_em).toLocaleString('pt-BR')
                  : 'vazia'}
              </p>
              <p>
                Escolha a versão completa que deseja manter. Salve a cópia JSON oferecida antes da
                substituição. Depois, a sincronização será automática.
              </p>
              <button className="botao-principal" disabled={ocupado} onClick={() => void escolher('local')}>
                Usar dados deste aparelho
              </button>
              {escolha.nuvem && (
                <button
                  className="botao-secundario"
                  disabled={ocupado}
                  onClick={() => void escolher('remoto')}
                >
                  Usar dados da nuvem
                </button>
              )}
            </>
          )}
          <button className="botao-secundario" disabled={ocupado} onClick={() => void atualizar(s)}>
            Sincronizar agora
          </button>
          <button
            className="botao-texto"
            disabled={ocupado}
            onClick={async () => {
              const { error } = await cliente!.auth.signOut({ scope: 'local' })
              if (error) mensagem('Falha ao sair. Verifique a conexão.')
            }}
          >
            Sair e manter dados neste aparelho
          </button>
        </>
      )}
      <small>
        Use apenas em dispositivos pessoais. Os dados locais permanecem acessíveis offline, inclusive após
        sair.
      </small>
      {erro && <p role="alert">{erro}</p>}
    </section>
  )
}
