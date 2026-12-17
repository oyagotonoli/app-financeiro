import { createClient } from '@supabase/supabase-js'
import type { Remoto, Versao } from '../services/sincronizar'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
export const cliente =
  url && /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) && chave?.startsWith('sb_publishable_')
    ? createClient(url, chave, { auth: { detectSessionInUrl: false } })
    : null

export function remoto(dono: string): Remoto {
  const db = cliente!
  const campos = 'revisao,conteudo,atualizado_em'
  return {
    async obter() {
      const { data, error } = await db.from('financeiro').select(campos).eq('dono', dono).maybeSingle()
      if (error) throw error
      return data as Versao | null
    },
    async publicar(conteudo, revisao) {
      const tabela = db.from('financeiro')
      const pedido = revisao
        ? tabela.update({ conteudo }).eq('dono', dono).eq('revisao', revisao)
        : tabela.insert({ dono, conteudo })
      const { data, error } = await pedido.select(campos).single()
      if (error || !data) throw new Error('Gravação não confirmada')
      return data as Versao
    },
  }
}
