"use client"

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowDown, ArrowUp, Check, Loader2, MessageCircle, Plus, Send, Trash2, UserRound, X } from 'lucide-react'
import {
  criarPedido, salvarCategorias, salvarConfigRevista, salvarItem, salvarPrecos, trocarPagadorGrupo,
} from '@/actions/revistas'
import {
  CATEGORIAS_SUGERIDAS, MENSAGEM_COBRANCA_PADRAO, ORIGEM_LABEL, TIPOS_REVISTA, VARIAVEIS_COBRANCA,
  montarMensagemCobranca, nomeComCargo, nomeDoItem, nomeExibicao, nomeTrimestre, trimestreAtual,
  type ConfigRevista, type ItemRevista, type OrigemItem, type PagadorExterno, type PessoaCadastro, type Pedido, type Precos, type TipoRevista,
} from '@/lib/revistas'
import { linkWhatsApp, telefoneWhatsApp } from '@/lib/lembrete-whatsapp'
import { toast } from '@/lib/toast'
import { SEM_TURMA, type DadosRevistas } from './_tipos'
import { CARGOS } from '@/lib/constants'
import { cn } from '@/lib/utils'

const SEM_CARGO = '__sem_cargo__'

function Rodape({ salvando, onCancelar, onSalvar, rotulo = 'Salvar', desabilitado }: {
  salvando: boolean; onCancelar: () => void; onSalvar: () => void; rotulo?: string; desabilitado?: boolean
}) {
  return (
    <DialogFooter>
      <Button variant="outline" onClick={onCancelar} disabled={salvando}>Cancelar</Button>
      <Button onClick={onSalvar} disabled={salvando || desabilitado}>
        {salvando ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Salvando...</> : rotulo}
      </Button>
    </DialogFooter>
  )
}

