"use client"

import { useMemo, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { ArrowLeftRight, CheckCheck, Loader2, MessageCircle, Pencil, Phone, PhoneOff, Search, Undo2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  TIPOS_REVISTA, moeda, montarMensagemCobranca, nomeComCargo, nomeDoItem, nomeExibicao, precoDoItem, temLivroExtra,
  type ConfigRevista, type ItemRevista, type PagadorExterno, type Pedido, type TurmaRevista,
} from '@/lib/revistas'
import { telefoneWhatsApp } from '@/lib/lembrete-whatsapp'
import { CobrarDialog } from './_Dialogos'

export interface Pagador {
  /** chave da pessoa (da lista ou do cadastro) (fora da EBD: nome + cargo, igual à pessoa avulsa) */
  id: string
  nome: string
  telefone: string | null
  externo: boolean
  cargo?: string | null
  /** Onde gravar o telefone para a cobrança */
  alvo: { externoId: string } | { itemId: string }
}

export interface GrupoPagamento {
  pagador: Pagador
  itens: ItemRevista[]
  total: number
  pago: number
  aberto: number
}

/** Junta as revistas por quem paga (seguindo a cadeia "pago por"). Reservas ficam de fora. */
export function agruparPorPagador(itens: ItemRevista[], pedido: Pedido, externos: PagadorExterno[]): GrupoPagamento[] {
  const porId = new Map(itens.map(i => [i.id, i]))
  const externoPorId = new Map(externos.map(e => [e.id, e]))
  const raiz = (item: ItemRevista) => {
    let atual = item
    for (let n = 0; n < 10 && atual.pagador_id; n++) {
      const prox = porId.get(atual.pagador_id)
      if (!prox || prox.id === item.id) break
      atual = prox
    }
    return atual
  }
  const grupos = new Map<string, GrupoPagamento>()
  for (const item of itens) {
    if (item.origem === 'reserva') continue
    const r = raiz(item)
    const ext = r.pagador_externo_id ? externoPorId.get(r.pagador_externo_id) : null
    const p: Pagador = ext
      // Vinculado ao cadastro usa a chave da pessoa: junta com as revistas dela, se tiver
      ? { id: ext.pessoa, nome: ext.nome, telefone: ext.telefone, externo: !ext.aluno_id && !ext.professor_id, cargo: ext.cargo, alvo: { externoId: ext.id } }
      : { id: r.pessoa, nome: nomeDoItem(r), telefone: r.telefone, externo: false, cargo: r.cargo, alvo: { itemId: r.id } }
    const g = grupos.get(p.id) ?? { pagador: p, itens: [], total: 0, pago: 0, aberto: 0 }
    const valor = precoDoItem(item, pedido.precos)
    g.itens.push(item)
    if (!g.pagador.telefone && !ext && r.telefone) g.pagador.telefone = r.telefone
    g.total += valor
    if (item.pago) g.pago += valor
    else g.aberto += valor
    grupos.set(p.id, g)
  }
  // O próprio pagador primeiro na lista de itens do grupo
  grupos.forEach(g => g.itens.sort((a, b) => (a.pessoa === g.pagador.id ? -1 : b.pessoa === g.pagador.id ? 1 : 0)))
  return Array.from(grupos.values())
}

export function Pagamentos({ itens, pedido, turmas, config, externos, podeEditar, onAtualizar, onMarcarGrupo, onTelefone, onTrocarPagador }: {
  itens: ItemRevista[]
  externos: PagadorExterno[]
  pedido: Pedido
  turmas: TurmaRevista[]
  config: ConfigRevista
  podeEditar: boolean
  onAtualizar: (item: ItemRevista, patch: { pago: boolean }) => void
  onMarcarGrupo: (ids: string[], pago: boolean) => void
  onTelefone: (alvo: Pagador['alvo'], telefone: string) => Promise<boolean>
  onTrocarPagador: (nomeAtual: string, itens: ItemRevista[]) => void
}) {
  const [filtro, setFiltro] = useState<'aberto' | 'pago' | 'todos'>('aberto')
  const [busca, setBusca] = useState('')
  const [cobranca, setCobranca] = useState<GrupoPagamento | null>(null)
  const [editandoTel, setEditandoTel] = useState<{ id: string; valor: string } | null>(null)
  const [salvandoTel, setSalvandoTel] = useState(false)

  async function salvarTelefone(g: GrupoPagamento) {
    if (!editandoTel) return
    setSalvandoTel(true)
    const ok = await onTelefone(g.pagador.alvo, editandoTel.valor)
    setSalvandoTel(false)
    if (ok) setEditandoTel(null)
  }

  const turmaNome = new Map(turmas.map(t => [t.id, t.nome]))
  const grupos = useMemo(() => agruparPorPagador(itens, pedido, externos), [itens, pedido, externos])
  const termo = busca.trim().toLowerCase()

  const visiveis = grupos
    .filter(g => filtro === 'todos' || (filtro === 'aberto' ? g.aberto > 0 : g.aberto === 0))
    .filter(g => !termo || nomeComCargo({ nome: g.pagador.nome, cargo: g.pagador.cargo ?? null }).toLowerCase().includes(termo) || g.itens.some(i => nomeExibicao(i).toLowerCase().includes(termo)))
    .sort((a, b) => (b.aberto > 0 ? 1 : 0) - (a.aberto > 0 ? 1 : 0) || a.pagador.nome.localeCompare(b.pagador.nome))

  const contagem = {
    aberto: grupos.filter(g => g.aberto > 0).length,
    pago: grupos.filter(g => g.aberto === 0).length,
    todos: grupos.length,
  }

  const tipoLabel = (i: ItemRevista) => {
    if (i.tipo === 'livro_apoio') return 'Livro de apoio'
    const base = TIPOS_REVISTA.find(t => t.id === i.tipo)?.label ?? i.tipo
    return temLivroExtra(i) ? `${base} + livro de apoio` : base
  }

  const mensagem = (g: GrupoPagamento) => {
    const abertos = g.itens.filter(i => !i.pago)
    return montarMensagemCobranca(config.mensagem_cobranca, {
      nome: g.pagador.nome,
      itens: abertos.flatMap(i => {
        const turma = i.turma_id ? turmaNome.get(i.turma_id) : null
        const nome = `${i.quantidade > 1 ? `${i.quantidade}× ` : ''}${nomeExibicao(i)}${turma ? ` (${turma})` : ''}`
        const revista = { descricao: `${nome} — ${i.tipo === 'livro_apoio' ? 'Livro de apoio' : TIPOS_REVISTA.find(t => t.id === i.tipo)?.label}`, valor: precoDoItem({ ...i, livro_apoio: false }, pedido.precos) }
        return temLivroExtra(i)
          ? [revista, { descricao: `${nome} — Livro de apoio`, valor: pedido.precos.livro_apoio * i.quantidade }]
          : [revista]
      }),
      total: g.aberto,
      ano: pedido.ano,
      trimestre: pedido.trimestre,
      chavePix: config.chave_pix,
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar pessoa" className="pl-9" />
        </div>
        <div className="flex rounded-lg border p-0.5 text-sm">
          {([['aberto', 'Em aberto'], ['pago', 'Pagos'], ['todos', 'Todos']] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setFiltro(id)}
              className={cn('px-3 py-1.5 rounded-md transition-colors', filtro === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
              {label} <span className="opacity-70">({contagem[id]})</span>
            </button>
          ))}
        </div>
      </div>

      {visiveis.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-10">
          {filtro === 'aberto' && !termo ? 'Ninguém com pagamento em aberto. 🙌' : 'Nada encontrado.'}
        </p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {visiveis.map(g => {
            const tel = telefoneWhatsApp(g.pagador.telefone)
            const quitado = g.aberto === 0
            return (
              <Card key={g.pagador.id} className={cn(quitado && 'opacity-80')}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold truncate">
                        {nomeComCargo({ nome: g.pagador.nome, cargo: g.pagador.cargo ?? null })}
                        {!g.pagador.externo && !g.itens.some(i => i.pessoa === g.pagador.id) && <span className="ml-1.5 text-[10px] font-normal rounded-full border px-1.5 py-0.5 text-muted-foreground align-middle">sem revista</span>}
                        {g.pagador.externo && <span className="ml-1.5 text-[10px] font-normal rounded-full border px-1.5 py-0.5 text-sky-600 align-middle">fora da EBD</span>}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {g.itens.length} revista{g.itens.length > 1 ? 's' : ''} · total {moeda(g.total)}
                      </p>
                      {editandoTel?.id === g.pagador.id ? (
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <Input
                            autoFocus
                            className="h-8 text-sm"
                            placeholder="Telefone (WhatsApp)"
                            value={editandoTel.valor}
                            onChange={e => setEditandoTel({ id: g.pagador.id, valor: e.target.value })}
                            onKeyDown={e => {
                              if (e.key === 'Enter') salvarTelefone(g)
                              if (e.key === 'Escape') setEditandoTel(null)
                            }}
                          />
                          <Button size="sm" className="h-8" disabled={salvandoTel} onClick={() => salvarTelefone(g)}>
                            {salvandoTel ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Salvar'}
                          </Button>
                          <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => setEditandoTel(null)}><X className="h-4 w-4" /></Button>
                        </div>
                      ) : g.pagador.telefone ? (
                        <p className="text-xs text-muted-foreground mt-0.5 inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" />{g.pagador.telefone}
                          {podeEditar && (
                            <button type="button" title="Alterar o telefone para a cobrança"
                              onClick={() => setEditandoTel({ id: g.pagador.id, valor: g.pagador.telefone ?? '' })}
                              className="p-0.5 rounded hover:text-foreground hover:bg-muted">
                              <Pencil className="h-3 w-3" />
                            </button>
                          )}
                        </p>
                      ) : null}
                    </div>
                    <div className="text-right">
                      {quitado ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-500/15 text-green-600 px-2 py-0.5 text-xs font-medium">
                          <CheckCheck className="h-3.5 w-3.5" />Pago
                        </span>
                      ) : (
                        <>
                          <p className="text-lg font-bold text-amber-600 dark:text-amber-400 leading-tight">{moeda(g.aberto)}</p>
                          <p className="text-[11px] text-muted-foreground">em aberto</p>
                        </>
                      )}
                    </div>
                  </div>

                  <ul className="space-y-1">
                    {g.itens.map(i => (
                      <li key={i.id} className="flex items-center gap-2 text-sm">
                        <Checkbox checked={i.pago} disabled={!podeEditar} onCheckedChange={v => onAtualizar(i, { pago: v === true })} aria-label="Pago" />
                        <span className={cn('flex-1 min-w-0 truncate', i.pago && 'line-through text-muted-foreground')}>
                          {i.quantidade > 1 && <span className="font-semibold text-primary">{i.quantidade}× </span>}{nomeExibicao(i)} <span className="text-xs text-muted-foreground">· {tipoLabel(i)}{i.turma_id && turmaNome.get(i.turma_id) ? ` · ${turmaNome.get(i.turma_id)}` : ''}</span>
                        </span>
                        <span className="text-xs tabular-nums text-muted-foreground">{moeda(precoDoItem(i, pedido.precos))}</span>
                      </li>
                    ))}
                  </ul>

                  {podeEditar && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {!quitado && (
                        tel ? (
                          <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white" onClick={() => setCobranca(g)}>
                            <MessageCircle className="h-4 w-4 mr-1.5" />Cobrar no WhatsApp
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" title="Telefone só para a cobrança: não altera o cadastro"
                            onClick={() => setEditandoTel({ id: g.pagador.id, valor: '' })}>
                            <PhoneOff className="h-4 w-4 mr-1.5" />Adicionar telefone
                          </Button>
                        )
                      )}
                      {quitado ? (
                        <Button size="sm" variant="ghost" onClick={() => onMarcarGrupo(g.itens.map(i => i.id), false)}>
                          <Undo2 className="h-4 w-4 mr-1.5" />Desfazer pagamento
                        </Button>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => onMarcarGrupo(g.itens.filter(i => !i.pago).map(i => i.id), true)}>
                          <CheckCheck className="h-4 w-4 mr-1.5" />Marcar tudo como pago
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" title="Colocar outra pessoa para pagar todas estas revistas"
                        onClick={() => onTrocarPagador(nomeComCargo({ nome: g.pagador.nome, cargo: g.pagador.cargo ?? null }), g.itens)}>
                        <ArrowLeftRight className="h-4 w-4 mr-1.5" />Trocar quem paga
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <CobrarDialog
        open={!!cobranca}
        onClose={() => setCobranca(null)}
        nome={cobranca ? nomeComCargo({ nome: cobranca.pagador.nome, cargo: cobranca.pagador.cargo ?? null }) : ''}
        telefone={cobranca?.pagador.telefone ?? null}
        mensagem={cobranca ? mensagem(cobranca) : ''}
      />
    </div>
  )
}
