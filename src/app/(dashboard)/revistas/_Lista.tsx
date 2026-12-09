"use client"

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AlertTriangle, Archive, ChevronDown, ChevronsDownUp, ChevronsUpDown, Edit, Plus, Trash2, UserPlus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TIPOS_REVISTA, nomeComCargo, nomeExibicao, temLivroExtra, type ItemRevista, type PagadorExterno, type TipoRevista, type TurmaRevista } from '@/lib/revistas'
import { SEM_TURMA, foraDaFaixa } from './_tipos'

const COR_TIPO: Record<TipoRevista, string> = {
  professor: 'text-primary',
  aluno: 'text-muted-foreground',
  livro_apoio: 'text-amber-600 dark:text-amber-400',
}

type Patch = Partial<Pick<ItemRevista, 'recebido' | 'pago' | 'tipo' | 'livro_apoio'>>

export function ListaRevistas({ itens, turmas, externos, podeEditar, filtrando, onAtualizar, onEditar, onNovo, onExcluir }: {
  itens: ItemRevista[]
  externos: PagadorExterno[]
  turmas: TurmaRevista[]
  podeEditar: boolean
  /** Com busca/filtro ativo, turmas sem resultado ficam ocultas */
  filtrando: boolean
  onAtualizar: (item: ItemRevista, patch: Patch) => void
  onEditar: (item: ItemRevista) => void
  onNovo: (turmaId: string | null) => void
  onExcluir: (item: ItemRevista) => void
}) {
  const [recolhidas, setRecolhidas] = useState<Set<string>>(new Set())
  const porId = new Map(itens.map(i => [i.id, i]))
  const externoPorId = new Map(externos.map(e => [e.id, e]))
  const turmaPorId = new Map(turmas.map(t => [t.id, t]))

  const grupos: { id: string; turma: TurmaRevista | null; itens: ItemRevista[] }[] = turmas
    .map(t => ({ id: t.id, turma: t, itens: itens.filter(i => i.turma_id === t.id) }))
    .filter(g => !filtrando || g.itens.length > 0)
  const semTurma = itens.filter(i => !i.turma_id || !turmaPorId.has(i.turma_id))
  if (semTurma.length) grupos.push({ id: SEM_TURMA, turma: null, itens: semTurma })

  if (filtrando && grupos.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-10">Nada encontrado.</p>
  }

  const alternar = (id: string) => setRecolhidas(prev => {
    const n = new Set(prev)
    if (n.has(id)) n.delete(id); else n.add(id)
    return n
  })
  const todasRecolhidas = grupos.every(g => recolhidas.has(g.id))

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button size="sm" variant="ghost" className="h-7 text-xs"
          onClick={() => setRecolhidas(todasRecolhidas ? new Set() : new Set(grupos.map(g => g.id)))}>
          {todasRecolhidas
            ? <><ChevronsUpDown className="h-3.5 w-3.5 mr-1" />Expandir turmas</>
            : <><ChevronsDownUp className="h-3.5 w-3.5 mr-1" />Recolher turmas</>}
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3 items-start">
        {grupos.map(g => {
          const soma = (f: (i: ItemRevista) => boolean) => g.itens.filter(f).reduce((s, i) => s + i.quantidade, 0)
          const prof = soma(i => i.tipo === 'professor')
          const alunos = soma(i => i.tipo === 'aluno')
          const livros = soma(i => i.tipo === 'livro_apoio' || temLivroExtra(i))
          const total = soma(() => true)
          const recebidos = soma(i => i.recebido)
          const cobraveis = g.itens.filter(i => i.origem !== 'reserva')
          const pagos = cobraveis.filter(i => i.pago).length
          const aberta = !recolhidas.has(g.id)

          return (
            <Card key={g.id} className="overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2 bg-muted/30">
                <button type="button" onClick={() => alternar(g.id)} className="flex flex-1 items-center gap-2 min-w-0 text-left">
                  <span className={cn('h-2.5 w-2.5 rounded-full flex-shrink-0', g.turma?.cor ?? 'bg-muted-foreground')} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{g.turma?.nome ?? 'Sem turma'}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {prof} prof · {alunos} aluno{livros ? ` · ${livros} livro` : ''}
                      <span className="mx-1">|</span>recebido {recebidos}/{total} · pago {pagos}/{cobraveis.length}
                    </p>
                  </div>
                  <ChevronDown className={cn('h-4 w-4 text-muted-foreground flex-shrink-0 transition-transform', !aberta && '-rotate-90')} />
                </button>
                {podeEditar && (
                  <button type="button" title="Adicionar revista nesta turma" onClick={() => onNovo(g.turma?.id ?? null)}
                    className="p-1.5 rounded-md border text-muted-foreground hover:text-foreground hover:bg-accent">
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {aberta && (
                g.itens.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4 border-t">Nenhuma revista nesta turma.</p>
                ) : (
                  <table className="w-full text-[13px] border-t">
                    <thead>
                      <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        <th className="text-left font-medium pl-3 py-1">Nome</th>
                        <th className="text-left font-medium px-1 py-1 w-[92px]">Tipo</th>
                        <th className="font-medium px-1 py-1 w-9" title="Leva também o livro de apoio">Livro</th>
                        <th className="font-medium px-1 py-1 w-9" title="Recebido">Rec.</th>
                        <th className="font-medium px-1 py-1 w-9">Pago</th>
                        {podeEditar && <th className="w-12" />}
                      </tr>
                    </thead>
                    <tbody>
                      {g.itens.map(item => {
                        const pagadorItem = item.pagador_id ? porId.get(item.pagador_id) : null
                        const pagadorExt = item.pagador_externo_id ? externoPorId.get(item.pagador_externo_id) : null
                        const pagador = pagadorExt ? nomeComCargo(pagadorExt) : pagadorItem ? nomeExibicao(pagadorItem) : null
                        const idadeFora = foraDaFaixa(item, g.turma ?? undefined)
                        const reserva = item.origem === 'reserva'
                        return (
                          <tr key={item.id} className="group border-t border-border/50 hover:bg-muted/30">
                            <td className="pl-3 pr-1 py-0.5 max-w-0 w-full">
                              <div className="flex items-center gap-1 min-w-0">
                                {item.origem === 'avulso' && <span title="Pessoa avulsa (não frequenta a EBD)"><UserPlus className="h-3 w-3 text-sky-600 flex-shrink-0" /></span>}
                                {reserva && <span title="Reserva para alunos novos"><Archive className="h-3 w-3 text-muted-foreground flex-shrink-0" /></span>}
                                <span className={cn('truncate', reserva && 'italic text-muted-foreground')}>{nomeExibicao(item)}</span>
                                {!reserva && item.quantidade > 1 && <span title={`${item.quantidade} revistas`} className="text-[10px] font-semibold rounded bg-primary/15 text-primary px-1 flex-shrink-0">×{item.quantidade}</span>}
                                {idadeFora !== null && (
                                  <span title={`${idadeFora} anos: fora da faixa etária desta turma`} className="inline-flex items-center gap-0.5 text-[10px] text-amber-600 flex-shrink-0">
                                    <AlertTriangle className="h-3 w-3" />{idadeFora}a
                                  </span>
                                )}
                              </div>
                              {pagador && <p className="text-[10px] text-muted-foreground truncate -mt-0.5">pago por {pagador}</p>}
                            </td>
                            <td className="px-1 py-0.5">
                              {podeEditar ? (
                                <Select value={item.tipo} onValueChange={v => onAtualizar(item, { tipo: v as TipoRevista })}>
                                  <SelectTrigger className={cn('h-6 px-2 text-[11px]', COR_TIPO[item.tipo])}><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    {TIPOS_REVISTA.map(t => <SelectItem key={t.id} value={t.id}>{t.curto}</SelectItem>)}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <span className={cn('text-[11px]', COR_TIPO[item.tipo])}>{TIPOS_REVISTA.find(t => t.id === item.tipo)?.curto}</span>
                              )}
                            </td>
                            <td className="px-1 py-0.5 text-center">
                              {item.tipo === 'livro_apoio' ? <span className="text-[10px] text-muted-foreground">—</span> : (
                                <Checkbox className="h-3.5 w-3.5" checked={item.livro_apoio} disabled={!podeEditar}
                                  onCheckedChange={v => onAtualizar(item, { livro_apoio: v === true })} aria-label="Livro de apoio" />
                              )}
                            </td>
                            <td className="px-1 py-0.5 text-center">
                              <Checkbox className="h-3.5 w-3.5" checked={item.recebido} disabled={!podeEditar}
                                onCheckedChange={v => onAtualizar(item, { recebido: v === true })} aria-label="Recebido" />
                            </td>
                            <td className="px-1 py-0.5 text-center">
                              {reserva ? <span className="text-[10px] text-muted-foreground">—</span> : (
                                <Checkbox className="h-3.5 w-3.5" checked={item.pago} disabled={!podeEditar}
                                  onCheckedChange={v => onAtualizar(item, { pago: v === true })} aria-label="Pago" />
                              )}
                            </td>
                            {podeEditar && (
                              <td className="pr-2 py-0.5 whitespace-nowrap text-right">
                                <span className="lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                                  <button type="button" title="Editar (turma, quem paga...)" onClick={() => onEditar(item)}
                                    className="p-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted">
                                    <Edit className="h-3.5 w-3.5" />
                                  </button>
                                  <button type="button" title="Remover do pedido" onClick={() => onExcluir(item)}
                                    className="p-0.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10">
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </span>
                              </td>
                            )}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                )
              )}
            </Card>
          )
        })}
      </div>
    </div>
  )
}
