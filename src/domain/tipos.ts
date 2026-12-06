/**
 * Entidades do app. Este arquivo só descreve FORMATOS de dados: não tem lógica.
 *
 * Convenções (seção 5.2 dos requisitos):
 * - Dinheiro em centavos inteiros (tipo Centavos).
 * - Datas de lançamento como "AAAA-MM-DD" (tipo DataISO), sem hora, para não
 *   sofrer com fuso horário.
 * - Toda entidade tem um id UUID e as datas de criação/alteração.
 */
import type { Centavos } from './dinheiro'
import type { DataISO } from './datas'

export type UUID = string

/** Momento exato (com hora), ex.: "2026-12-06T21:30:00.000Z". Só para auditoria. */
export type MomentoISO = string

export interface Entidade {
  id: UUID
  criadoEm: MomentoISO
  atualizadoEm: MomentoISO
}

// ---------------------------------------------------------------------------
// Configuração, contas e cartões
// ---------------------------------------------------------------------------

export interface Configuracao extends Entidade {
  /** Dia em que o salário cai (padrão 25). Define o ciclo. */
  diaSalario: number
  /** Saldo da conta corrente no INÍCIO do dia `dataInicio`. */
  saldoInicial: Centavos
  dataInicio: DataISO
  /** Saldo que o usuário vê no banco, só para conferência (3.5). */
  saldoBancoInformado: Centavos | null
  /** Categoria usada para identificar o salário (rosquinha "Próximo salário"). */
  categoriaSalarioId: UUID | null
  ultimoBackupEm: MomentoISO | null
}

export interface Conta extends Entidade {
  nome: string
}

export interface Cartao extends Entidade {
  nome: string
  /** Último dia de compras da fatura (padrão 24). */
  diaFechamento: number
  /** Dia em que a fatura é paga (padrão 25). */
  diaVencimento: number
  /** Conta de onde sai o pagamento da fatura. */
  contaPagamentoId: UUID
}

// ---------------------------------------------------------------------------
// Categorias
// ---------------------------------------------------------------------------

export interface Categoria extends Entidade {
  nome: string
  /** Cor em hexadecimal. Subcategorias usam a cor da categoria-pai (L3). */
  cor: string | null
  tipo: 'despesa' | 'receita'
  /** Preenchido só nas subcategorias (L3). */
  categoriaPaiId: UUID | null
  arquivada: boolean
  ordem: number
}

// ---------------------------------------------------------------------------
// Lançamentos
// ---------------------------------------------------------------------------

/**
 * Onde o lançamento acontece. É uma "união discriminada": ou é conta (e tem
 * contaId) ou é cartão (e tem cartaoId). Um lançamento de cartão sem cartaoId
 * simplesmente não compila — o erro aparece antes de o app rodar.
 */
export type Meio = { meio: 'conta'; contaId: UUID } | { meio: 'cartao'; cartaoId: UUID }

/** Identifica uma fatura: o cartão e o mês do vencimento ("2026-12"). */
export interface RefFatura {
  cartaoId: UUID
  competencia: string
}

export type Lancamento = Entidade &
  Meio & {
    data: DataISO
    descricao: string
    /** Sempre positivo. O sinal vem do `tipo`. */
    valor: Centavos
    tipo: 'debito' | 'credito'
    /** Vazio apenas no pagamento de fatura (que não é gasto de categoria). */
    categoriaId: UUID | null
    status: 'previsto' | 'realizado'
    observacao: string | null
    /** Preenchido nos lançamentos gerados por uma recorrência ou parcelamento. */
    recorrenciaId: UUID | null
    /** Posição na série: 3 em "3/10". */
    numeroOcorrencia: number | null
    /** Preenchido só no débito em conta que paga uma fatura (3.2). */
    pagamentoDeFatura: RefFatura | null
    /** Preenchido quando criado pelo botão "Repetir lançamento" (L6). */
    repetidoDeId: UUID | null
  }

// ---------------------------------------------------------------------------
// Recorrências e parcelamentos (usados a partir da etapa 4)
// ---------------------------------------------------------------------------

export type Recorrencia = Entidade &
  Meio & {
    tipoRecorrencia: 'fixa' | 'variavel' | 'parcelada'
    descricao: string
    /** Valor de cada ocorrência/parcela. */
    valor: Centavos
    tipo: 'debito' | 'credito'
    categoriaId: UUID | null
    /** Data da primeira ocorrência gerada. */
    dataInicio: DataISO
    /**
     * Dia do mês das ocorrências (pode mudar com "esta e as próximas").
     * Dia inexistente no mês vira o último dia (L7).
     */
    dia: number
    /**
     * Quantas ocorrências já foram geradas. Serve para continuar a série sem
     * recriar as que o usuário excluiu com "só esta".
     */
    ocorrenciasGeradas: number
    /** Obrigatória na variável; opcional na fixa; calculada na parcelada. */
    dataFim: DataISO | null
    /** Só no parcelado: total de parcelas (10 em "3/10"). */
    totalParcelas: number | null
    /** Só no parcelado: parcela da primeira ocorrência (L1). */
    parcelaInicial: number | null
  }
