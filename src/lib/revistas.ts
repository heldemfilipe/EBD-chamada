import { CARGOS } from '@/lib/constants'

// ─── Pedidos de revista da EBD ───────────────────────────────────────────────
// Compartilhado entre cliente e servidor: tipos, preços e mensagem de cobrança.

export type TipoRevista = 'professor' | 'aluno' | 'livro_apoio'
export type OrigemItem = 'aluno' | 'professor' | 'avulso' | 'reserva'

export const TIPOS_REVISTA: { id: TipoRevista; label: string; curto: string }[] = [
  { id: 'professor',   label: 'Professor',      curto: 'Professor' },
  { id: 'aluno',       label: 'Aluno',          curto: 'Aluno' },
  { id: 'livro_apoio', label: 'Só livro de apoio', curto: 'Só livro' },
]

export const ORIGEM_LABEL: Record<OrigemItem, string> = {
  aluno: 'Aluno cadastrado',
  professor: 'Professor cadastrado',
  avulso: 'Pessoa avulsa',
  reserva: 'Reserva',
}

export interface Precos {
  professor: number
  aluno: number
  livro_apoio: number
}

export const PRECOS_PADRAO: Precos = { professor: 15, aluno: 12, livro_apoio: 20 }

export interface Pedido {
  id: string
  ano: number
  trimestre: number
  precos: Precos
  observacoes: string | null
}

export interface ItemRevista {
  id: string
  turma_id: string | null
  origem: OrigemItem
  aluno_id: string | null
  professor_id: string | null
  nome: string | null
  /** Telefone do item (avulso) ou do cadastro (aluno/professor) */
  telefone: string | null
  /** Telefone gravado só neste pedido (para cobrança), sem mexer no cadastro */
  telefone_pedido: string | null
  data_nascimento: string | null
  /** Cargo eclesiástico do cadastro (aluno/professor) */
  cargo: string | null
  tipo: TipoRevista
  quantidade: number
  /** Leva também o livro de apoio (além da revista de professor/aluno) */
  livro_apoio: boolean
  recebido: boolean
  pago: boolean
  pagador_id: string | null
  /** Quem paga é alguém fora da EBD (tabela revista_pagadores) */
  pagador_externo_id: string | null
  /** Identifica a pessoa (a mesma pessoa pode ter várias linhas: professor em mais de uma turma etc.) */
  pessoa: string
}

/** Pagador fora da EBD: só nome e telefone, para a cobrança */
export interface PagadorExterno {
  id: string
  nome: string
  telefone: string | null
  cargo: string | null
  /** Vinculado a alguém cadastrado na EBD (que não pega revista) */
  aluno_id: string | null
  professor_id: string | null
  /** Mesma chave de pessoa das linhas do pedido (junta a cobrança se ela também tiver revista) */
  pessoa: string
}

/** Pessoa do cadastro da EBD, para escolher como pagador */
export interface PessoaCadastro {
  origem: 'aluno' | 'professor'
  id: string
  nome: string
  telefone: string | null
  cargo: string | null
  pessoa: string
}

export interface Categoria {
  id: string
  nome: string
  faixa_idade: string | null
  ordem: number
}

export interface TurmaRevista {
  id: string
  nome: string
  cor: string | null
  idade_min: number | null
  idade_max: number | null
  revista_categoria_id: string | null
}

export interface AjusteResumo {
  categoria_id: string
  professor: number | null
  aluno: number | null
  livro_apoio: number | null
}

export interface ConfigRevista {
  mensagem_cobranca: string
  chave_pix: string | null
}

/** Categorias da CPAD sugeridas ao configurar pela primeira vez */
export const CATEGORIAS_SUGERIDAS: { nome: string; faixa_idade: string | null }[] = [
  { nome: 'Adultos', faixa_idade: null },
  { nome: 'Jovens', faixa_idade: null },
  { nome: 'Adolescentes', faixa_idade: '13-14' },
  { nome: 'Pré-adolescentes', faixa_idade: '11-12' },
  { nome: 'Juniores', faixa_idade: '9-10' },
  { nome: 'Primários', faixa_idade: '7-8' },
  { nome: 'Jardim de Infância', faixa_idade: '4-6' },
  { nome: 'Maternal', faixa_idade: '2-3' },
]

