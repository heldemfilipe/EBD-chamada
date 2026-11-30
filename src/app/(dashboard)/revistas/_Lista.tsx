"use client"

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AlertTriangle, Edit, Plus, Trash2, UserPlus, Archive } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TIPOS_REVISTA, nomeDoItem, type ItemRevista, type TipoRevista, type TurmaRevista } from '@/lib/revistas'
import { SEM_TURMA, foraDaFaixa } from './_tipos'

const COR_TIPO: Record<TipoRevista, string> = {
  professor: 'text-primary',
  aluno: 'text-muted-foreground',
  livro_apoio: 'text-amber-600 dark:text-amber-400',
}

export function ListaRevistas({ itens, turmas, podeEditar, filtrando, onAtualizar, onEditar, onNovo, onExcluir }: {
  itens: ItemRevista[]
  /** Com busca/filtro ativo, turmas sem resultado ficam ocultas */
  filtrando: boolean
  turmas: TurmaRevista[]
  podeEditar: boolean
  onAtualizar: (item: ItemRevista, patch: Partial<Pick<ItemRevista, 'recebido' | 'pago' | 'tipo'>>) => void
  onEditar: (item: ItemRevista) => void
  onNovo: (turmaId: string | null) => void
  onExcluir: (item: ItemRevista) => void
}) {
  const porId = new Map(itens.map(i => [i.id, i]))
  const turmaPorId = new Map(turmas.map(t => [t.id, t]))

  const grupos: { id: string; turma: TurmaRevista | null; itens: ItemRevista[] }[] = turmas
    .map(t => ({ id: t.id, turma: t, itens: itens.filter(i => i.turma_id === t.id) }))
    .filter(g => !filtrando || g.itens.length > 0)
  const semTurma = itens.filter(i => !i.turma_id || !turmaPorId.has(i.turma_id))
  if (semTurma.length) grupos.push({ id: SEM_TURMA, turma: null, itens: semTurma })

  if (filtrando && grupos.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-10">Nada encontrado.</p>
  }

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {grupos.map(g => {
        const qtd = (t: TipoRevista) => g.itens.filter(i => i.tipo === t).reduce((s, i) => s + i.quantidade, 0)
        return (
          <Card key={g.id} className="overflow-hidden">
            <CardHeader className="flex flex-row items-center gap-3 space-y-0 py-3 px-4 border-b bg-muted/30">
              <span className={cn('h-3 w-3 rounded-full flex-shrink-0', g.turma?.cor ?? 'bg-muted-foreground')} />
              <div className="flex-1 min-w-0">
                <CardTitle className="text-base truncate">{g.turma?.nome ?? 'Sem turma'}</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {qtd('professor')} professor · {qtd('aluno')} aluno{qtd('livro_apoio') ? ` · ${qtd('livro_apoio')} livro de apoio` : ''}
                </p>
              </div>
              {podeEditar && (
                <Button size="sm" variant="outline" className="h-8" onClick={() => onNovo(g.turma?.id ?? null)}>
                  <Plus className="h-4 w-4 sm:mr-1" /><span className="hidden sm:inline">Adicionar</span>
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {g.itens.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">Nenhuma revista nesta turma.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-xs text-muted-foreground border-b">
                        <th className="text-left font-medium px-4 py-2">Nome</th>
                        <th className="text-left font-medium px-2 py-2 w-32">Tipo</th>
                        <th className="font-medium px-2 py-2 w-16">Recebido</th>
                        <th className="font-medium px-2 py-2 w-12">Pago</th>
                        {podeEditar && <th className="w-16" />}
                      </tr>
                    </thead>
                    <tbody>
                      {g.itens.map(item => {
                        const pagador = item.pagador_id ? porId.get(item.pagador_id) : null
                        const idadeFora = foraDaFaixa(item, g.turma ?? undefined)
                        const reserva = item.origem === 'reserva'
                        return (
                          <tr key={item.id} className="border-b last:border-0 hover:bg-muted/30">
                            <td className="px-4 py-1.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                {item.origem === 'avulso' && <span title="Pessoa avulsa (não frequenta a EBD)"><UserPlus className="h-3.5 w-3.5 text-sky-600 flex-shrink-0" /></span>}
                                {reserva && <span title="Reserva para alunos novos"><Archive className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" /></span>}
                                <span className={cn('truncate', reserva && 'italic text-muted-foreground')}>{nomeDoItem(item)}</span>
                                {idadeFora !== null && (
                                  <span title={`${idadeFora} anos: fora da faixa etária desta turma`} className="inline-flex items-center gap-0.5 text-[11px] text-amber-600 flex-shrink-0">
                                    <AlertTriangle className="h-3 w-3" />{idadeFora}a
                                  </span>
                                )}
                              </div>
                              {pagador && <p className="text-[11px] text-muted-foreground truncate">pago por {nomeDoItem(pagador)}</p>}
                            </td>
                            <td className="px-2 py-1.5">
                              {podeEditar ? (
                                <Select value={item.tipo} onValueChange={v => onAtualizar(item, { tipo: v as TipoRevista })}>
                                  <SelectTrigger className={cn('h-7 text-xs', COR_TIPO[item.tipo])}><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    {TIPOS_REVISTA.map(t => <SelectItem key={t.id} value={t.id}>{t.curto}</SelectItem>)}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <span className={cn('text-xs', COR_TIPO[item.tipo])}>{TIPOS_REVISTA.find(t => t.id === item.tipo)?.curto}</span>
                              )}
                            </td>
                            <td className="px-2 py-1.5 text-center">
                              <Checkbox checked={item.recebido} disabled={!podeEditar}
                                onCheckedChange={v => onAtualizar(item, { recebido: v === true })} aria-label="Recebido" />
                            </td>
                            <td className="px-2 py-1.5 text-center">
                              {reserva ? <span className="text-xs text-muted-foreground">—</span> : (
                                <Checkbox checked={item.pago} disabled={!podeEditar}
                                  onCheckedChange={v => onAtualizar(item, { pago: v === true })} aria-label="Pago" />
                              )}
                            </td>
                            {podeEditar && (
                              <td className="px-2 py-1.5 whitespace-nowrap text-right">
                                <button type="button" title="Editar (turma, quem paga...)" onClick={() => onEditar(item)}
                                  className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted">
                                  <Edit className="h-3.5 w-3.5" />
                                </button>
                                <button type="button" title="Remover do pedido" onClick={() => onExcluir(item)}
                                  className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