// ─── Novo pedido ─────────────────────────────────────────────────────────────
export function NovoPedidoDialog({ open, onClose, pedidos, onCriado }: {
  open: boolean
  onClose: () => void
  pedidos: DadosRevistas['pedidos']
  onCriado: (id: string) => void
}) {
  const [ano, setAno] = useState('')
  const [tri, setTri] = useState('1')
  const [modo, setModo] = useState<'cadastro' | 'copiar' | 'vazio'>('cadastro')
  const [copiarDe, setCopiarDe] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!open) return
    // Sugere o trimestre atual; se já tiver pedido, o próximo que ainda não tem
    let { ano: a, trimestre: t } = trimestreAtual()
    while (pedidos.some(p => p.ano === a && p.trimestre === t)) {
      if (t === 4) { a += 1; t = 1 } else t += 1
    }
    setAno(String(a))
    setTri(String(t))
    setModo(pedidos.length ? 'copiar' : 'cadastro')
    setCopiarDe(pedidos[0]?.id ?? '')
  }, [open, pedidos])

  async function criar() {
    setSalvando(true)
    const res = await criarPedido({ ano: Number(ano), trimestre: Number(tri), modo, copiarDe })
    setSalvando(false)
    if (!res.success) { toast(res.error, 'error'); return }
    toast('Pedido criado.', 'success')
    onCriado(res.id)
    onClose()
  }

  const opcoes: { id: typeof modo; titulo: string; desc: string; desabilitado?: boolean }[] = [
    { id: 'copiar', titulo: 'Copiar um pedido anterior', desc: 'Mesmas pessoas, turmas, avulsos, reservas e quem paga. Recebido e pago começam zerados.', desabilitado: !pedidos.length },
    { id: 'cadastro', titulo: 'A partir do cadastro atual', desc: 'Alunos ativos de cada turma e os professores das turmas em que lecionam.' },
    { id: 'vazio', titulo: 'Começar vazio', desc: 'Você adiciona as revistas uma a uma.' },
  ]

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo pedido de revistas</DialogTitle>
          <DialogDescription>A lista do pedido é separada do cadastro: mudar alguém de turma aqui não altera a chamada.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Ano</Label>
              <Input type="number" value={ano} onChange={e => setAno(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Trimestre</Label>
              <Select value={tri} onValueChange={setTri}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4].map(t => <SelectItem key={t} value={String(t)}>{t}º trimestre</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            {opcoes.map(o => (
              <label
                key={o.id}
                className={`flex gap-3 rounded-lg border p-3 cursor-pointer ${modo === o.id ? 'border-primary bg-primary/5' : ''} ${o.desabilitado ? 'opacity-50 pointer-events-none' : ''}`}
              >
                <input type="radio" name="modo" className="mt-1" checked={modo === o.id} onChange={() => setModo(o.id)} />
                <div className="flex-1 space-y-2">
                  <div>
                    <p className="text-sm font-medium">{o.titulo}</p>
                    <p className="text-xs text-muted-foreground">{o.desc}</p>
                  </div>
                  {o.id === 'copiar' && modo === 'copiar' && (
                    <Select value={copiarDe} onValueChange={setCopiarDe}>
                      <SelectTrigger className="h-8"><SelectValue placeholder="Escolha o pedido" /></SelectTrigger>
                      <SelectContent>
                        {pedidos.map(p => <SelectItem key={p.id} value={p.id}>{nomeTrimestre(p.ano, p.trimestre)}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </label>
            ))}
          </div>
        </div>
        <Rodape salvando={salvando} onCancelar={onClose} onSalvar={criar} rotulo="Criar pedido"
          desabilitado={!ano || (modo === 'copiar' && !copiarDe)} />
      </DialogContent>
    </Dialog>
  )
}

// ─── Preços ──────────────────────────────────────────────────────────────────
export function PrecosDialog({ open, onClose, pedido, onSalvo }: {
  open: boolean; onClose: () => void; pedido: Pedido; onSalvo: () => void
}) {
  const [precos, setPrecos] = useState<Record<keyof Precos, string>>({ professor: '', aluno: '', livro_apoio: '' })
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (open) setPrecos({
      professor: String(pedido.precos.professor), aluno: String(pedido.precos.aluno), livro_apoio: String(pedido.precos.livro_apoio),
    })
  }, [open, pedido])

  async function salvar() {
    setSalvando(true)
    const conv = (v: string) => Number(v.replace(',', '.'))
    const res = await salvarPrecos(pedido.id, { professor: conv(precos.professor), aluno: conv(precos.aluno), livro_apoio: conv(precos.livro_apoio) })
    setSalvando(false)
    if (!res.success) { toast(res.error, 'error'); return }
    toast('Preços salvos.', 'success')
    onSalvo()
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Preços das revistas</DialogTitle>
          <DialogDescription>
            Valem para o {nomeTrimestre(pedido.ano, pedido.trimestre)}. O próximo pedido já começa com estes valores.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {TIPOS_REVISTA.map(t => (
            <div key={t.id} className="flex items-center gap-3">
              <Label className="flex-1">{t.label}</Label>
              <div className="relative w-32">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
                <Input
                  inputMode="decimal"
                  className="pl-9 text-right"
                  value={precos[t.id]}
                  onChange={e => setPrecos(p => ({ ...p, [t.id]: e.target.value }))}
                />
              </div>
            </div>
          ))}
        </div>
        <Rodape salvando={salvando} onCancelar={onClose} onSalvar={salvar} />
      </DialogContent>
    </Dialog>
  )
}

// ─── Quem paga (busca + pagador fora da EBD) ─────────────────────────────────
type EscolhaPagador =
  | { tipo: 'propria' }
  | { tipo: 'item'; id: string }
  | { tipo: 'externo'; id: string | null; nome: string; telefone: string; cargo: string }
  /** Cadastrado na EBD mas sem revista no pedido (ex.: paga a do cônjuge) */
  | { tipo: 'cadastro'; origem: 'aluno' | 'professor'; id: string; nome: string }

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

function PagadorPicker({ valor, onChange, pessoas, todos, externos, cadastro, turmaNome }: {
  valor: EscolhaPagador
  /** Todas as linhas do pedido (para mostrar o nome de quem já estava escolhido) */
  todos: ItemRevista[]
  onChange: (v: EscolhaPagador) => void
  pessoas: ItemRevista[]
  externos: PagadorExterno[]
  /** Cadastrados na EBD que não têm revista no pedido */
  cadastro: PessoaCadastro[]
  turmaNome: Map<string, string>
}) {
  const [busca, setBusca] = useState('')
  const [aberto, setAberto] = useState(false)

  const rotulo =
    valor.tipo === 'propria' ? 'A própria pessoa'
    : valor.tipo === 'item' ? nomeExibicao(todos.find(p => p.id === valor.id) ?? { nome: null, origem: 'avulso', quantidade: 1, cargo: null })
    : valor.tipo === 'cadastro' ? valor.nome
    : valor.nome

  const termo = semAcento(busca.trim())
  const filtra = (nome: string) => !termo || semAcento(nome).includes(termo)
  const listaPessoas = pessoas.filter(p => filtra(nomeExibicao(p))).slice(0, 30)
  // Vinculados ao cadastro aparecem na seção "Cadastrados na EBD"
  const listaExternos = externos.filter(e => !e.aluno_id && !e.professor_id && filtra(nomeComCargo(e))).slice(0, 30)
  const listaCadastro = termo ? cadastro.filter(c => filtra(nomeComCargo(c))).slice(0, 30) : []
  const existeIgual = [...pessoas.map(p => nomeDoItem(p)), ...externos.map(e => e.nome), ...cadastro.map(c => c.nome)].some(n => semAcento(n) === termo)

  const escolher = (v: EscolhaPagador) => { onChange(v); setAberto(false); setBusca('') }

  if (valor.tipo === 'externo') {
    return (
      <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
        <div className="flex items-center gap-2">
          <UserRound className="h-4 w-4 text-sky-600" />
          <p className="text-xs font-medium flex-1">{valor.id ? 'Pagador fora da EBD' : 'Novo pagador fora da EBD'}</p>
          <button type="button" title="Trocar quem paga" onClick={() => onChange({ tipo: 'propria' })}
            className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <Input value={valor.nome} placeholder="Nome" onChange={e => onChange({ ...valor, nome: e.target.value })} />
        <Input value={valor.telefone} placeholder="Telefone (WhatsApp)" onChange={e => onChange({ ...valor, telefone: e.target.value })} />
        <Select value={valor.cargo || SEM_CARGO} onValueChange={v => onChange({ ...valor, cargo: v === SEM_CARGO ? '' : v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={SEM_CARGO}>Sem cargo</SelectItem>
            {CARGOS.map(c => <SelectItem key={c.label} value={c.label}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <p className="text-[11px] text-muted-foreground">
          Só para a cobrança: não entra na lista da EBD, na chamada nem nas revistas. O cargo ajuda a diferenciar quem tem o mesmo nome.
        </p>
      </div>
    )
  }

  return (
    <div className="relative">
      <Input
        value={aberto ? busca : rotulo}
        placeholder="Digite o nome de quem paga"
        onFocus={() => { setAberto(true); setBusca('') }}
        onBlur={() => setTimeout(() => setAberto(false), 150)}
        onChange={e => { setBusca(e.target.value); setAberto(true) }}
      />
      {aberto && (
        <div className="mt-1 w-full max-h-60 overflow-y-auto rounded-md border bg-popover shadow-md py-1 text-sm">
          <OpcaoPagador ativo={valor.tipo === 'propria'} onSelect={() => escolher({ tipo: 'propria' })}>
            A própria pessoa
          </OpcaoPagador>
          {listaPessoas.length > 0 && <p className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Na lista de revistas</p>}
          {listaPessoas.map(p => (
            <OpcaoPagador key={p.id} ativo={valor.tipo === 'item' && todos.find(t => t.id === valor.id)?.pessoa === p.pessoa} onSelect={() => escolher({ tipo: 'item', id: p.id })}>
              {nomeExibicao(p)}
              {p.turma_id && turmaNome.get(p.turma_id) && <span className="text-xs text-muted-foreground"> · {turmaNome.get(p.turma_id)}</span>}
            </OpcaoPagador>
          ))}
          {listaCadastro.length > 0 && <p className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Cadastrados na EBD, sem revista</p>}
          {listaCadastro.map(c => (
            <OpcaoPagador key={c.pessoa} ativo={valor.tipo === 'cadastro' && valor.id === c.id}
              onSelect={() => escolher({ tipo: 'cadastro', origem: c.origem, id: c.id, nome: nomeComCargo(c) })}>
              {nomeComCargo(c)}
              <span className="text-xs text-muted-foreground"> · {c.origem === 'professor' ? 'professor' : 'aluno'}{c.telefone ? ` · ${c.telefone}` : ''}</span>
            </OpcaoPagador>
          ))}
          {listaExternos.length > 0 && <p className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-wide text-muted-foreground">Fora da EBD</p>}
          {listaExternos.map(e => (
            <OpcaoPagador key={e.id} onSelect={() => escolher({ tipo: 'externo', id: e.id, nome: e.nome, telefone: e.telefone ?? '', cargo: e.cargo ?? '' })}>
              {nomeComCargo(e)}
              {e.telefone && <span className="text-xs text-muted-foreground"> · {e.telefone}</span>}
            </OpcaoPagador>
          ))}
          {busca.trim() && (
            <OpcaoPagador onSelect={() => escolher({ tipo: 'externo', id: null, nome: busca.trim(), telefone: '', cargo: '' })}>
              <span className="inline-flex items-center gap-1.5 text-primary">
                <Plus className="h-3.5 w-3.5" />
                {existeIgual ? <>Cadastrar outra pessoa chamada &quot;{busca.trim()}&quot;</> : <>Cadastrar &quot;{busca.trim()}&quot; (fora da EBD)</>}
              </span>
            </OpcaoPagador>
          )}
          {!busca.trim() && (
            <OpcaoPagador onSelect={() => escolher({ tipo: 'externo', id: null, nome: '', telefone: '', cargo: '' })}>
              <span className="inline-flex items-center gap-1.5 text-primary">
                <Plus className="h-3.5 w-3.5" />Cadastrar pagador fora da EBD
              </span>
            </OpcaoPagador>
          )}
        </div>
      )}
    </div>
  )
}

function OpcaoPagador({ ativo, onSelect, children }: { ativo?: boolean; onSelect: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      // onMouseDown evita que o blur do campo feche a lista antes do clique
      onMouseDown={e => { e.preventDefault(); onSelect() }}
      className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-accent"
    >
      <span className="w-4 flex-shrink-0">{ativo && <Check className="h-3.5 w-3.5" />}</span>
      <span className="flex-1 min-w-0 truncate">{children}</span>
    </button>
  )
}

// ─── Adicionar / editar revista ──────────────────────────────────────────────
export function ItemDialog({ open, onClose, pedidoId, item, turmaInicial, dados, onSalvo }: {
  open: boolean
  onClose: () => void
  pedidoId: string
  item: ItemRevista | null
  turmaInicial: string | null
  dados: DadosRevistas
  onSalvo: () => void
}) {
  const [origem, setOrigem] = useState<OrigemItem>('avulso')
  const [alunoId, setAlunoId] = useState('')
  const [professorId, setProfessorId] = useState('')
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [cargo, setCargo] = useState('')
  const [turma, setTurma] = useState(SEM_TURMA)
  const [tipo, setTipo] = useState<TipoRevista>('aluno')
  const [quantidade, setQuantidade] = useState('1')
  // Nova pessoa avulsa: quantas de cada tipo (ex.: 1 de professor + 2 de aluno)
  const [qtd, setQtd] = useState<Record<TipoRevista, string>>({ professor: '0', aluno: '1', livro_apoio: '0' })
  const [livro, setLivro] = useState(false)
  const [pagador, setPagador] = useState<EscolhaPagador>({ tipo: 'propria' })
  const [salvando, setSalvando] = useState(false)
  // Telefone que vem do cadastro (quando não há um telefone só do pedido)
  const telefoneCadastro = item && !item.telefone_pedido && item.origem === origem ? item.telefone : null

  useEffect(() => {
    if (!open) return
    setOrigem(item?.origem ?? 'avulso')
    setAlunoId(item?.aluno_id ?? '')
    setProfessorId(item?.professor_id ?? '')
    // Nome/telefone do cadastro não são gravados no item — só os avulsos
    setNome(item && (item.origem === 'avulso' || item.origem === 'reserva') ? item.nome ?? '' : '')
    // Avulso: telefone dele. Aluno/professor: só o telefone extra para a cobrança (o do cadastro não muda)
    setTelefone(item?.origem === 'avulso' ? item.telefone ?? '' : item?.telefone_pedido ?? '')
    setCargo(item?.origem === 'avulso' ? item.cargo ?? '' : '')
    setTurma(item ? item.turma_id ?? SEM_TURMA : turmaInicial ?? SEM_TURMA)
    setTipo(item?.tipo ?? 'aluno')
    setQuantidade(String(item?.quantidade ?? 1))
    setQtd({ professor: '0', aluno: '1', livro_apoio: '0' })
    setLivro(item?.livro_apoio ?? false)
    const ext0 = item?.pagador_externo_id ? dados.pagadoresExternos.find(p => p.id === item.pagador_externo_id) : null
    // Avulso com pagador "fora da EBD" de mesmo nome e cargo é a própria pessoa
    const ehEle = !!ext0 && item?.origem === 'avulso' && !ext0.aluno_id && !ext0.professor_id &&
      ext0.nome.trim().toLowerCase() === (item.nome ?? '').trim().toLowerCase() && (ext0.cargo ?? null) === (item.cargo ?? null)
    const ext = ehEle ? null : ext0
    if (ehEle && !item?.telefone && ext0?.telefone) setTelefone(ext0.telefone)
    setPagador(
      ext && (ext.aluno_id || ext.professor_id)
        ? { tipo: 'cadastro', origem: ext.professor_id ? 'professor' : 'aluno', id: (ext.professor_id ?? ext.aluno_id)!, nome: nomeComCargo(ext) }
        : ext ? { tipo: 'externo', id: ext.id, nome: ext.nome, telefone: ext.telefone ?? '', cargo: ext.cargo ?? '' }
        : item?.pagador_id ? { tipo: 'item', id: item.pagador_id }
        : { tipo: 'propria' },
    )
  }, [open, item, turmaInicial, dados.pagadoresExternos])

  // Ao escolher alguém do cadastro, sugere a turma e o tipo
  function escolherAluno(id: string) {
    setAlunoId(id)
    const a = dados.cadastro.alunos.find(x => x.id === id)
    if (a?.turma_id && !item) setTurma(a.turma_id)
  }
  function mudarOrigem(o: OrigemItem) {
    setOrigem(o)
    if (o === 'professor') setTipo('professor')
    else if (tipo === 'professor') setTipo('aluno')
  }

  const pagadores = dados.itens.filter((i, idx, todos) =>
    i.pessoa !== item?.pessoa && i.origem !== 'reserva' && !i.pagador_id && !i.pagador_externo_id &&
    todos.findIndex(o => o.pessoa === i.pessoa) === idx)

  // Quem está no cadastro da EBD mas não tem revista neste pedido
  const pessoasNoPedido = new Set(dados.itens.map(i => i.pessoa))
  const semRevista = dados.cadastro.pessoas.filter(c => !pessoasNoPedido.has(c.pessoa) && c.pessoa !== item?.pessoa)

  const multi = !item && origem === 'avulso'
  const qtdNum = (t: TipoRevista) => Math.max(0, Math.trunc(Number(qtd[t]) || 0))
  const totalMulti = TIPOS_REVISTA.reduce((s, t) => s + qtdNum(t.id), 0)

  async function salvar() {
    setSalvando(true)
    // Nova pessoa avulsa com vários tipos: uma linha por tipo (a cobrança junta tudo)
    const tipos = multi ? TIPOS_REVISTA.map(t => t.id).filter(t => qtdNum(t) > 0) : [tipo]
    let res: Awaited<ReturnType<typeof salvarItem>> = { success: false, error: 'Informe a quantidade.' }
    for (const t of tipos) {
      res = await salvarLinha(t, multi ? qtdNum(t) : Number(quantidade))
      if (!res.success) break
    }
    setSalvando(false)
    if (!res.success) { toast(res.error, 'error'); return }
    toast(item ? 'Revista atualizada.' : multi && totalMulti > 1 ? `${totalMulti} revistas adicionadas.` : 'Revista adicionada.', 'success')
    onSalvo()
    onClose()
  }

  function salvarLinha(tipo: TipoRevista, quantidade: number) {
    return salvarItem(pedidoId, {
      id: item?.id,
      origem,
      aluno_id: origem === 'aluno' ? alunoId : null,
      professor_id: origem === 'professor' ? professorId : null,
      nome: origem === 'avulso' || origem === 'reserva' ? nome : null,
      telefone: origem === 'reserva' ? null : telefone,
      cargo: origem === 'avulso' ? cargo || null : null,
      turma_id: turma === SEM_TURMA ? null : turma,
      tipo,
      quantidade: origem === 'reserva' || origem === 'avulso' ? quantidade : 1,
      livro_apoio: tipo !== 'livro_apoio' && livro,
      pagador_id: origem !== 'reserva' && pagador.tipo === 'item' ? pagador.id : null,
      pagador_externo: origem !== 'reserva' && pagador.tipo === 'externo'
        ? { id: pagador.id, nome: pagador.nome, telefone: pagador.telefone, cargo: pagador.cargo || null }
        : null,
      pagador_cadastro: origem !== 'reserva' && pagador.tipo === 'cadastro' ? { origem: pagador.origem, id: pagador.id } : null,
    })
  }

  const invalido = (origem !== 'reserva' && pagador.tipo === 'externo' && !pagador.nome.trim()) || (origem === 'aluno' && !alunoId) || (origem === 'professor' && !professorId) || (origem === 'avulso' && !nome.trim())

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{item ? 'Editar revista' : 'Adicionar revista'}</DialogTitle>
          <DialogDescription>As alterações valem só para este pedido.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Para quem</Label>
            <Select value={origem} onValueChange={v => mudarOrigem(v as OrigemItem)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(ORIGEM_LABEL) as OrigemItem[]).map(o => <SelectItem key={o} value={o}>{ORIGEM_LABEL[o]}</SelectItem>)}
              </SelectContent>
            </Select>
            {origem === 'avulso' && <p className="text-xs text-muted-foreground">Quem não frequenta a EBD mas quer a revista. Não aparece na chamada.</p>}
            {origem === 'reserva' && <p className="text-xs text-muted-foreground">Revistas a mais para alunos novos. Não entram na cobrança.</p>}
          </div>

          {origem === 'aluno' && (
            <div className="space-y-1.5">
              <Label>Aluno</Label>
              <Select value={alunoId} onValueChange={escolherAluno}>
                <SelectTrigger><SelectValue placeholder="Escolha o aluno" /></SelectTrigger>
                <SelectContent>
                  {dados.cadastro.alunos.map(a => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          {origem === 'professor' && (
            <div className="space-y-1.5">
              <Label>Professor</Label>
              <Select value={professorId} onValueChange={setProfessorId}>
                <SelectTrigger><SelectValue placeholder="Escolha o professor" /></SelectTrigger>
                <SelectContent>
                  {dados.cadastro.professores.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          {(origem === 'avulso' || origem === 'reserva') && (
            <div className="space-y-1.5">
              <Label>{origem === 'reserva' ? 'Descrição (opcional)' : 'Nome'}</Label>
              <Input value={nome} onChange={e => setNome(e.target.value)} placeholder={origem === 'reserva' ? 'Ex.: Reserva' : 'Nome da pessoa'} />
            </div>
          )}
          {origem === 'avulso' && (
            <div className="space-y-1.5">
              <Label>Telefone (WhatsApp)</Label>
              <Input value={telefone} onChange={e => setTelefone(e.target.value)} placeholder="(11) 99999-9999" />
            </div>
          )}
          {origem === 'avulso' && (
            <div className="space-y-1.5">
              <Label>Cargo eclesiástico</Label>
              <Select value={cargo || SEM_CARGO} onValueChange={v => setCargo(v === SEM_CARGO ? '' : v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_CARGO}>Sem cargo</SelectItem>
                  {CARGOS.map(c => <SelectItem key={c.label} value={c.label}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          {(origem === 'aluno' || origem === 'professor') && (
            <div className="space-y-1.5">
              <Label>Telefone para a cobrança (opcional)</Label>
              <Input
                value={telefone}
                onChange={e => setTelefone(e.target.value)}
                placeholder={telefoneCadastro ? `Do cadastro: ${telefoneCadastro}` : 'Sem telefone no cadastro'}
              />
              <p className="text-xs text-muted-foreground">
                Usado só no WhatsApp da cobrança deste pedido. O cadastro do {origem === 'aluno' ? 'aluno' : 'professor'} não muda.
              </p>
            </div>
          )}

          <div className={cn('grid gap-3', multi ? 'grid-cols-1' : 'grid-cols-2')}>
            <div className="space-y-1.5">
              <Label>Turma da revista</Label>
              <Select value={turma} onValueChange={setTurma}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_TURMA}>Sem turma</SelectItem>
                  {dados.turmas.map(t => <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {!multi && <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select value={tipo} onValueChange={v => setTipo(v as TipoRevista)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TIPOS_REVISTA.map(t => <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>}
          </div>

          {multi && (
            <div className="space-y-1.5">
              <Label>Quantas revistas</Label>
              <div className="grid grid-cols-3 gap-2">
                {TIPOS_REVISTA.map(t => (
                  <div key={t.id} className="space-y-1">
                    <p className="text-xs text-muted-foreground">{t.id === 'livro_apoio' ? 'Só livro de apoio' : t.label}</p>
                    <Input type="number" min={0} value={qtd[t.id]} onChange={e => setQtd(q => ({ ...q, [t.id]: e.target.value }))} />
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Ex.: 1 de professor e 2 de aluno. A cobrança soma todas.</p>
            </div>
          )}

          {(multi ? qtdNum('professor') + qtdNum('aluno') > 0 : tipo !== 'livro_apoio') && (
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox checked={livro} onCheckedChange={v => setLivro(v === true)} />
              Leva também o livro de apoio
            </label>
          )}

          {(origem === 'reserva' || origem === 'avulso') && !multi && (
            <div className="space-y-1.5">
              <Label>Quantidade</Label>
              <Input type="number" min={1} value={quantidade} onChange={e => setQuantidade(e.target.value)} className="w-28" />
              {origem === 'avulso' && Number(quantidade) > 1 && (
                <p className="text-xs text-muted-foreground">
                  {quantidade} revistas iguais para a mesma pessoa{livro && tipo !== 'livro_apoio' ? `, cada uma com livro de apoio` : ''}. A cobrança soma todas.
                </p>
              )}
            </div>
          )}
          {origem !== 'reserva' && (
            <div className="space-y-1.5">
              <Label>Quem paga</Label>
              <PagadorPicker
                valor={pagador}
                onChange={setPagador}
                pessoas={pagadores}
                todos={dados.itens}
                externos={dados.pagadoresExternos}
                cadastro={semRevista}
                turmaNome={new Map(dados.turmas.map(t => [t.id, t.nome]))}
              />
              {pagador.tipo !== 'externo' && (
                <p className="text-xs text-muted-foreground">
                  Digite o nome. Dá para escolher alguém da EBD que não pega revista (ex.: o marido que paga a da esposa) ou cadastrar quem não está na EBD, só para a cobrança.
                </p>
              )}
            </div>
          )}
        </div>
        <Rodape salvando={salvando} onCancelar={onClose} onSalvar={salvar} desabilitado={invalido || (multi ? totalMulti < 1 : !(Number(quantidade) >= 1))} />
      </DialogContent>
    </Dialog>
  )
}

// ─── Categorias de revista ───────────────────────────────────────────────────
interface CategoriaEdit { chave: string; id?: string; nome: string; faixa_idade: string }

export function CategoriasDialog({ open, onClose, dados, onSalvo }: {
  open: boolean; onClose: () => void; dados: DadosRevistas; onSalvo: () => void
}) {
  const [cats, setCats] = useState<CategoriaEdit[]>([])
  const [mapa, setMapa] = useState<Record<string, string | null>>({})
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!open) return
    setCats(dados.categorias.map(c => ({ chave: c.id, id: c.id, nome: c.nome, faixa_idade: c.faixa_idade ?? '' })))
    setMapa(Object.fromEntries(dados.turmas.map(t => [t.id, t.revista_categoria_id])))
  }, [open, dados])

  const nova = (nome = '', faixa = ''): CategoriaEdit => ({ chave: `novo-${Math.random().toString(36).slice(2)}`, nome, faixa_idade: faixa })
  const mover = (i: number, d: number) => setCats(cs => {
    const n = [...cs]; const j = i + d
    if (j < 0 || j >= n.length) return cs
    ;[n[i], n[j]] = [n[j], n[i]]
    return n
  })
  const remover = (chave: string) => {
    setCats(cs => cs.filter(c => c.chave !== chave))
    setMapa(m => Object.fromEntries(Object.entries(m).map(([t, c]) => [t, c === chave ? null : c])))
  }

  async function salvar() {
    setSalvando(true)
    const res = await salvarCategorias({
      categorias: cats.map(c => ({ id: c.id, chave: c.chave, nome: c.nome, faixa_idade: c.faixa_idade })),
      turmas: mapa,
    })
    setSalvando(false)
    if (!res.success) { toast(res.error, 'error'); return }
    toast('Categorias salvas.', 'success')
    onSalvo()
    onClose()
  }

  const validas = cats.filter(c => c.nome.trim())

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Categorias de revista</DialogTitle>
          <DialogDescription>
            As linhas do resumo do pedido (Adultos, Jovens, Juniores...) e em qual delas cada turma entra.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <p className="text-sm font-semibold">Categorias</p>
          {cats.length === 0 && (
            <div className="rounded-lg border border-dashed p-4 text-center space-y-2">
              <p className="text-sm text-muted-foreground">Nenhuma categoria ainda.</p>
              <Button size="sm" variant="outline" onClick={() => setCats(CATEGORIAS_SUGERIDAS.map(c => nova(c.nome, c.faixa_idade ?? '')))}>
                Usar as categorias da CPAD
              </Button>
            </div>
          )}
          {cats.map((c, i) => (
            <div key={c.chave} className="flex items-center gap-2">
              <Input value={c.nome} placeholder="Nome (ex.: Adultos)" className="flex-1"
                onChange={e => setCats(cs => cs.map(x => x.chave === c.chave ? { ...x, nome: e.target.value } : x))} />
              <Input value={c.faixa_idade} placeholder="Idade" className="w-20"
                onChange={e => setCats(cs => cs.map(x => x.chave === c.chave ? { ...x, faixa_idade: e.target.value } : x))} />
              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => mover(i, -1)} disabled={i === 0}><ArrowUp className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => mover(i, 1)} disabled={i === cats.length - 1}><ArrowDown className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => remover(c.chave)}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          <Button size="sm" variant="ghost" onClick={() => setCats(cs => [...cs, nova()])}><Plus className="h-4 w-4 mr-1" />Adicionar categoria</Button>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-semibold">Turmas</p>
          {dados.turmas.map(t => (
            <div key={t.id} className="flex items-center gap-3">
              <span className={`h-3 w-3 rounded-full flex-shrink-0 ${t.cor ?? 'bg-primary'}`} />
              <span className="flex-1 text-sm truncate">{t.nome}</span>
              <Select value={mapa[t.id] ?? SEM_TURMA} onValueChange={v => setMapa(m => ({ ...m, [t.id]: v === SEM_TURMA ? null : v }))}>
                <SelectTrigger className="w-48 h-8"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_TURMA}>Sem categoria</SelectItem>
                  {validas.map(c => <SelectItem key={c.chave} value={c.chave}>{c.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>

        <Rodape salvando={salvando} onCancelar={onClose} onSalvar={salvar} />
      </DialogContent>
    </Dialog>
  )
}

// ─── Mensagem de cobrança (modelo) ───────────────────────────────────────────
export function MensagemCobrancaDialog({ open, onClose, config, somenteLeitura, onSalvo }: {
  open: boolean; onClose: () => void; config: ConfigRevista; somenteLeitura: boolean; onSalvo: () => void
}) {
  const [msg, setMsg] = useState('')
  const [pix, setPix] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (open) { setMsg(config.mensagem_cobranca); setPix(config.chave_pix ?? '') }
  }, [open, config])

  async function salvar() {
    setSalvando(true)
    const res = await salvarConfigRevista({ mensagem_cobranca: msg, chave_pix: pix })
    setSalvando(false)
    if (!res.success) { toast(res.error, 'error'); return }
    toast('Mensagem salva.', 'success')
    onSalvo()
    onClose()
  }

  const exemplo = montarMensagemCobranca(msg, {
    nome: 'João da Silva',
    itens: [{ descricao: 'João da Silva — Professor', valor: 15 }, { descricao: 'Maria da Silva — Aluno', valor: 12 }],
    total: 27, ano: 2027, trimestre: 1, chavePix: pix,
  })

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Mensagem de cobrança</DialogTitle>
          <DialogDescription>Usada no botão de WhatsApp da aba Pagamentos. Você ainda pode editar antes de cada envio.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Textarea rows={9} value={msg} disabled={somenteLeitura} onChange={e => setMsg(e.target.value)} />
          {!somenteLeitura && (
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Clique para inserir no texto</Label>
              <div className="flex flex-wrap gap-1.5">
                {VARIAVEIS_COBRANCA.map(v => (
                  <button key={v.chave} type="button" title={v.descricao}
                    onClick={() => setMsg(m => `${m}${m.endsWith(' ') || m.endsWith('\n') || !m ? '' : ' '}${v.chave}`)}
                    className="rounded-md border px-2 py-0.5 text-[11px] font-mono hover:bg-muted">
                    {v.chave}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">Use *texto* para negrito no WhatsApp.</p>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Chave PIX (opcional)</Label>
            <Input value={pix} disabled={somenteLeitura} onChange={e => setPix(e.target.value)} placeholder="E-mail, telefone, CPF ou chave aleatória" />
          </div>
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-[11px] font-semibold text-muted-foreground mb-1">Pré-visualização</p>
            <p className="text-xs whitespace-pre-wrap">{exemplo}</p>
          </div>
        </div>
        <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
          {!somenteLeitura && (
            <Button variant="ghost" size="sm" className="sm:mr-auto" onClick={() => setMsg(MENSAGEM_COBRANCA_PADRAO)}>Restaurar padrão</Button>
          )}
          <Button variant="outline" onClick={onClose} disabled={salvando}>{somenteLeitura ? 'Fechar' : 'Cancelar'}</Button>
          {!somenteLeitura && (
            <Button onClick={salvar} disabled={salvando}>
              {salvando ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Salvando...</> : 'Salvar'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Enviar cobrança ─────────────────────────────────────────────────────────
export function CobrarDialog({ open, onClose, nome, telefone, mensagem }: {
  open: boolean; onClose: () => void; nome: string; telefone: string | null; mensagem: string
}) {
  const [texto, setTexto] = useState('')
  const tel = telefoneWhatsApp(telefone)

  useEffect(() => { if (open) setTexto(mensagem) }, [open, mensagem])

  function abrir() {
    if (!tel || !texto.trim()) return
    window.open(linkWhatsApp(tel, texto.trim()), '_blank', 'noopener,noreferrer')
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><MessageCircle className="h-5 w-5 text-green-600" />Cobrar pelo WhatsApp</DialogTitle>
          <DialogDescription>{nome} · {tel ? `+${tel}` : 'sem telefone'}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label>Mensagem (pode editar antes de enviar)</Label>
          <Textarea rows={10} value={texto} onChange={e => setTexto(e.target.value)} />
          <p className="text-xs text-muted-foreground">O WhatsApp abre com o texto pronto: confira e toque em enviar por lá.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={abrir} disabled={!tel || !texto.trim()} className="bg-green-600 hover:bg-green-700 text-white">
            <Send className="h-4 w-4 mr-2" />Abrir no WhatsApp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Trocar quem paga por um grupo inteiro (aba Pagamentos) ──────────────────
export function TrocarPagadorDialog({ open, onClose, pedidoId, nomeAtual, itens, dados, onSalvo }: {
  open: boolean
  onClose: () => void
  pedidoId: string
  /** Quem paga hoje (para o título) */
  nomeAtual: string
  /** Revistas do grupo */
  itens: ItemRevista[]
  dados: DadosRevistas
  onSalvo: () => void
}) {
  const [pagador, setPagador] = useState<EscolhaPagador>({ tipo: 'propria' })
  const [salvando, setSalvando] = useState(false)
  useEffect(() => { if (open) setPagador({ tipo: 'propria' }) }, [open])

  const doGrupo = new Set(itens.map(i => i.id))
  // Quem paga a própria revista, ou alguém do próprio grupo (ex.: a filha passa a pagar tudo)
  const pessoas = dados.itens.filter((i, idx, todos) =>
    i.origem !== 'reserva' && (doGrupo.has(i.id) || (!i.pagador_id && !i.pagador_externo_id)) &&
    todos.findIndex(o => o.pessoa === i.pessoa) === idx)
  const pessoasNoPedido = new Set(dados.itens.map(i => i.pessoa))
  const semRevista = dados.cadastro.pessoas.filter(c => !pessoasNoPedido.has(c.pessoa))

  async function salvar() {
    setSalvando(true)
    const res = await trocarPagadorGrupo(pedidoId, itens.map(i => i.id), {
      pagador_id: pagador.tipo === 'item' ? pagador.id : null,
      pagador_externo: pagador.tipo === 'externo'
        ? { id: pagador.id, nome: pagador.nome, telefone: pagador.telefone, cargo: pagador.cargo || null }
        : null,
      pagador_cadastro: pagador.tipo === 'cadastro' ? { origem: pagador.origem, id: pagador.id } : null,
    })
    setSalvando(false)
    if (!res.success) { toast(res.error, 'error'); return }
    toast('Quem paga foi trocado em todas as revistas do grupo.', 'success')
    onSalvo()
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Trocar quem paga</DialogTitle>
          <DialogDescription>
            As {itens.length} revistas pagas por <strong>{nomeAtual}</strong> passam a ser pagas por quem você escolher.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>Novo pagador</Label>
          <PagadorPicker
            valor={pagador}
            onChange={setPagador}
            pessoas={pessoas}
            todos={dados.itens}
            externos={dados.pagadoresExternos}
            cadastro={semRevista}
            turmaNome={new Map(dados.turmas.map(t => [t.id, t.nome]))}
          />
          {pagador.tipo === 'propria' && (
            <p className="text-xs text-muted-foreground">&quot;A própria pessoa&quot;: cada um passa a pagar a sua revista.</p>
          )}
          <ul className="mt-3 text-xs text-muted-foreground space-y-0.5">
            {itens.map(i => <li key={i.id}>• {nomeExibicao(i)}</li>)}
          </ul>
        </div>
        <Rodape salvando={salvando} onCancelar={onClose} onSalvar={salvar}
          desabilitado={pagador.tipo === 'externo' && !pagador.nome.trim()} />
      </DialogContent>
    </Dialog>
  )
}