export const MENSAGEM_COBRANCA_PADRAO = `Paz do Senhor, {primeiro_nome}! Tudo bem?

Passando para lembrar do pagamento da revista da EBD do {trimestre}:
{itens}

Total: *{total}*
{pix}
Deus abençoe!`

export const VARIAVEIS_COBRANCA: { chave: string; descricao: string }[] = [
  { chave: '{primeiro_nome}', descricao: 'Primeiro nome de quem paga' },
  { chave: '{nome}',          descricao: 'Nome completo de quem paga' },
  { chave: '{itens}',         descricao: 'Lista das revistas em aberto, com o valor de cada uma' },
  { chave: '{total}',         descricao: 'Valor total em aberto' },
  { chave: '{trimestre}',     descricao: 'Trimestre do pedido (ex.: 1º trimestre de 2027)' },
  { chave: '{pix}',           descricao: 'Linha com a chave PIX (fica vazia se não houver)' },
]

/** Leva o livro de apoio junto com a revista */
export const temLivroExtra = (item: Pick<ItemRevista, 'tipo' | 'livro_apoio'>) => item.livro_apoio && item.tipo !== 'livro_apoio'

export function precoDoItem(item: Pick<ItemRevista, 'tipo' | 'quantidade' | 'livro_apoio'>, precos: Precos): number {
  const livro = temLivroExtra(item) ? precos.livro_apoio : 0
  return ((precos[item.tipo] ?? 0) + livro) * item.quantidade
}

/** Nome com a sigla do cargo na frente (ex.: "Pb Natan"), sem repetir se o nome já começa com ela */
export function nomeComCargo(p: { nome: string; cargo: string | null }): string {
  const sigla = CARGOS.find(c => c.label === p.cargo)?.sigla
  if (!sigla || p.nome.toLowerCase().startsWith(`${sigla.toLowerCase()} `)) return p.nome
  return `${sigla} ${p.nome}`
}

/** Nome da revista para exibir na tela (com a sigla do cargo) */
export const nomeExibicao = (item: Pick<ItemRevista, 'nome' | 'origem' | 'quantidade' | 'cargo'>) =>
  nomeComCargo({ nome: nomeDoItem(item), cargo: item.cargo })

export const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const nomeTrimestre = (ano: number, trimestre: number) => `${trimestre}º trimestre de ${ano}`

export function nomeDoItem(item: Pick<ItemRevista, 'nome' | 'origem' | 'quantidade'>): string {
  if (item.nome?.trim()) return item.nome.trim()
  if (item.origem === 'reserva') return item.quantidade > 1 ? `Reserva (${item.quantidade})` : 'Reserva'
  return 'Sem nome'
}

/** Trimestre de hoje */
export function trimestreAtual(hoje = new Date()): { ano: number; trimestre: number } {
  // Pelo horário de Brasília: o servidor roda em UTC e erraria a virada do trimestre à noite
  const [ano, mes] = hoje.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).split('-').map(Number)
  return { ano, trimestre: Math.floor((mes - 1) / 3) + 1 }
}

/** Trimestre seguinte ao de hoje */
export function proximoTrimestre(hoje = new Date()): { ano: number; trimestre: number } {
  const { ano, trimestre: t } = trimestreAtual(hoje)
  return t === 4 ? { ano: ano + 1, trimestre: 1 } : { ano, trimestre: t + 1 }
}

export function montarMensagemCobranca(
  template: string,
  v: { nome: string; itens: { descricao: string; valor: number }[]; total: number; ano: number; trimestre: number; chavePix: string | null },
): string {
  const itens = v.itens.map(i => `• ${i.descricao}: ${moeda(i.valor)}`).join('\n')
  const pix = v.chavePix?.trim() ? `Chave PIX: ${v.chavePix.trim()}\n` : ''
  return template
    .replace(/\{primeiro_nome\}/gi, v.nome.trim().split(/\s+/)[0] ?? '')
    .replace(/\{nome\}/gi, v.nome.trim())
    .replace(/\{itens\}/gi, itens)
    .replace(/\{total\}/gi, moeda(v.total))
    .replace(/\{trimestre\}/gi, nomeTrimestre(v.ano, v.trimestre))
    .replace(/\{pix\}\n?/gi, pix)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
